from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import pandas as pd
import numpy as np
import yfinance as yf
from pnsea import NSE
from nselib import capital_market, derivatives
import os
import warnings
from dotenv import load_dotenv
from datetime import datetime, timedelta
from alerts import send_telegram_alert, format_stock_alert, format_options_alert, format_market_mood_alert
from apscheduler.schedulers.background import BackgroundScheduler
from scanner_agent import scan_market
from apscheduler.schedulers.background import BackgroundScheduler
from scanner_agent import scan_market
from prediction_engine import train_prediction_model, predict_next_day, calculate_features
from backtester import run_backtest

from dotenv import load_dotenv
import os
load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
NEWS_API_KEY = os.getenv("NEWS_API_KEY")

import math

def clean_float(val):
    """Convert NaN/Infinity to None for JSON serialization"""
    if val is None:
        return None
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, 4)
    except:
        return None

# Load FinBERT once at startup — not on every request
_sentiment_model = None

def get_sentiment_model():
    global _sentiment_model
    if _sentiment_model is None:
        from transformers import pipeline
        _sentiment_model = pipeline(
            "sentiment-analysis",
            model="ProsusAI/finbert",
            tokenizer="ProsusAI/finbert"
        )
    return _sentiment_model

#from pathlib import Path
#load_dotenv(dotenv_path=Path(__file__).parent.parent / '.env')
load_dotenv()
warnings.filterwarnings('ignore')

app = FastAPI(title="TradeOS API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global NSE client
nse_client = NSE()

# ─── Request Models ───────────────────────────────────────────────
class InvestorProfile(BaseModel):
    risk: str = "Moderate"
    goal: str = "Wealth Building"
    horizon: str = "3-5 years"
    budget: int = 10000

class StockAnalysisRequest(BaseModel):
    symbol: str
    profile: InvestorProfile

class OptionsAnalysisRequest(BaseModel):
    symbol: str
    expiry: str
    market_view: str
    profile: InvestorProfile
class PortfolioHolding(BaseModel):
    symbol: str
    shares: float
    buy_price: float

class PortfolioRequest(BaseModel):
    holdings: list[PortfolioHolding]
    profile: InvestorProfile

@app.post("/api/portfolio/analyze")
async def analyze_portfolio(request: PortfolioRequest):
    """Analyze user's portfolio and generate health report"""

    portfolio_results = []
    total_invested = 0
    total_current = 0
    alerts = []

    for holding in request.holdings:
        symbol = holding.symbol.upper()

        try:
            # Fetch data
            ticker = yf.Ticker(f"{symbol}.NS")
            df = ticker.history(period="1y", interval="1d")
            info = ticker.info

            if df.empty:
                continue

            df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
            df = calculate_indicators(df)

            latest = df.iloc[-1]
            current_price = round(float(latest['Close']), 2)

            # P&L calculation
            invested_value = holding.buy_price * holding.shares
            current_value = current_price * holding.shares
            pnl = current_value - invested_value
            pnl_pct = round((pnl / invested_value) * 100, 2)

            total_invested += invested_value
            total_current += current_value

            # Run ML signal
            ml = run_ml(df)

            # Risk assessment
            rsi = round(float(latest['RSI']), 1)
            macd_hist = float(latest['MACD_Histogram'])
            price_vs_sma50 = float(latest['Price_vs_SMA50'])

            # Determine action
            action = "HOLD"
            urgency = "LOW"
            reasons = []

            # Exit signals
            if ml['signal'] == 'SELL' and ml['confidence'] > 60:
                action = "CONSIDER SELLING"
                urgency = "HIGH"
                reasons.append(f"ML model signals SELL with {ml['confidence']}% confidence")

            if rsi > 75:
                action = "CONSIDER SELLING"
                urgency = "HIGH"
                reasons.append(f"RSI extremely overbought at {rsi}")

            if pnl_pct <= -15:
                action = "REVIEW STOP LOSS"
                urgency = "HIGH"
                reasons.append(f"Position down {abs(pnl_pct)}% — review exit strategy")

            if rsi < 30 and ml['signal'] == 'BUY':
                action = "ADD MORE"
                urgency = "MEDIUM"
                reasons.append(f"RSI oversold at {rsi} — potential averaging opportunity")

            if macd_hist < 0 and price_vs_sma50 < -5:
                if action == "HOLD":
                    action = "WATCH CLOSELY"
                    urgency = "MEDIUM"
                    reasons.append("Bearish momentum + price below 50-day average")

            # Send telegram alert for high urgency
            if urgency == "HIGH":
                alert_msg = f"""
⚠️ <b>Portfolio Alert — {symbol}</b>

Action Required: <b>{action}</b>
Current Price: ₹{current_price}
Your Buy Price: ₹{holding.buy_price}
P&L: {'+' if pnl >= 0 else ''}₹{round(pnl, 2)} ({'+' if pnl_pct >= 0 else ''}{pnl_pct}%)

Reason: {reasons[0] if reasons else 'Signal detected'}

⚠️ <i>Educational purposes only</i>
"""
                alerts.append(symbol)
                send_telegram_alert(alert_msg.strip())

            portfolio_results.append({
                "symbol": symbol,
                "company": info.get('longName', symbol),
                "shares": holding.shares,
                "buy_price": holding.buy_price,
                "current_price": current_price,
                "invested_value": round(invested_value, 2),
                "current_value": round(current_value, 2),
                "pnl": round(pnl, 2),
                "pnl_pct": pnl_pct,
                "rsi": rsi,
                "ml_signal": ml['signal'],
                "ml_confidence": ml['confidence'],
                "action": action,
                "urgency": urgency,
                "reasons": reasons,
            })

        except Exception as e:
            print(f"Error analyzing {symbol}: {e}")
            continue

    if not portfolio_results:
        raise HTTPException(status_code=400, detail="No valid holdings found")

    # Portfolio level metrics
    total_pnl = total_current - total_invested
    total_pnl_pct = round((total_pnl / total_invested) * 100, 2) if total_invested > 0 else 0

    # Health score 0-100
    health_score = 100
    high_urgency_count = sum(1 for r in portfolio_results if r['urgency'] == 'HIGH')
    medium_urgency_count = sum(1 for r in portfolio_results if r['urgency'] == 'MEDIUM')
    health_score -= high_urgency_count * 20
    health_score -= medium_urgency_count * 10
    if total_pnl_pct < -10:
        health_score -= 20
    elif total_pnl_pct < -5:
        health_score -= 10
    health_score = max(0, min(100, health_score))

    # LLM portfolio summary
    # Nifty comparison
    try:
        nifty = yf.Ticker("^NSEI")
        nifty_hist = nifty.history(period="1y")
        nifty_current = float(nifty_hist['Close'].iloc[-1])
        nifty_1y_ago = float(nifty_hist['Close'].iloc[0])
        nifty_return = round((nifty_current - nifty_1y_ago) / nifty_1y_ago * 100, 2)
    except:
        nifty_return = 0
    profile = request.profile
    summary_prompt = f"""You are a portfolio advisor. Analyze this portfolio and give a brief 3-sentence summary.

Portfolio Overview:
- Total Invested: ₹{round(total_invested, 2)}
- Current Value: ₹{round(total_current, 2)}
- Total P&L: ₹{round(total_pnl, 2)} ({total_pnl_pct}%)
- Health Score: {health_score}/100
- High Urgency Positions: {high_urgency_count}

Holdings:
{chr(10).join([f"- {r['symbol']}: {r['action']} | P&L: {r['pnl_pct']}% | RSI: {r['rsi']}" for r in portfolio_results])}

Investor Profile: {profile.risk} risk, {profile.horizon} horizon

Give a concise portfolio health summary in 3 sentences. Be specific with numbers. End with one actionable recommendation."""

    try:
        from groq import Groq
        
        client = Groq(api_key=os.getenv("GROQ_API_KEY"))
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": "Precise portfolio advisor. Always cite specific numbers."},
                {"role": "user", "content": summary_prompt}
            ],
            temperature=0.3,
            max_tokens=200
        )
        portfolio_summary = response.choices[0].message.content
    except Exception as e:
        portfolio_summary = f"Portfolio analysis complete. {high_urgency_count} positions require immediate attention."
    # Sector concentration analysis
    sector_map = {
    "RELIANCE": "Energy", "ONGC": "Energy", "NTPC": "Power",
    "TCS": "IT", "INFY": "IT", "WIPRO": "IT", "HCLTECH": "IT",
    "TECHM": "IT", "LTIM": "IT", "PERSISTENT": "IT",
    "HDFCBANK": "Banking", "ICICIBANK": "Banking", "AXISBANK": "Banking",
    "SBIN": "Banking", "KOTAKBANK": "Banking", "INDUSINDBK": "Banking",
    "BAJFINANCE": "Finance", "BAJAJFINSV": "Finance", "MUTHOOTFIN": "Finance",
    "HINDUNILVR": "FMCG", "ITC": "FMCG", "NESTLEIND": "FMCG",
    "BRITANNIA": "FMCG", "DABUR": "FMCG", "MARICO": "FMCG",
    "SUNPHARMA": "Pharma", "DRREDDY": "Pharma", "CIPLA": "Pharma",
    "LUPIN": "Pharma", "AUROPHARMA": "Pharma",
    "MARUTI": "Auto", "TATAMOTORS": "Auto", "EICHERMOT": "Auto",
    "HEROMOTOCO": "Auto", "BAJAJ-AUTO": "Auto",
    "TATASTEEL": "Metal", "JSWSTEEL": "Metal", "HINDALCO": "Metal",
    "LT": "Infrastructure", "ULTRACEMCO": "Cement",
    "ASIANPAINT": "Consumer", "TITAN": "Consumer",
    "APOLLOHOSP": "Healthcare", "ZOMATO": "Consumer Tech",
    }

    sector_allocation = {}
    for result in portfolio_results:
        sector = sector_map.get(result['symbol'], 'Other')
        if sector not in sector_allocation:
            sector_allocation[sector] = {"value": 0, "symbols": []}
        sector_allocation[sector]["value"] += result['current_value']
        sector_allocation[sector]["symbols"].append(result['symbol'])

# Convert to percentage
    sector_breakdown = []
    for sector, data in sector_allocation.items():
         pct = round(data["value"] / total_current * 100, 1) if total_current > 0 else 0
         sector_breakdown.append({
        "sector": sector,
        "value": round(data["value"], 2),
        "pct": pct,
        "symbols": data["symbols"],
        "warning": pct > 40
    })

    sector_breakdown.sort(key=lambda x: x["value"], reverse=True)

# Concentration warning
    concentration_warning = None
    for s in sector_breakdown:
       if s["pct"] > 40:
           concentration_warning = f"⚠️ {s['pct']}% of your portfolio is in {s['sector']} — over-concentrated. Consider diversifying."
           break
  
    return {
        "holdings": portfolio_results,
        "total_invested": round(total_invested, 2),
        "total_current": round(total_current, 2),
        "total_pnl": round(total_pnl, 2),
        "total_pnl_pct": total_pnl_pct,
        "health_score": health_score,
        "portfolio_summary": portfolio_summary,
        "alerts_sent": alerts,
        "nifty_return": nifty_return,
        "sector_breakdown": sector_breakdown,
         "concentration_warning": concentration_warning,
    }

# ─── Indicator Engine ─────────────────────────────────────────────
def calculate_indicators(df):
    df['SMA_20'] = df['Close'].rolling(20).mean()
    df['SMA_50'] = df['Close'].rolling(50).mean()
    df['Price_vs_SMA20'] = (df['Close'] - df['SMA_20']) / df['SMA_20'] * 100
    df['Price_vs_SMA50'] = (df['Close'] - df['SMA_50']) / df['SMA_50'] * 100

    delta = df['Close'].diff()
    gain = delta.where(delta > 0, 0)
    loss = -delta.where(delta < 0, 0)
    df['RSI'] = 100 - (100 / (1 + gain.rolling(14).mean() / loss.rolling(14).mean()))

    ema12 = df['Close'].ewm(span=12, adjust=False).mean()
    ema26 = df['Close'].ewm(span=26, adjust=False).mean()
    df['MACD'] = ema12 - ema26
    df['Signal_Line'] = df['MACD'].ewm(span=9, adjust=False).mean()
    df['MACD_Histogram'] = df['MACD'] - df['Signal_Line']

    df['BB_Middle'] = df['Close'].rolling(20).mean()
    std = df['Close'].rolling(20).std()
    df['BB_Upper'] = df['BB_Middle'] + std * 2
    df['BB_Lower'] = df['BB_Middle'] - std * 2
    df['BB_Position'] = (df['Close'] - df['BB_Lower']) / (df['BB_Upper'] - df['BB_Lower'])

    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(20).mean()

    tr = np.maximum(
        df['High'] - df['Low'],
        np.maximum(abs(df['High'] - df['Close'].shift(1)),
                   abs(df['Low'] - df['Close'].shift(1)))
    )
    df['ATR'] = tr.rolling(14).mean()
    return df


def get_support_resistance(df, lookback=60):
    recent = df.tail(lookback)
    highs, lows = [], []
    for i in range(2, len(recent) - 2):
        if (recent['High'].iloc[i] > recent['High'].iloc[i-1] and
            recent['High'].iloc[i] > recent['High'].iloc[i+1]):
            highs.append(round(float(recent['High'].iloc[i]), 2))
        if (recent['Low'].iloc[i] < recent['Low'].iloc[i-1] and
            recent['Low'].iloc[i] < recent['Low'].iloc[i+1]):
            lows.append(round(float(recent['Low'].iloc[i]), 2))
    return {
        "resistance": sorted(set(highs), reverse=True)[:3],
        "support": sorted(set(lows))[:3]
    }


# ─── ML Model ─────────────────────────────────────────────────────
def run_ml(df):
    from sklearn.ensemble import RandomForestClassifier, VotingClassifier
    from sklearn.model_selection import train_test_split
    from sklearn.preprocessing import StandardScaler
    from xgboost import XGBClassifier

    features = ['RSI', 'MACD', 'MACD_Histogram', 'Signal_Line',
                'Price_vs_SMA20', 'Price_vs_SMA50', 'Volume_Ratio', 
                'BB_Position', 'ATR']

    # Add extra features for better prediction
    df['RSI_Change'] = df['RSI'].diff()
    df['Volume_Spike'] = (df['Volume_Ratio'] > 2.0).astype(int)
    df['Price_Momentum'] = df['Close'].pct_change(5) * 100
    df['Volatility'] = df['Close'].rolling(10).std()

    extended_features = features + ['RSI_Change', 'Volume_Spike', 
                                     'Price_Momentum', 'Volatility']

    future = df['Close'].shift(-10)
    ret = (future - df['Close']) / df['Close']
    df['Label'] = np.select([ret >= 0.03, ret <= -0.03], [2, 0], default=1)

    clean = df.dropna(subset=extended_features + ['Label']).iloc[:-10]
    if len(clean) < 100:
        return {"signal": "HOLD", "confidence": 50,
                "prob_buy": 33, "prob_hold": 34, "prob_sell": 33,
                "top_features": features[:3]}

    X, y = clean[extended_features], clean['Label']
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, shuffle=False
    )

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    # XGBoost model
    xgb = XGBClassifier(
        n_estimators=200,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        use_label_encoder=False,
        eval_metric='mlogloss',
        random_state=42,
        verbosity=0
    )

    # Random Forest model
    rf = RandomForestClassifier(
        n_estimators=200,
        max_depth=12,
        class_weight='balanced',
        random_state=42
    )

    # Ensemble — both models vote
    # XGBoost gets more weight (2 votes vs 1)
    ensemble = VotingClassifier(
        estimators=[('xgb', xgb), ('rf', rf)],
        voting='soft',
        weights=[2, 1]
    )

    ensemble.fit(X_train_s, y_train)

    latest_features = df[extended_features].iloc[-1].values.reshape(1, -1)
    latest_scaled = scaler.transform(latest_features)

    pred = ensemble.predict(latest_scaled)[0]
    probs = ensemble.predict_proba(latest_scaled)[0]
    classes = list(ensemble.classes_)

    # Feature importance from RF component
    rf_fitted = ensemble.estimators_[1]
    importance = sorted(
        zip(extended_features, rf_fitted.feature_importances_),
        key=lambda x: x[1], reverse=True
    )

    return {
        "signal": {0: 'SELL', 1: 'HOLD', 2: 'BUY'}[pred],
        "confidence": round(max(probs) * 100, 1),
        "prob_buy": round(probs[classes.index(2)] * 100, 1) if 2 in classes else 0,
        "prob_hold": round(probs[classes.index(1)] * 100, 1) if 1 in classes else 0,
        "prob_sell": round(probs[classes.index(0)] * 100, 1) if 0 in classes else 0,
        "top_features": [f[0] for f in importance[:3]],
        "model": "XGBoost + RandomForest Ensemble"
    }


# ─── Sentiment ────────────────────────────────────────────────────
def get_sentiment(company_name):
    try:
        import requests as req
        from transformers import pipeline

        
        NEWS_API_KEY = os.getenv("NEWS_API_KEY")
        url = "https://newsapi.org/v2/everything"
        params = {
            "q": f"{company_name} NSE India stock",
            "language": "en",
            "sortBy": "publishedAt",
            "pageSize": 5,
            "apiKey": NEWS_API_KEY
        }
        resp = req.get(url, params=params)
        articles = resp.json().get("articles", [])
        headlines = [a['title'] for a in articles
                    if a.get('title') and '[Removed]' not in a['title']][:5]

        if not headlines:
            return 0, "NEUTRAL", []

        model = get_sentiment_model()

        results = []
        scored = []
        for h in headlines:
            try:
                r = model(h[:512])[0]
                results.append(r['label'])
                scored.append({
                    "headline": h,
                    "sentiment": r['label'],
                    "confidence": round(r['score'] * 100, 1)
                })
            except:
                continue

        pos = results.count('positive')
        neg = results.count('negative')
        total = len(results)
        score = (pos - neg) / total if total > 0 else 0
        overall = "POSITIVE" if score > 0.2 else "NEGATIVE" if score < -0.2 else "NEUTRAL"

        return score, overall, scored

    except Exception as e:
        print(f"Sentiment error: {e}")
        return 0, "NEUTRAL", []


# ─── LLM ──────────────────────────────────────────────────────────
def get_explanation(stock_data, profile):
    try:
        from groq import Groq
        
        client = Groq(api_key=os.getenv("GROQ_API_KEY"))

        prompt = f"""You are a senior equity analyst advising a retail investor.
Be specific and actionable. Always cite actual rupee numbers.

Stock: {stock_data['company']} | Price: ₹{stock_data['price']}
52W High: ₹{stock_data['week_high']} | 52W Low: ₹{stock_data['week_low']}
RSI: {stock_data['rsi']:.1f} | MACD Histogram: {stock_data['macd_histogram']:.3f}
Price vs SMA20: {stock_data['price_vs_sma20']:.1f}% | Price vs SMA50: {stock_data['price_vs_sma50']:.1f}%
Support Levels: {stock_data['support']} | Resistance Levels: {stock_data['resistance']}
ML Signal: {stock_data['ml_signal']} ({stock_data['ml_confidence']}% confidence)
BUY: {stock_data['prob_buy']}% | HOLD: {stock_data['prob_hold']}% | SELL: {stock_data['prob_sell']}%
Top ML Features: {stock_data['top_features']}
News Sentiment: {stock_data['sentiment_overall']} (score: {stock_data['sentiment_score']:.3f})
Investor: {profile['risk']} risk | {profile['horizon']} horizon | ₹{profile['budget']}/month

Respond in exactly 4 sections:
1. SITUATION (1-2 sentences): Current technical picture with specific numbers
2. KEY INSIGHT (1-2 sentences): Most important conflict or confirmation between signals
3. RECOMMENDATION (2-3 sentences): Specific action with exact rupee entry/exit levels
4. RISK WARNING (1 sentence): What could make this wrong"""

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": "Precise equity analyst. Always cite specific numbers. No generic advice."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.3,
            max_tokens=500
        )
        return response.choices[0].message.content
    except Exception as e:
        return f"Analysis unavailable: {e}"


# ─── Options Calculations ─────────────────────────────────────────
def calculate_pcr(chain_df):
    total_put_oi = chain_df['PE_openInterest'].sum()
    total_call_oi = chain_df['CE_openInterest'].sum()
    if total_call_oi == 0:
        return 1.0
    return round(float(total_put_oi / total_call_oi), 3)


def calculate_max_pain(chain_df):
    strikes = chain_df['strikePrice'].tolist()
    call_oi = dict(zip(chain_df['strikePrice'], chain_df['CE_openInterest']))
    put_oi = dict(zip(chain_df['strikePrice'], chain_df['PE_openInterest']))

    min_pain = float('inf')
    max_pain_strike = strikes[len(strikes)//2]

    for strike in strikes:
        call_pain = sum(max(0, strike - s) * oi for s, oi in call_oi.items())
        put_pain = sum(max(0, s - strike) * oi for s, oi in put_oi.items())
        total = call_pain + put_pain
        if total < min_pain:
            min_pain = total
            max_pain_strike = strike

    return int(max_pain_strike)


def detect_unusual_oi(chain_df):
    avg_call_change = chain_df['CE_changeinOpenInterest'].abs().mean()
    avg_put_change = chain_df['PE_changeinOpenInterest'].abs().mean()
    unusual = []

    for _, row in chain_df.iterrows():
        if row['CE_changeinOpenInterest'] > avg_call_change * 2:
            unusual.append({
                "strike": int(row['strikePrice']),
                "type": "CE",
                "oi_change": int(row['CE_changeinOpenInterest']),
                "interpretation": f"Heavy CALL writing at {int(row['strikePrice'])} — likely resistance zone"
            })
        if row['PE_changeinOpenInterest'] > avg_put_change * 2:
            unusual.append({
                "strike": int(row['strikePrice']),
                "type": "PE",
                "oi_change": int(row['PE_changeinOpenInterest']),
                "interpretation": f"Heavy PUT writing at {int(row['strikePrice'])} — likely support zone"
            })

    return sorted(unusual, key=lambda x: x['oi_change'], reverse=True)[:5]


def suggest_options_strategy(market_view, pcr, iv_percentile, spot):
    strategies = []

    if market_view in ['STRONGLY BULLISH', 'BULLISH']:
        if iv_percentile < 40:
            strategies.append({
                "name": "Bull Call Spread",
                "legs": f"BUY {int(spot)} CE + SELL {int(spot)+100} CE",
                "rationale": f"IV at {iv_percentile}th percentile is cheap. Buying calls cost-effective. Selling OTM call reduces premium paid.",
                "max_loss": "Net premium paid",
                "max_profit": "100 points × lot size minus premium",
                "risk_level": "Low-Medium"
            })
        else:
            strategies.append({
                "name": "Bull Put Spread",
                "legs": f"SELL {int(spot)-100} PE + BUY {int(spot)-200} PE",
                "rationale": f"IV at {iv_percentile}th percentile is expensive. Selling puts collects fat premium. Lower put limits downside.",
                "max_loss": "100 points × lot size minus premium received",
                "max_profit": "Net premium received",
                "risk_level": "Low-Medium"
            })

    elif market_view in ['STRONGLY BEARISH', 'BEARISH']:
        if iv_percentile < 40:
            strategies.append({
                "name": "Bear Put Spread",
                "legs": f"BUY {int(spot)} PE + SELL {int(spot)-100} PE",
                "rationale": f"IV cheap at {iv_percentile}th percentile. Buying puts affordable. Selling lower PE reduces cost.",
                "max_loss": "Net premium paid",
                "max_profit": "100 points × lot size minus premium",
                "risk_level": "Low-Medium"
            })
        else:
            strategies.append({
                "name": "Bear Call Spread",
                "legs": f"SELL {int(spot)+100} CE + BUY {int(spot)+200} CE",
                "rationale": f"IV high at {iv_percentile}th percentile. Selling calls collects premium. Higher CE caps unlimited risk.",
                "max_loss": "100 points × lot size minus premium received",
                "max_profit": "Net premium received",
                "risk_level": "Low-Medium"
            })

    elif market_view == 'NEUTRAL':
        if iv_percentile > 50:
            strategies.append({
                "name": "Iron Condor",
                "legs": f"SELL {int(spot)+150} CE + BUY {int(spot)+250} CE + SELL {int(spot)-150} PE + BUY {int(spot)-250} PE",
                "rationale": f"IV at {iv_percentile}th percentile is expensive. Iron Condor profits when market stays in range and IV drops.",
                "max_loss": "Width of spread minus net premium",
                "max_profit": "Net premium received",
                "risk_level": "Medium"
            })
        else:
            strategies.append({
                "name": "Long Straddle",
                "legs": f"BUY {int(spot)} CE + BUY {int(spot)} PE",
                "rationale": f"IV at {iv_percentile}th percentile is cheap. Straddle profits from big move in either direction.",
                "max_loss": "Total premium paid",
                "max_profit": "Unlimited",
                "risk_level": "Medium"
            })

    return strategies


# ─── API Routes ───────────────────────────────────────────────────
@app.get("/")
def root():
    return {"status": "TradeOS API v2.0 running"}


@app.get("/api/health")
def health():
    return {"api": "online", "data_source": "NSE + yfinance"}


@app.post("/api/stocks/analyze")
async def analyze_stock(request: StockAnalysisRequest):
    symbol = request.symbol.upper()
    profile = request.profile

    try:
        # Fetch data
        ticker = yf.Ticker(f"{symbol}.NS")
        df = ticker.history(period="2y", interval="1d")
        info = ticker.info

        if df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {symbol}")

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
        df = calculate_indicators(df)

        latest = df.iloc[-1]
        prev = df.iloc[-2]

        # Live price from pnsea
        try:
            live_data = nse_client.equity.info(symbol)
            current_price = live_data['priceInfo']['lastPrice']
        except:
            current_price = round(float(latest['Close']), 2)

        # Indicators
        indicators = {
    "rsi": clean_float(latest['RSI']),
    "macd": clean_float(latest['MACD']),
    "signal_line": clean_float(latest['Signal_Line']),
    "macd_histogram": clean_float(latest['MACD_Histogram']),
    "sma_20": clean_float(latest['SMA_20']),
    "sma_50": clean_float(latest['SMA_50']),
    "price_vs_sma20": clean_float(latest['Price_vs_SMA20']),
    "price_vs_sma50": clean_float(latest['Price_vs_SMA50']),
    "bb_position": clean_float(latest['BB_Position']),
    "volume_ratio": clean_float(latest['Volume_Ratio']),
    "atr": clean_float(latest['ATR']),
}

        sr = get_support_resistance(df)
        ml = run_ml(df)
        sentiment_score, sentiment_overall, headlines = get_sentiment(
            info.get('longName', symbol)
        )

        # Chart data
        chart_data = []
        for idx, row in df.tail(120).iterrows():
           chart_data.append({
             "date": str(idx)[:10],
             "open": clean_float(row['Open']),
             "high": clean_float(row['High']),
             "low": clean_float(row['Low']),
             "close": clean_float(row['Close']),
             "volume": int(row['Volume']) if not math.isnan(row['Volume']) else 0,
             "sma20": clean_float(row['SMA_20']),
             "sma50": clean_float(row['SMA_50']),
             "rsi": clean_float(row['RSI']),
             "macd_histogram": clean_float(row['MACD_Histogram']),
    })

        stock_data_for_llm = {
            "company": info.get('longName', symbol),
            "price": current_price,
            "week_high": info.get('fiftyTwoWeekHigh', 0),
            "week_low": info.get('fiftyTwoWeekLow', 0),
            "rsi": indicators['rsi'],
            "macd_histogram": indicators['macd_histogram'],
            "price_vs_sma20": indicators['price_vs_sma20'],
            "price_vs_sma50": indicators['price_vs_sma50'],
            "support": sr['support'],
            "resistance": sr['resistance'],
            "ml_signal": ml['signal'],
            "ml_confidence": ml['confidence'],
            "prob_buy": ml['prob_buy'],
            "prob_hold": ml['prob_hold'],
            "prob_sell": ml['prob_sell'],
            "top_features": ml['top_features'],
            "sentiment_overall": sentiment_overall,
            "sentiment_score": sentiment_score
        }

        explanation = get_explanation(stock_data_for_llm, {
            "risk": profile.risk,
            "goal": profile.goal,
            "horizon": profile.horizon,
            "budget": profile.budget
        })

        return {
            "symbol": symbol,
            "company": info.get('longName', symbol),
            "price": current_price,
            "price_change": round(float(latest['Close'] - prev['Close']), 2),
            "price_change_pct": round(float((latest['Close'] - prev['Close']) / prev['Close'] * 100), 2),
            "week_high": info.get('fiftyTwoWeekHigh', 0),
            "week_low": info.get('fiftyTwoWeekLow', 0),
            "pe_ratio": info.get('trailingPE', 0),
            "market_cap": info.get('marketCap', 0),
            "indicators": indicators,
            "support_resistance": sr,
            "ml": ml,
            "sentiment": {"score": sentiment_score, "overall": sentiment_overall, "headlines": headlines},
            "explanation": explanation,
            "chart_data": chart_data
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    
@app.post("/api/stocks/intraday")
async def intraday_analysis(request: StockAnalysisRequest):
    """15-minute candle analysis for intraday trading"""
    symbol = request.symbol.upper()

    try:
        # Fetch 5 days of 15min data
        ticker = yf.Ticker(f"{symbol}.NS")
        df = ticker.history(period="5d", interval="15m")

        if df.empty:
            raise HTTPException(status_code=404, detail=f"No intraday data for {symbol}")

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
        df = calculate_indicators(df)

        latest = df.iloc[-1]
        prev = df.iloc[-2]

        # Intraday specific signals
        indicators = {
            "rsi": round(float(latest['RSI']), 2),
            "macd": round(float(latest['MACD']), 4),
            "macd_histogram": round(float(latest['MACD_Histogram']), 4),
            "price_vs_sma20": round(float(latest['Price_vs_SMA20']), 2),
            "volume_ratio": round(float(latest['Volume_Ratio']), 2),
            "atr": round(float(latest['ATR']), 2),
        }

        # Intraday signal logic
        signal = "HOLD"
        reason = []

        if latest['RSI'] < 35 and latest['MACD_Histogram'] > 0:
            signal = "BUY"
            reason.append("RSI oversold with MACD turning bullish")
        elif latest['RSI'] > 65 and latest['MACD_Histogram'] < 0:
            signal = "SELL"
            reason.append("RSI overbought with MACD turning bearish")
        elif latest['Close'] > latest['SMA_20'] and latest['MACD_Histogram'] > prev['MACD_Histogram']:
            signal = "BUY"
            reason.append("Price above SMA20 with increasing momentum")
        elif latest['Close'] < latest['SMA_20'] and latest['MACD_Histogram'] < prev['MACD_Histogram']:
            signal = "SELL"
            reason.append("Price below SMA20 with decreasing momentum")

        # Entry exit calculation based on ATR
        atr = float(latest['ATR'])
        current_price = float(latest['Close'])

        if signal == "BUY":
            entry = round(current_price, 2)
            stop_loss = round(current_price - (atr * 1.5), 2)
            target1 = round(current_price + (atr * 1.5), 2)
            target2 = round(current_price + (atr * 3), 2)
        elif signal == "SELL":
            entry = round(current_price, 2)
            stop_loss = round(current_price + (atr * 1.5), 2)
            target1 = round(current_price - (atr * 1.5), 2)
            target2 = round(current_price - (atr * 3), 2)
        else:
            entry = round(current_price, 2)
            stop_loss = round(current_price - (atr * 1.5), 2)
            target1 = round(current_price + (atr * 1.5), 2)
            target2 = round(current_price + (atr * 3), 2)

        # Chart data for intraday
        chart_data = []
        for idx, row in df.tail(80).iterrows():
    # Convert to Unix timestamp for intraday
            timestamp = int(idx.timestamp())
            chart_data.append({
        "date": timestamp,
        "open": clean_float(row['Open']),
        "high": clean_float(row['High']),
        "low": clean_float(row['Low']),
        "close": clean_float(row['Close']),
        "volume": int(row['Volume']) if not math.isnan(float(row['Volume'])) else 0,
        "sma20": clean_float(row['SMA_20']),
        "rsi": clean_float(row['RSI']),
        "macd_histogram": clean_float(row['MACD_Histogram']),
    })

        return {
            "symbol": symbol,
            "timeframe": "15min",
            "price": round(current_price, 2),
            "price_change": round(float(latest['Close'] - prev['Close']), 2),
            "signal": signal,
            "reason": reason[0] if reason else "No clear signal",
            "entry": entry,
            "stop_loss": stop_loss,
            "target1": target1,
            "target2": target2,
            "risk_reward": round(abs(target1 - entry) / abs(entry - stop_loss), 2) if entry != stop_loss else 0,
            "indicators": indicators,
            "chart_data": chart_data
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/options/analyze")
async def analyze_options(request: OptionsAnalysisRequest):
    symbol = request.symbol.upper()
    expiry = request.expiry
    market_view = request.market_view

    try:
        # Get live option chain
        chain_df, expiries, spot_price = nse_client.options.option_chain(symbol)

        # Filter by expiry if specified
        if expiry and expiry in expiries:
            chain_df, _, _ = nse_client.options.option_chain(symbol, expiry_date=expiry)

        # Calculate metrics
        pcr = calculate_pcr(chain_df)
        max_pain = calculate_max_pain(chain_df)
        unusual_oi = detect_unusual_oi(chain_df)

        # IV percentile — use average IV of ATM options as proxy
        atm_idx = (chain_df['strikePrice'] - spot_price).abs().idxmin()
        atm_iv = float(chain_df.loc[atm_idx, 'CE_impliedVolatility'])
        # Simple percentile: below 15 = low, above 25 = high
        iv_percentile = min(100, max(0, int((atm_iv - 10) / 30 * 100)))

        strategies = suggest_options_strategy(market_view, pcr, iv_percentile, spot_price)

        # LLM explanation for options
        from groq import Groq
        client = Groq(api_key=os.getenv("GROQ_API_KEY"))
        

        prompt = f"""You are an expert options trader explaining to a retail investor.

Index: {symbol} | Spot: {spot_price} | Expiry: {expiry}
Investor View: {market_view}
PCR: {pcr} ({'Bearish' if pcr < 0.8 else 'Bullish' if pcr > 1.2 else 'Neutral'})
Max Pain: {max_pain} (market tends toward this at expiry)
ATM IV: {atm_iv:.1f}% | IV Percentile: {iv_percentile}th ({'cheap' if iv_percentile < 30 else 'expensive' if iv_percentile > 60 else 'moderate'})
Unusual OI Strikes: {[u['strike'] for u in unusual_oi[:3]]}

Respond in exactly 4 sections:
1. MARKET STRUCTURE (2 sentences): What option chain data reveals about smart money positioning
2. KEY LEVELS (2 sentences): Critical price zones from max pain and unusual OI activity
3. STRATEGY (2-3 sentences): Best strategy for {market_view} view given current IV, with specific strikes near {spot_price}
4. RISK WARNING (1 sentence): One scenario that invalidates this analysis"""

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": "Expert options analyst. Always cite specific numbers and strikes."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.3,
            max_tokens=500
        )

        # Convert chain to list for JSON response
        chain_list = []
        for _, row in chain_df.iterrows():
             chain_list.append({
              "strike": int(row['strikePrice']),
        "ce_oi": int(row['CE_openInterest']) if pd.notna(row['CE_openInterest']) else 0,
        "ce_chg_oi": int(row['CE_changeinOpenInterest']) if pd.notna(row['CE_changeinOpenInterest']) else 0,
        "ce_iv": float(row['CE_impliedVolatility']) if pd.notna(row['CE_impliedVolatility']) else 0,
        "ce_ltp": float(row['CE_lastPrice']) if pd.notna(row['CE_lastPrice']) else 0,
        "ce_volume": int(row['CE_totalTradedVolume']) if pd.notna(row['CE_totalTradedVolume']) else 0,
        "ce_bid": float(row['CE_bidprice']) if pd.notna(row['CE_bidprice']) else 0,
        "ce_ask": float(row['CE_askPrice']) if pd.notna(row['CE_askPrice']) else 0,
        "pe_oi": int(row['PE_openInterest']) if pd.notna(row['PE_openInterest']) else 0,
        "pe_chg_oi": int(row['PE_changeinOpenInterest']) if pd.notna(row['PE_changeinOpenInterest']) else 0,
        "pe_iv": float(row['PE_impliedVolatility']) if pd.notna(row['PE_impliedVolatility']) else 0,
        "pe_ltp": float(row['PE_lastPrice']) if pd.notna(row['PE_lastPrice']) else 0,
        "pe_volume": int(row['PE_totalTradedVolume']) if pd.notna(row['PE_totalTradedVolume']) else 0,
        "pe_bid": float(row['PE_bidprice']) if pd.notna(row['PE_bidprice']) else 0,
        "pe_ask": float(row['PE_askPrice']) if pd.notna(row['PE_askPrice']) else 0,
            })
        

        return {
            "symbol": symbol,
            "expiry": expiry,
            "expiries": expiries[:5],
            "spot_price": float(spot_price),
            "pcr": pcr,
            "max_pain": max_pain,
            "atm_iv": round(atm_iv, 2),
            "iv_percentile": iv_percentile,
            "unusual_oi": unusual_oi,
            "strategies": strategies,
            "explanation": response.choices[0].message.content,
            "chain": chain_list
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/market/mood")
async def market_mood():
    try:
        nifty = yf.Ticker("^NSEI")
        nifty_hist = nifty.history(period="5d")
        nifty_price = round(float(nifty_hist['Close'].iloc[-1]), 2)
        nifty_change = round(float(
            (nifty_hist['Close'].iloc[-1] - nifty_hist['Close'].iloc[-2])
            / nifty_hist['Close'].iloc[-2] * 100
        ), 2)

        vix = yf.Ticker("^INDIAVIX")
        vix_hist = vix.history(period="2d")
        vix_value = round(float(vix_hist['Close'].iloc[-1]), 2) if len(vix_hist) > 0 else 15.0

        # Get last working day for FII data
        today = datetime.now()
        days_back = 1
        while True:
            check = today - timedelta(days=days_back)
            if check.weekday() < 5:
                trade_date = check.strftime('%d-%m-%Y')
                break
            days_back += 1

        fii_data = None
        try:
            fii_raw = derivatives.fii_derivatives_statistics(trade_date=trade_date)
            nifty_fut = fii_raw[fii_raw['fii_derivatives'].str.contains('NIFTY FUTURES', na=False)]
            if not nifty_fut.empty:
                buy_val = float(nifty_fut['buy_value_in_Cr'].iloc[0])
                sell_val = float(nifty_fut['sell_value_in_Cr'].iloc[0])
                net = round(buy_val - sell_val, 2)
                fii_data = {
                    "value": f"{'+'if net>0 else ''}₹{abs(net):.0f} Cr",
                    "label": "Net Buyers" if net > 0 else "Net Sellers"
                }
        except:
            fii_data = {"value": "N/A", "label": "Unavailable"}

        # Mood score
        vix_score = max(0, min(100, 100 - (vix_value - 10) * 5))
        nifty_score = max(0, min(100, 50 + nifty_change * 10))
        mood_score = int(vix_score * 0.4 + nifty_score * 0.6)

        label = ("GREEDY" if mood_score >= 70 else
                 "OPTIMISTIC" if mood_score >= 55 else
                 "NEUTRAL" if mood_score >= 45 else
                 "CAUTIOUS" if mood_score >= 30 else "FEARFUL")

        # Get option chain PCR for mood
        try:
            chain_df, _, _ = nse_client.options.option_chain("NIFTY")
            pcr = calculate_pcr(chain_df)
        except:
            pcr = 1.0

        return {
            "score": mood_score,
            "label": label,
            "nifty": {"value": f"{nifty_price:,.2f}", "change": f"{nifty_change:+.2f}%"},
            "vix": {"value": str(vix_value), "change": ""},
            "pcr": {"value": str(pcr), "label": "Bearish" if pcr < 0.8 else "Bullish" if pcr > 1.2 else "Neutral"},
            "fii": fii_data or {"value": "N/A", "label": "N/A"}
        }

    except Exception as e:
        return {"score": 50, "label": "NEUTRAL", "error": str(e)}


@app.get("/api/stocks/scanner")
async def stock_scanner():
    """Scan Nifty 150 and return top signals"""
    symbols = [
        "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
        "HINDUNILVR", "WIPRO", "BAJFINANCE", "ASIANPAINT", "KOTAKBANK",
        "LT", "AXISBANK", "MARUTI", "SUNPHARMA", "TITAN"
    ]

    results = []
    for symbol in symbols[:10]:  # limit to 10 for speed
        try:
            ticker = yf.Ticker(f"{symbol}.NS")
            df = ticker.history(period="3mo", interval="1d")
            if df.empty:
                continue
            df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
            df = calculate_indicators(df)
            ml = run_ml(df)
            latest = df.iloc[-1]
            prev = df.iloc[-2]

            results.append({
                "symbol": symbol,
                "price": round(float(latest['Close']), 2),
                "change_pct": round(float((latest['Close'] - prev['Close']) / prev['Close'] * 100), 2),
                "rsi": round(float(latest['RSI']), 1),
                "signal": ml['signal'],
                "confidence": ml['confidence'],
            })
        except:
            continue

    return {"results": results}
@app.post("/api/alerts/stock")
async def send_stock_alert(request: StockAnalysisRequest):
    """Send a stock signal alert to Telegram"""
    symbol = request.symbol.upper()

    try:
        # Run quick analysis
        ticker = yf.Ticker(f"{symbol}.NS")
        df = ticker.history(period="1y", interval="1d")
        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
        df = calculate_indicators(df)
        ml = run_ml(df)

        latest = df.iloc[-1]
        current_price = round(float(latest['Close']), 2)
        atr = round(float(latest['ATR']), 2)

        # Calculate entry/exit
        if ml['signal'] == 'BUY':
            entry = current_price
            stop_loss = round(current_price - atr * 1.5, 2)
            target1 = round(current_price + atr * 1.5, 2)
            target2 = round(current_price + atr * 3, 2)
        elif ml['signal'] == 'SELL':
            entry = current_price
            stop_loss = round(current_price + atr * 1.5, 2)
            target1 = round(current_price - atr * 1.5, 2)
            target2 = round(current_price - atr * 3, 2)
        else:
            entry = current_price
            stop_loss = round(current_price - atr * 1.5, 2)
            target1 = round(current_price + atr * 1.5, 2)
            target2 = round(current_price + atr * 3, 2)

        message = format_stock_alert(
            symbol=symbol,
            signal=ml['signal'],
            confidence=ml['confidence'],
            price=current_price,
            entry=entry,
            stop_loss=stop_loss,
            target1=target1,
            target2=target2,
            reason=f"Top ML feature: {ml['top_features'][0]}",
            rsi=round(float(latest['RSI']), 1)
        )

        success = send_telegram_alert(message)
        return {"success": success, "message": "Alert sent" if success else "Alert failed"}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/alerts/test")
async def test_alert():
    """Send a test alert to verify Telegram is working"""
    message = """
🚀 <b>TradeOS Alert System Active!</b>

Your Telegram alerts are configured correctly.
You will now receive trading signals directly here.

⚠️ <i>All signals are for educational purposes only.</i>
"""
    success = send_telegram_alert(message.strip())
    return {"success": success}

@app.post("/api/scanner/run")
async def run_scanner_now():
    """Manually trigger the market scanner"""
    import asyncio
    from concurrent.futures import ThreadPoolExecutor

    executor = ThreadPoolExecutor()
    loop = asyncio.get_event_loop()
    results = await loop.run_in_executor(executor, scan_market)

    return {
        "status": "scan complete",
        "signals_found": len(results) if results else 0,
        "results": results or []
    }
@app.on_event("startup")
async def startup_event():
    print("TradeOS API starting...")
    print("Data source: NSE India + yfinance")

    # Start market scanner
    scheduler = BackgroundScheduler()
    scheduler.add_job(
        scan_market,
        'cron',
        day_of_week='mon-fri',
        hour='9-15',
        minute='15,30,45,0',
        id='market_scanner'
    )
    scheduler.start()
    print("Market scanner started — runs every 15 min during market hours")
@app.post("/api/stocks/predict")
async def predict_stock(request: StockAnalysisRequest):
    """Next day direction prediction"""
    symbol = request.symbol.upper()

    try:
        ticker = yf.Ticker(f"{symbol}.NS")
        df = ticker.history(period="2y", interval="1d")

        if df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {symbol}")

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]

        print(f"Training prediction model for {symbol}...")
        model, scaler, agg_features = train_prediction_model(df)

        if model is None:
            raise HTTPException(status_code=400, detail="Insufficient data for prediction")

        prediction = predict_next_day(df, model, scaler, agg_features)

        if prediction is None:
            raise HTTPException(status_code=400, detail="Prediction failed")

        # Get model accuracy on test set
        from sklearn.model_selection import train_test_split
        from prediction_engine import create_sequence_features, create_labels
        from sklearn.preprocessing import MinMaxScaler

        df_feat = calculate_features(df.copy())
        labels, _ = create_labels(df_feat)
        X_seq, valid_indices = create_sequence_features(df_feat, lookback=10)

        aggregate_features = agg_features
        X_agg = df_feat[aggregate_features].iloc[valid_indices[:-1]].values
        X_seq = X_seq[:-1]
        y = labels[valid_indices[:-1]]

        import numpy as np
        import math
        X_combined = np.hstack([X_seq, X_agg])
        valid_mask = ~np.any(np.isnan(X_combined), axis=1)
        X_combined = X_combined[valid_mask]
        y = y[valid_mask]

        split = int(len(X_combined) * 0.8)
        X_test = X_combined[split:]
        y_test = y[split:]
        X_test_scaled = scaler.transform(X_test)
        accuracy = round(model.score(X_test_scaled, y_test) * 100, 1)

        prediction['model_accuracy'] = accuracy

        return {
            "symbol": symbol,
            "prediction": prediction,
            "disclaimer": "Predictions are probabilistic estimates for educational purposes only"
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
@app.post("/api/stocks/backtest")
async def backtest_stock(request: StockAnalysisRequest):
    """Run historical backtest on prediction model"""
    symbol = request.symbol.upper()

    try:
        print(f"Fetching data for backtest: {symbol}")
        ticker = yf.Ticker(f"{symbol}.NS")
        df = ticker.history(period="2y", interval="1d")

        if df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {symbol}")

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]

        results = run_backtest(df, symbol)

        print(f"Backtest results: {results}")
        if results is None:
            return {"error": "results was None", "detail": "check terminal"}

        return results

    except HTTPException:
        raise
    except Exception as e:
         import traceback
         print(f"Backtest error: {traceback.format_exc()}")
         raise HTTPException(status_code=500, detail=str(e))
@app.get("/api/mutualfunds/search")
async def search_funds(q: str):
    """Search mutual funds by name"""
    try:
        import requests
        response = requests.get(
            f"https://api.mfapi.in/mf/search?q={q}",
            timeout=10
        )
        funds = response.json()
        return {"funds": funds[:20]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/mutualfunds/{scheme_code}")
async def get_fund_data(scheme_code: str):
    """Get NAV history and fund details"""
    try:
        import requests

        response = requests.get(
            f"https://api.mfapi.in/mf/{scheme_code}",
            timeout=10
        )
        data = response.json()

        if 'data' not in data:
            raise HTTPException(status_code=404, detail="Fund not found")

        # Parse NAV history
        nav_history = []
        for item in data['data'][:365]:  # last 1 year
            try:
                nav_history.append({
                    "date": item['date'],
                    "nav": float(item['nav'])
                })
            except:
                continue

        # Reverse to chronological order
        nav_history.reverse()

        if not nav_history:
            raise HTTPException(status_code=404, detail="No NAV data found")

        # Calculate returns
        current_nav = nav_history[-1]['nav']
        nav_1m_ago = nav_history[-22]['nav'] if len(nav_history) >= 22 else nav_history[0]['nav']
        nav_3m_ago = nav_history[-66]['nav'] if len(nav_history) >= 66 else nav_history[0]['nav']
        nav_6m_ago = nav_history[-132]['nav'] if len(nav_history) >= 132 else nav_history[0]['nav']
        nav_1y_ago = nav_history[0]['nav']

        returns = {
            "1m": round((current_nav - nav_1m_ago) / nav_1m_ago * 100, 2),
            "3m": round((current_nav - nav_3m_ago) / nav_3m_ago * 100, 2),
            "6m": round((current_nav - nav_6m_ago) / nav_6m_ago * 100, 2),
            "1y": round((current_nav - nav_1y_ago) / nav_1y_ago * 100, 2),
        }

        # Benchmark comparison — Nifty 50 returns
        try:
            nifty = yf.Ticker("^NSEI")
            nifty_hist = nifty.history(period="1y")
            nifty_current = float(nifty_hist['Close'].iloc[-1])
            nifty_1y_ago = float(nifty_hist['Close'].iloc[0])
            nifty_1y_return = round((nifty_current - nifty_1y_ago) / nifty_1y_ago * 100, 2)
            beats_benchmark = returns['1y'] > nifty_1y_return
        except:
            nifty_1y_return = 0
            beats_benchmark = None

        # SIP calculation
        def calculate_sip(monthly_amount, years, expected_return_pct):
            monthly_rate = expected_return_pct / 12 / 100
            months = years * 12
            if monthly_rate == 0:
                return monthly_amount * months
            future_value = monthly_amount * (
                ((1 + monthly_rate) ** months - 1) / monthly_rate
            ) * (1 + monthly_rate)
            return round(future_value, 2)

        # Use 1y return as expected return (conservative)
        expected_return = max(returns['1y'], 8)  # minimum 8% assumption

        sip_projections = {
            "monthly_5000": {
                "5y": calculate_sip(5000, 5, expected_return),
                "10y": calculate_sip(5000, 10, expected_return),
                "20y": calculate_sip(5000, 20, expected_return),
            },
            "monthly_10000": {
                "5y": calculate_sip(10000, 5, expected_return),
                "10y": calculate_sip(10000, 10, expected_return),
                "20y": calculate_sip(10000, 20, expected_return),
            }
        }

        # AI analysis
        try:
            from groq import Groq
            
            client = Groq(api_key=os.getenv("GROQ_API_KEY"))

            prompt = f"""You are a mutual fund advisor. Analyze this fund briefly.

Fund: {data['meta'].get('fund_house', 'Unknown')} — {data['meta'].get('scheme_name', 'Unknown')}
Category: {data['meta'].get('scheme_category', 'Unknown')}
Current NAV: ₹{current_nav}

Returns:
- 1 Month: {returns['1m']}%
- 3 Months: {returns['3m']}%
- 6 Months: {returns['6m']}%
- 1 Year: {returns['1y']}%
- Nifty 50 1Y Return: {nifty_1y_return}%
- Beats Benchmark: {beats_benchmark}

Give exactly 3 sentences:
1. Fund performance summary with specific numbers
2. Whether this fund is worth investing in and why
3. One specific recommendation (continue SIP / start SIP / avoid / switch)"""

            response_llm = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": "Precise mutual fund advisor. Always cite numbers."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,
                max_tokens=200
            )
            ai_analysis = response_llm.choices[0].message.content
        except Exception as e:
            ai_analysis = f"Fund has delivered {returns['1y']}% returns over 1 year."

        return {
            "scheme_code": scheme_code,
            "name": data['meta'].get('scheme_name', 'Unknown'),
            "fund_house": data['meta'].get('fund_house', 'Unknown'),
            "category": data['meta'].get('scheme_category', 'Unknown'),
            "current_nav": current_nav,
            "returns": returns,
            "nifty_1y_return": nifty_1y_return,
            "beats_benchmark": beats_benchmark,
            "sip_projections": sip_projections,
            "ai_analysis": ai_analysis,
            "nav_history": nav_history[-60:],  # last 60 days for chart
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
@app.get("/api/commodities")
async def get_commodities():
    """Get live commodity prices and analysis"""

    commodities = [
        {"name": "Gold", "symbol": "GC=F", "unit": "USD/oz", "inr_multiplier": 0.0321507 * 83.5, "indian_unit": "₹/10g"},
        {"name": "Silver", "symbol": "SI=F", "unit": "USD/oz", "inr_multiplier": 83.5 / 31.1035, "indian_unit": "₹/kg"},
        {"name": "Crude Oil", "symbol": "CL=F", "unit": "USD/barrel", "inr_multiplier": 83.5, "indian_unit": "₹/barrel"},
        {"name": "Natural Gas", "symbol": "NG=F", "unit": "USD/MMBtu", "inr_multiplier": 83.5, "indian_unit": "₹/MMBtu"},
        {"name": "Copper", "symbol": "HG=F", "unit": "USD/lb", "inr_multiplier": 83.5 * 2.20462, "indian_unit": "₹/kg"},
    ]

    # Get USD/INR rate once before the loop
    try:
        usdinr = yf.Ticker("USDINR=X")
        usdinr_data = usdinr.history(period="1d")
        usd_inr_rate = float(usdinr_data['Close'].iloc[-1]) if not usdinr_data.empty else 83.5
    except:
        usd_inr_rate = 83.5

    results = []

    for commodity in commodities:
        try:
            ticker = yf.Ticker(commodity['symbol'])
            df = ticker.history(period="1y", interval="1d")

            if df.empty:
                continue

            df = df[['Open', 'High', 'Low', 'Close', 'Volume']]

            current = float(df['Close'].iloc[-1])
            prev = float(df['Close'].iloc[-2])
            week_ago = float(df['Close'].iloc[-5]) if len(df) >= 5 else prev
            month_ago = float(df['Close'].iloc[-22]) if len(df) >= 22 else prev
            year_ago = float(df['Close'].iloc[0])

            change_1d = round((current - prev) / prev * 100, 2)
            change_1w = round((current - week_ago) / week_ago * 100, 2)
            change_1m = round((current - month_ago) / month_ago * 100, 2)
            change_1y = round((current - year_ago) / year_ago * 100, 2)

            # Calculate INR price
            multiplier = commodity.get('inr_multiplier', usd_inr_rate)
            inr_price = round(current * multiplier, 2)

            # Quick technical signal
            sma20 = float(df['Close'].rolling(20).mean().iloc[-1])
            sma50 = float(df['Close'].rolling(50).mean().iloc[-1])
            delta = df['Close'].diff()
            gain = delta.where(delta > 0, 0).rolling(14).mean()
            loss = (-delta.where(delta < 0, 0)).rolling(14).mean()
            rs = gain / loss
            rsi = float((100 - (100 / (1 + rs))).iloc[-1])

            if current > sma20 > sma50 and rsi < 70:
                signal = "BUY"
            elif current < sma20 < sma50 and rsi > 30:
                signal = "SELL"
            else:
                signal = "HOLD"

            # Chart data
            chart_data = [
                {"date": str(idx)[:10], "price": round(float(row['Close']), 2)}
                for idx, row in df.tail(60).iterrows()
            ]

            results.append({
                "name": commodity['name'],
                "symbol": commodity['symbol'],
                "unit": commodity['unit'],
                "current_price": round(current, 2),
                "change_1d": change_1d,
                "change_1w": change_1w,
                "change_1m": change_1m,
                "change_1y": change_1y,
                "rsi": round(rsi, 1),
                "sma20": round(sma20, 2),
                "signal": signal,
                "chart_data": chart_data,
                "inr_price": inr_price,
                "indian_unit": commodity.get('indian_unit', ''),
                "usd_inr_rate": round(usd_inr_rate, 2),
            })

        except Exception as e:
            print(f"Error fetching {commodity['name']}: {e}")
            continue

    # News sentiment for each commodity
    import requests as req
    
    NEWS_API_KEY=os.getenv("NEWS_API_KEY")

    commodity_news_map = {
        "Gold": "gold price market",
        "Silver": "silver price market",
        "Crude Oil": "crude oil price OPEC",
        "Natural Gas": "natural gas price",
        "Copper": "copper price market",
        "Aluminium": "aluminium price market",
    }

    for result in results:
        try:
            news_response = req.get(
                "https://newsapi.org/v2/everything",
                params={
                    "q": commodity_news_map.get(result['name'], result['name']),
                    "language": "en",
                    "sortBy": "publishedAt",
                    "pageSize": 5,
                    "apiKey": NEWS_API_KEY
                },
                timeout=5
            )
            articles = news_response.json().get('articles', [])
            headlines = [a['title'] for a in articles if a.get('title') and '[Removed]' not in a['title']][:5]

            if headlines:
                sentiment_model = get_sentiment_model()
                sentiments = []
                for h in headlines:
                    try:
                        r = sentiment_model(h[:512])[0]
                        sentiments.append(r['label'])
                    except:
                        continue

                pos = sentiments.count('positive')
                neg = sentiments.count('negative')
                total = len(sentiments)
                score = (pos - neg) / total if total > 0 else 0
                result['news_sentiment'] = 'POSITIVE' if score > 0.2 else 'NEGATIVE' if score < -0.2 else 'NEUTRAL'
                result['news_headlines'] = headlines[:3]
            else:
                result['news_sentiment'] = 'NEUTRAL'
                result['news_headlines'] = []
        except Exception as e:
            result['news_sentiment'] = 'NEUTRAL'
            result['news_headlines'] = []

    # Gold vs Nifty correlation insight
    try:
        nifty = yf.Ticker("^NSEI")
        nifty_df = nifty.history(period="1y")
        nifty_1y = round((float(nifty_df['Close'].iloc[-1]) - float(nifty_df['Close'].iloc[0])) / float(nifty_df['Close'].iloc[0]) * 100, 2)
    except:
        nifty_1y = 0

    # AI market commentary
    try:
        from groq import Groq
        
        client = Groq(api_key=os.getenv("GROQ_API_KEY"))

        commodity_summary = "\n".join([
            f"- {r['name']}: ${r['current_price']} / {r['indian_unit']}: ₹{r['inr_price']} ({r['change_1d']:+.2f}% today, {r['change_1y']:+.2f}% 1Y)"
            for r in results
        ])

        prompt = f"""You are a commodity market analyst. Give a 3-sentence market commentary.

Current Commodity Prices:
{commodity_summary}
Nifty 50 1Y Return: {nifty_1y}%
USD/INR Rate: {usd_inr_rate}

Cover: which commodity is strongest, any notable trends, and one actionable insight for Indian investors."""

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": "Precise commodity analyst. Always cite specific numbers."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.3,
            max_tokens=200
        )
        commentary = response.choices[0].message.content
    except:
        commentary = "Commodity market data loaded successfully."

    return {
        "commodities": results,
        "nifty_1y": nifty_1y,
        "commentary": commentary,
        "usd_inr_rate": usd_inr_rate,
        "last_updated": datetime.now().strftime("%d %b %Y %I:%M %p")
    }


@app.get("/api/commodities/{symbol}")
async def get_commodity_detail(symbol: str):
    """Detailed analysis for a specific commodity"""
    try:
        clean_symbol = symbol.replace("-", "=")
        ticker = yf.Ticker(clean_symbol)
        df = ticker.history(period="2y", interval="1d")

        if df.empty:
            raise HTTPException(status_code=404, detail="Commodity not found")

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
        df = calculate_indicators(df)

        latest = df.iloc[-1]
        prev = df.iloc[-2]

        # Support resistance
        sr = get_support_resistance(df)

        # Chart data
        chart_data = [
            {
                "date": str(idx)[:10],
                "open": round(float(row['Open']), 2),
                "high": round(float(row['High']), 2),
                "low": round(float(row['Low']), 2),
                "close": round(float(row['Close']), 2),
                "volume": int(row['Volume']) if not math.isnan(float(row['Volume'])) else 0,
                "sma20": clean_float(row['SMA_20']),
                "sma50": clean_float(row['SMA_50']),
                "rsi": clean_float(row['RSI']),
                "macd_histogram": clean_float(row['MACD_Histogram']),
            }
            for idx, row in df.tail(120).iterrows()
        ]

        return {
            "symbol": clean_symbol,
            "current_price": round(float(latest['Close']), 2),
            "price_change": round(float(latest['Close'] - prev['Close']), 2),
            "price_change_pct": round(float((latest['Close'] - prev['Close']) / prev['Close'] * 100), 2),
            "indicators": {
                "rsi": clean_float(latest['RSI']),
                "macd_histogram": clean_float(latest['MACD_Histogram']),
                "price_vs_sma20": clean_float(latest['Price_vs_SMA20']),
                "price_vs_sma50": clean_float(latest['Price_vs_SMA50']),
            },
            "support_resistance": sr,
            "chart_data": chart_data,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
@app.get("/api/commodities/intelligence/{symbol}")
async def commodity_intelligence(symbol: str):
    """
    Full commodity intelligence:
    - Trade setup with entry/stop/target
    - Correlation data
    - MCX specs
    - Global events
    """
    import requests as req

    commodity_map = {
        "GOLD": {
            "yf_symbol": "GC=F",
            "name": "Gold",
            "mcx_lot": 100,
            "mcx_unit": "grams",
            "mcx_conversion": 0.0321507,  # troy oz to 10g
            "mcx_margin_pct": 4,
            "tick_size": 1,
            "correlations": {
                "USD Index": "DX-Y.NYB",
                "Silver": "SI=F",
                "Nifty": "^NSEI"
            },
            "drivers": [
                "US Federal Reserve interest rate decisions",
                "USD strength — inverse relationship",
                "Global geopolitical uncertainty",
                "Indian festive season demand (Oct-Nov)",
                "ETF inflows/outflows"
            ],
            "seasonal": "Typically strong Oct-Jan (Diwali + wedding season demand)"
        },
        "SILVER": {
            "yf_symbol": "SI=F",
            "name": "Silver",
            "mcx_lot": 30,
            "mcx_unit": "kg",
            "mcx_conversion": 32.1507,
            "mcx_margin_pct": 5,
            "tick_size": 1,
            "correlations": {
                "Gold": "GC=F",
                "Copper": "HG=F",
                "USD Index": "DX-Y.NYB"
            },
            "drivers": [
                "Industrial demand (solar panels, electronics)",
                "Gold-Silver ratio — when ratio > 80, silver is undervalued",
                "Manufacturing activity (PMI data)",
                "US Dollar movement"
            ],
            "seasonal": "Typically strong Q1 (industrial restocking) and Q4"
        },
        "CRUDEOIL": {
            "yf_symbol": "CL=F",
            "name": "Crude Oil",
            "mcx_lot": 100,
            "mcx_unit": "barrels",
            "mcx_conversion": 1,
            "mcx_margin_pct": 3,
            "tick_size": 1,
            "correlations": {
                "Nifty Energy": "^NSEI",
                "USD Index": "DX-Y.NYB",
                "Natural Gas": "NG=F"
            },
            "drivers": [
                "OPEC+ production decisions",
                "US crude inventory data (every Wednesday)",
                "Geopolitical tensions in Middle East",
                "Global economic growth expectations",
                "USD strength — inverse relationship"
            ],
            "seasonal": "Typically strong May-August (US driving season)"
        },
        "NATURALGAS": {
            "yf_symbol": "NG=F",
            "name": "Natural Gas",
            "mcx_lot": 1250,
            "mcx_unit": "MMBtu",
            "mcx_conversion": 1,
            "mcx_margin_pct": 5,
            "tick_size": 0.1,
            "correlations": {
                "Crude Oil": "CL=F",
                "USD Index": "DX-Y.NYB"
            },
            "drivers": [
                "Weather forecasts (cold winter = demand spike)",
                "US natural gas storage data (every Thursday)",
                "LNG export capacity",
                "Power generation demand"
            ],
            "seasonal": "Typically spikes Nov-Feb (winter heating demand)"
        },
        "COPPER": {
            "yf_symbol": "HG=F",
            "name": "Copper",
            "mcx_lot": 250,
            "mcx_unit": "kg",
            "mcx_conversion": 2.20462,
            "mcx_margin_pct": 4,
            "tick_size": 0.5,
            "correlations": {
                "USD Index": "DX-Y.NYB",
                "China PMI": None,
                "Silver": "SI=F"
            },
            "drivers": [
                "China manufacturing activity (biggest copper consumer)",
                "Global PMI data",
                "Electric vehicle demand growth",
                "USD movement",
                "LME inventory levels"
            ],
            "seasonal": "Typically strong Q1-Q2 (Chinese industrial restocking)"
        }
    }

    sym = symbol.upper()
    if sym not in commodity_map:
        raise HTTPException(status_code=404, detail=f"Commodity {symbol} not found")

    spec = commodity_map[sym]

    try:
        # Fetch price data
        ticker = yf.Ticker(spec['yf_symbol'])
        df = ticker.history(period="1y", interval="1d")

        if df.empty:
            raise HTTPException(status_code=404, detail="No data available")

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
        df = calculate_indicators(df)

        latest = df.iloc[-1]
        current_price = round(float(latest['Close']), 2)
        atr = round(float(latest['ATR']), 2)
        rsi = round(float(latest['RSI']), 1)

        # Get live USD/INR
        try:
            usdinr_ticker = yf.Ticker("USDINR=X")
            usdinr_data = usdinr_ticker.history(period="1d")
            usd_inr = float(usdinr_data['Close'].iloc[-1]) if not usdinr_data.empty else 83.5
        except:
            usd_inr = 83.5

        # MCX price estimate
        if sym == "GOLD":
            mcx_price = round(current_price * usd_inr * 0.0321507 * 10, 2)
            mcx_unit_label = "₹/10g"
        elif sym == "SILVER":
            mcx_price = round(current_price * usd_inr / 31.1035 * 1000, 2)
            mcx_unit_label = "₹/kg"
        elif sym == "CRUDEOIL":
            mcx_price = round(current_price * usd_inr, 2)
            mcx_unit_label = "₹/barrel"
        elif sym == "NATURALGAS":
            mcx_price = round(current_price * usd_inr, 2)
            mcx_unit_label = "₹/MMBtu"
        elif sym == "COPPER":
            mcx_price = round(current_price * usd_inr * 2.20462 / 1000, 2)
            mcx_unit_label = "₹/kg"
        else:
            mcx_price = round(current_price * usd_inr, 2)
            mcx_unit_label = "₹/unit"

        # Trade setup
        price_vs_sma20 = float(latest['Price_vs_SMA20'])
        price_vs_sma50 = float(latest['Price_vs_SMA50'])
        macd_hist = float(latest['MACD_Histogram'])

        # Determine bias
        bullish_signals = 0
        bearish_signals = 0

        if rsi < 40: bullish_signals += 2
        elif rsi > 60: bearish_signals += 2

        if macd_hist > 0: bullish_signals += 1
        else: bearish_signals += 1

        if price_vs_sma20 > 0: bullish_signals += 1
        else: bearish_signals += 1

        if price_vs_sma50 > 0: bullish_signals += 1
        else: bearish_signals += 1

        if bullish_signals >= 3:
            bias = "BULLISH"
            entry = round(current_price, 2)
            stop_loss = round(current_price - atr * 1.5, 2)
            target_1 = round(current_price + atr * 1.5, 2)
            target_2 = round(current_price + atr * 3, 2)
            target_3 = round(current_price + atr * 5, 2)
        elif bearish_signals >= 3:
            bias = "BEARISH"
            entry = round(current_price, 2)
            stop_loss = round(current_price + atr * 1.5, 2)
            target_1 = round(current_price - atr * 1.5, 2)
            target_2 = round(current_price - atr * 3, 2)
            target_3 = round(current_price - atr * 5, 2)
        else:
            bias = "NEUTRAL"
            entry = round(current_price, 2)
            stop_loss = round(current_price - atr * 1.5, 2)
            target_1 = round(current_price + atr * 1.5, 2)
            target_2 = round(current_price + atr * 3, 2)
            target_3 = round(current_price + atr * 5, 2)

        risk = round(abs(entry - stop_loss), 2)
        reward = round(abs(target_1 - entry), 2)
        rr_ratio = round(reward / risk, 2) if risk > 0 else 0

        # MCX lot value and margin
        lot_value = round(mcx_price * spec['mcx_lot'], 2)
        margin_required = round(lot_value * spec['mcx_margin_pct'] / 100, 2)

        # Correlation data
        correlations = []
        for corr_name, corr_symbol in spec['correlations'].items():
            if corr_symbol is None:
                continue
            try:
                corr_ticker = yf.Ticker(corr_symbol)
                corr_df = corr_ticker.history(period="3mo", interval="1d")
                if corr_df.empty:
                    continue

                corr_current = round(float(corr_df['Close'].iloc[-1]), 2)
                corr_prev = round(float(corr_df['Close'].iloc[-2]), 2)
                corr_change = round((corr_current - corr_prev) / corr_prev * 100, 2)

                # Calculate actual correlation coefficient
                merged = df['Close'].tail(60).reset_index(drop=True)
                corr_series = corr_df['Close'].tail(60).reset_index(drop=True)
                min_len = min(len(merged), len(corr_series))
                if min_len > 10:
                    correlation_coef = round(float(merged.tail(min_len).corr(corr_series.tail(min_len))), 2)
                else:
                    correlation_coef = 0

                correlations.append({
                    "name": corr_name,
                    "symbol": corr_symbol,
                    "current": corr_current,
                    "change": corr_change,
                    "correlation": correlation_coef,
                    "relationship": "Inverse" if correlation_coef < -0.3 else "Positive" if correlation_coef > 0.3 else "Weak"
                })
            except Exception as e:
                print(f"Correlation error for {corr_name}: {e}")
                continue

        # Support Resistance
        sr = get_support_resistance(df)

        # Chart data
        chart_data = []
        for idx, row in df.tail(120).iterrows():
            chart_data.append({
                "date": str(idx)[:10],
                "open": clean_float(row['Open']),
                "high": clean_float(row['High']),
                "low": clean_float(row['Low']),
                "close": clean_float(row['Close']),
                "volume": int(row['Volume']) if not math.isnan(float(row['Volume'])) else 0,
                "sma20": clean_float(row['SMA_20']),
                "sma50": clean_float(row['SMA_50']),
                "rsi": clean_float(row['RSI']),
                "macd_histogram": clean_float(row['MACD_Histogram']),
            })

        # Global events affecting this commodity
        events = {
            "GOLD": [
                {"event": "US Fed Meeting", "next": "July 29-30, 2026", "impact": "HIGH", "direction": "Gold falls if rates rise"},
                {"event": "US CPI Data", "next": "July 15, 2026", "impact": "HIGH", "direction": "High CPI = Gold rises"},
                {"event": "India RBI Policy", "next": "August 6, 2026", "impact": "MEDIUM", "direction": "Rate cuts boost gold demand"},
                {"event": "Diwali Season", "next": "October 2026", "impact": "HIGH", "direction": "Seasonal demand spike expected"},
            ],
            "SILVER": [
                {"event": "US Fed Meeting", "next": "July 29-30, 2026", "impact": "HIGH", "direction": "Rate cuts boost silver"},
                {"event": "China PMI Data", "next": "Monthly", "impact": "HIGH", "direction": "Strong PMI = industrial demand rises"},
                {"event": "US Industrial Production", "next": "Monthly", "impact": "MEDIUM", "direction": "Strong production = demand rises"},
            ],
            "CRUDEOIL": [
                {"event": "OPEC+ Meeting", "next": "June 2026", "impact": "VERY HIGH", "direction": "Production cut = price rises"},
                {"event": "US EIA Inventory", "next": "Every Wednesday 8PM IST", "impact": "HIGH", "direction": "Draw = bullish, Build = bearish"},
                {"event": "US Jobs Data", "next": "First Friday monthly", "impact": "MEDIUM", "direction": "Strong jobs = demand growth"},
                {"event": "Fed Meeting", "next": "July 29-30, 2026", "impact": "HIGH", "direction": "Rate cuts = dollar weak = oil rises"},
            ],
            "NATURALGAS": [
                {"event": "EIA Storage Report", "next": "Every Thursday 8PM IST", "impact": "VERY HIGH", "direction": "Low storage = price spike"},
                {"event": "US Weather Forecast", "next": "Weekly", "impact": "HIGH", "direction": "Cold snap = demand surge"},
                {"event": "LNG Export Data", "next": "Monthly", "impact": "MEDIUM", "direction": "High exports = domestic supply tight"},
            ],
            "COPPER": [
                {"event": "China PMI Data", "next": "Monthly", "impact": "VERY HIGH", "direction": "Strong PMI = copper demand rises"},
                {"event": "LME Inventory Report", "next": "Daily", "impact": "HIGH", "direction": "Low inventory = price rises"},
                {"event": "US Fed Meeting", "next": "July 29-30, 2026", "impact": "HIGH", "direction": "Rate cuts = growth optimism = demand rises"},
                {"event": "China Trade Data", "next": "Monthly", "impact": "HIGH", "direction": "Strong exports = industrial demand"},
            ],
        }

        # AI Trade Commentary
        try:
            from groq import Groq
            
            client = Groq(api_key=os.getenv("GROQ_API_KEY"))

            prompt = f"""You are a commodity trading expert advising an Indian MCX trader.

Commodity: {spec['name']}
Current Price: ${current_price} | MCX Estimate: ₹{mcx_price} {mcx_unit_label}
RSI: {rsi} | ATR: {atr}
Price vs SMA20: {round(price_vs_sma20, 1)}% | Price vs SMA50: {round(price_vs_sma50, 1)}%
MACD Histogram: {round(macd_hist, 3)}
Bias: {bias}
Support: {sr['support']} | Resistance: {sr['resistance']}
Suggested Entry: ${entry} | Stop Loss: ${stop_loss}
Target 1: ${target_1} | Target 2: ${target_2}
Risk/Reward: 1:{rr_ratio}
MCX Lot Size: {spec['mcx_lot']} {spec['mcx_unit']}
Margin Required: ₹{margin_required}

Key Drivers: {', '.join(spec['drivers'][:3])}
Seasonal Pattern: {spec['seasonal']}

Give exactly 4 sections:
1. MARKET STRUCTURE (2 sentences): What is {spec['name']} doing technically right now with specific numbers
2. KEY DRIVER (1-2 sentences): What is the single most important factor driving {spec['name']} right now
3. TRADE SETUP (2-3 sentences): Specific entry strategy for MCX traders with rupee values, stop loss rationale, and which target to exit at
4. RISK WARNING (1 sentence): What event or scenario would immediately invalidate this setup"""

            response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": "Expert commodity trading analyst. Always cite specific price levels in both USD and INR. Focus on actionable MCX trading guidance."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,
                max_tokens=500
            )
            ai_commentary = response.choices[0].message.content
        except Exception as e:
            ai_commentary = f"{spec['name']} is currently {bias.lower()} with RSI at {rsi}. Entry near ${entry} with stop at ${stop_loss}."

        return {
            "symbol": sym,
            "name": spec['name'],
            "current_price_usd": current_price,
            "mcx_price": mcx_price,
            "mcx_unit_label": mcx_unit_label,
            "usd_inr": round(usd_inr, 2),
            "bias": bias,
            "rsi": rsi,
            "atr": atr,
            "trade_setup": {
                "bias": bias,
                "entry": entry,
                "stop_loss": stop_loss,
                "target_1": target_1,
                "target_2": target_2,
                "target_3": target_3,
                "risk": risk,
                "reward": reward,
                "rr_ratio": rr_ratio,
                "bullish_signals": bullish_signals,
                "bearish_signals": bearish_signals,
            },
            "mcx_specs": {
                "lot_size": spec['mcx_lot'],
                "unit": spec['mcx_unit'],
                "lot_value": lot_value,
                "margin_required": margin_required,
                "margin_pct": spec['mcx_margin_pct'],
                "tick_size": spec['tick_size'],
            },
            "support_resistance": sr,
            "correlations": correlations,
            "key_drivers": spec['drivers'],
            "seasonal_pattern": spec['seasonal'],
            "global_events": events.get(sym, []),
            "ai_commentary": ai_commentary,
            "chart_data": chart_data,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)