import streamlit as st
import plotly.graph_objects as go
import pandas as pd
import numpy as np
import yfinance as yf
import time
import warnings
warnings.filterwarnings('ignore')

# Page configuration — must be first Streamlit command
st.set_page_config(
    page_title="TradeOS — AI Trading Co-Pilot",
    page_icon="📈",
    layout="wide",  # use full browser width
    initial_sidebar_state="expanded"
)

# Custom CSS for cleaner look
st.markdown("""
    <style>
    .main-header {
        font-size: 2rem;
        font-weight: 700;
        color: #00D4AA;
    }
    .metric-card {
        background-color: #1E1E2E;
        padding: 1rem;
        border-radius: 8px;
        border: 1px solid #333;
    }
    .signal-buy { color: #00D4AA; font-weight: bold; font-size: 1.5rem; }
    .signal-sell { color: #FF4B6E; font-weight: bold; font-size: 1.5rem; }
    .signal-hold { color: #FFB347; font-weight: bold; font-size: 1.5rem; }
    .explanation-box {
        background-color: #1A1A2E;
        padding: 1.5rem;
        border-radius: 8px;
        border-left: 4px solid #00D4AA;
        margin-top: 1rem;
    }
    </style>
""", unsafe_allow_html=True)
@st.cache_data(ttl=300)  # cache data for 5 minutes
def fetch_and_process(symbol):
    """
    Fetch stock data and calculate all indicators
    @st.cache_data means Streamlit won't re-fetch
    if the same symbol is requested within 5 minutes
    Saves API calls and makes app faster
    """
    ticker = yf.Ticker(f"{symbol}.NS")
    df = ticker.history(period="1y", interval="1d")
    info = ticker.info
    df = df[['Open', 'High', 'Low', 'Close', 'Volume']]

    # SMA
    df['SMA_20'] = df['Close'].rolling(window=20).mean()
    df['SMA_50'] = df['Close'].rolling(window=50).mean()
    df['Price_vs_SMA20'] = (df['Close'] - df['SMA_20']) / df['SMA_20'] * 100
    df['Price_vs_SMA50'] = (df['Close'] - df['SMA_50']) / df['SMA_50'] * 100

    # RSI
    delta = df['Close'].diff()
    gain = delta.where(delta > 0, 0)
    loss = -delta.where(delta < 0, 0)
    avg_gain = gain.rolling(window=14).mean()
    avg_loss = loss.rolling(window=14).mean()
    rs = avg_gain / avg_loss
    df['RSI'] = 100 - (100 / (1 + rs))

    # MACD
    ema_12 = df['Close'].ewm(span=12, adjust=False).mean()
    ema_26 = df['Close'].ewm(span=26, adjust=False).mean()
    df['MACD'] = ema_12 - ema_26
    df['Signal_Line'] = df['MACD'].ewm(span=9, adjust=False).mean()
    df['MACD_Histogram'] = df['MACD'] - df['Signal_Line']

    # Bollinger Bands
    df['BB_Middle'] = df['Close'].rolling(window=20).mean()
    df['BB_Std'] = df['Close'].rolling(window=20).std()
    df['BB_Upper'] = df['BB_Middle'] + (df['BB_Std'] * 2)
    df['BB_Lower'] = df['BB_Middle'] - (df['BB_Std'] * 2)
    df['BB_Position'] = (df['Close'] - df['BB_Lower']) / (df['BB_Upper'] - df['BB_Lower'])

    # Volume Ratio
    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(window=20).mean()

    return df, info


def run_ml_model(df):
    """Train and predict using Random Forest"""
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.model_selection import train_test_split

    feature_columns = [
        'RSI', 'MACD', 'MACD_Histogram', 'Signal_Line',
        'Price_vs_SMA20', 'Price_vs_SMA50',
        'Volume_Ratio', 'BB_Position'
    ]

    future_price = df['Close'].shift(-10)
    future_return = (future_price - df['Close']) / df['Close']
    conditions = [future_return >= 0.03, future_return <= -0.03]
    df['Label'] = np.select(conditions, [2, 0], default=1)

    df_clean = df.dropna(subset=feature_columns + ['Label']).iloc[:-10]
    X = df_clean[feature_columns]
    y = df_clean['Label']

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, shuffle=False
    )

    model = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)
    model.fit(X_train, y_train)

    latest = df[feature_columns].iloc[-1].values.reshape(1, -1)
    prediction = model.predict(latest)[0]
    probabilities = model.predict_proba(latest)[0]

    signal_map = {0: 'SELL', 1: 'HOLD', 2: 'BUY'}
    classes = list(model.classes_)
    prob_sell = round(probabilities[classes.index(0)] * 100, 1) if 0 in classes else 0
    prob_hold = round(probabilities[classes.index(1)] * 100, 1) if 1 in classes else 0
    prob_buy = round(probabilities[classes.index(2)] * 100, 1) if 2 in classes else 0

    return signal_map[prediction], round(max(probabilities) * 100, 1), prob_buy, prob_hold, prob_sell


@st.cache_resource  # cache model itself — don't reload every time
def load_finbert():
    from transformers import pipeline
    return pipeline(
        "sentiment-analysis",
        model="ProsusAI/finbert",
        tokenizer="ProsusAI/finbert"
    )


def get_sentiment(company_name):
    import requests
    NEWS_API_KEY = "f40f6af545ab4f048ef6e05d794ff555"  # replace with yours

    url = "https://newsapi.org/v2/everything"
    params = {
        "q": company_name,
        "language": "en",
        "sortBy": "publishedAt",
        "pageSize": 10,
        "apiKey": NEWS_API_KEY
    }
    response = requests.get(url, params=params)
    data = response.json()

    headlines = []
    if data.get("status") == "ok":
        for article in data.get("articles", []):
            title = article.get("title", "")
            if title and "[Removed]" not in title:
                headlines.append(title)

    if not headlines:
        return 0, "NEUTRAL", []

    sentiment_model = load_finbert()
    results = []
    scored_headlines = []

    for headline in headlines[:10]:
        try:
            result = sentiment_model(headline[:512])[0]
            results.append(result['label'])
            scored_headlines.append({
                "headline": headline,
                "sentiment": result['label'],
                "confidence": round(result['score'] * 100, 1)
            })
        except:
            continue

    positive = results.count('positive')
    negative = results.count('negative')
    total = len(results)
    score = (positive - negative) / total if total > 0 else 0

    if score > 0.2:
        overall = "POSITIVE"
    elif score < -0.2:
        overall = "NEGATIVE"
    else:
        overall = "NEUTRAL"

    return score, overall, scored_headlines

from dotenv import load_dotenv
import os
load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
NEWS_API_KEY = os.getenv("NEWS_API_KEY")

def get_llm_explanation(stock_data, investor_profile):
    from groq import Groq
      # replace with yours
    client = Groq(api_key=os.getenv("GROQ_API_KEY"))

    prompt = f"""You are a senior equity analyst advising a retail investor.
Be specific and actionable. Cite actual numbers.

Stock: {stock_data['company']} | Price: ₹{stock_data['price']}
52W High: ₹{stock_data['week_high']} | 52W Low: ₹{stock_data['week_low']}
RSI: {stock_data['rsi']:.1f} | MACD Histogram: {stock_data['macd_histogram']:.3f}
Price vs SMA20: {stock_data['price_vs_sma20']:.1f}% | Price vs SMA50: {stock_data['price_vs_sma50']:.1f}%
ML Signal: {stock_data['ml_signal']} ({stock_data['ml_confidence']}% confidence)
BUY: {stock_data['prob_buy']}% | HOLD: {stock_data['prob_hold']}% | SELL: {stock_data['prob_sell']}%
News Sentiment: {stock_data['sentiment_overall']} (score: {stock_data['sentiment_score']:.3f})
Investor: {investor_profile['risk']} risk | {investor_profile['horizon']} horizon | ₹{investor_profile['budget']}/month budget

Respond in exactly 4 sections:
1. SITUATION (1-2 sentences): Current technical picture
2. KEY INSIGHT (1-2 sentences): Most important thing to understand, especially any conflict between technicals and sentiment
3. RECOMMENDATION (2-3 sentences): Specific action with rupee price levels
4. RISK WARNING (1 sentence): What could make this wrong"""

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": "You are a precise equity analyst. Always cite specific numbers. Never give generic advice."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.3,
            max_tokens=500
        )
        return response.choices[0].message.content
    except Exception as e:
        return f"Analysis unavailable: {e}"
def plot_candlestick(df, symbol):
    """
    Candlestick chart with volume bars and moving averages
    Candlestick = shows open, high, low, close in one bar
    Green candle = price closed higher than it opened
    Red candle = price closed lower than it opened
    """
    fig = go.Figure()

    # Candlestick
    fig.add_trace(go.Candlestick(
        x=df.index,
        open=df['Open'],
        high=df['High'],
        low=df['Low'],
        close=df['Close'],
        name=symbol,
        increasing_line_color='#00D4AA',
        decreasing_line_color='#FF4B6E'
    ))

    # SMA lines
    fig.add_trace(go.Scatter(
        x=df.index, y=df['SMA_20'],
        name='SMA 20', line=dict(color='#FFB347', width=1.5)
    ))
    fig.add_trace(go.Scatter(
        x=df.index, y=df['SMA_50'],
        name='SMA 50', line=dict(color='#4FC3F7', width=1.5)
    ))

    # Bollinger Bands
    fig.add_trace(go.Scatter(
        x=df.index, y=df['BB_Upper'],
        name='BB Upper', line=dict(color='gray', width=1, dash='dash'),
        opacity=0.5
    ))
    fig.add_trace(go.Scatter(
        x=df.index, y=df['BB_Lower'],
        name='BB Lower', line=dict(color='gray', width=1, dash='dash'),
        fill='tonexty', fillcolor='rgba(128,128,128,0.05)',
        opacity=0.5
    ))

    fig.update_layout(
        title=f"{symbol} — Price Chart (1 Year)",
        xaxis_title="Date",
        yaxis_title="Price (₹)",
        template="plotly_dark",
        height=500,
        xaxis_rangeslider_visible=False,
        legend=dict(orientation="h", yanchor="bottom", y=1.02)
    )

    return fig


def plot_rsi(df):
    """RSI chart with overbought/oversold lines"""
    fig = go.Figure()

    fig.add_trace(go.Scatter(
        x=df.index, y=df['RSI'],
        name='RSI', line=dict(color='#A78BFA', width=2)
    ))

    # Overbought line at 70
    fig.add_hline(y=70, line_dash="dash", line_color="#FF4B6E",
                  annotation_text="Overbought (70)")
    # Oversold line at 30
    fig.add_hline(y=30, line_dash="dash", line_color="#00D4AA",
                  annotation_text="Oversold (30)")
    # Neutral line at 50
    fig.add_hline(y=50, line_dash="dot", line_color="gray", opacity=0.5)

    fig.update_layout(
        title="RSI (14-day)",
        yaxis_title="RSI Value",
        template="plotly_dark",
        height=250,
        yaxis=dict(range=[0, 100])
    )

    return fig


def plot_macd(df):
    """MACD chart with histogram"""
    fig = go.Figure()

    # Histogram — color based on positive/negative
    colors = ['#00D4AA' if v >= 0 else '#FF4B6E' for v in df['MACD_Histogram']]

    fig.add_trace(go.Bar(
        x=df.index, y=df['MACD_Histogram'],
        name='Histogram', marker_color=colors, opacity=0.7
    ))
    fig.add_trace(go.Scatter(
        x=df.index, y=df['MACD'],
        name='MACD', line=dict(color='#4FC3F7', width=1.5)
    ))
    fig.add_trace(go.Scatter(
        x=df.index, y=df['Signal_Line'],
        name='Signal', line=dict(color='#FFB347', width=1.5)
    ))

    fig.update_layout(
        title="MACD",
        template="plotly_dark",
        height=250
    )

    return fig
def main():
    # Header
    st.markdown('<p class="main-header">📈 TradeOS — AI Trading Co-Pilot</p>',
                unsafe_allow_html=True)
    st.caption("Real-time AI-powered stock analysis for Indian retail investors")
    st.divider()

    # Sidebar — Investor Profile
    with st.sidebar:
        st.header("👤 Your Investor Profile")

        risk = st.selectbox(
            "Risk Appetite",
            ["Conservative", "Moderate", "Aggressive"],
            index=1
        )
        goal = st.selectbox(
            "Investment Goal",
            ["Wealth Building", "Retirement", "Child's Education", "Short-term Gains"],
            index=0
        )
        horizon = st.selectbox(
            "Time Horizon",
            ["Less than 1 year", "1-3 years", "3-5 years", "5+ years"],
            index=2
        )
        budget = st.number_input(
            "Monthly Budget (₹)",
            min_value=500,
            max_value=100000,
            value=10000,
            step=500
        )

        st.divider()
        st.caption("⚠️ TradeOS is for educational purposes only. Not financial advice. Please consult a SEBI registered advisor before investing.")

    investor_profile = {
        "risk": risk,
        "goal": goal,
        "horizon": horizon,
        "budget": budget
    }

    # Stock Selector
    st.subheader("🔍 Select Stock to Analyze")

    stock_options = {
        "Reliance Industries": "RELIANCE",
        "TCS": "TCS",
        "HDFC Bank": "HDFCBANK",
        "Infosys": "INFY",
        "Wipro": "WIPRO",
        "ICICI Bank": "ICICIBANK",
        "Bajaj Finance": "BAJFINANCE",
        "Asian Paints": "ASIANPAINT"
    }

    selected_company = st.selectbox(
        "Choose a stock",
        list(stock_options.keys())
    )
    symbol = stock_options[selected_company]

    # Analyze button
    if st.button("🚀 Run AI Analysis", type="primary", use_container_width=True):

        with st.spinner("Fetching market data..."):
            df, info = fetch_and_process(symbol)

        with st.spinner("Running ML model..."):
            ml_signal, ml_confidence, prob_buy, prob_hold, prob_sell = run_ml_model(df)

        with st.spinner("Analyzing news sentiment..."):
            sentiment_score, sentiment_overall, headlines = get_sentiment(selected_company)

        # --- Metric Cards ---
        st.divider()
        col1, col2, col3, col4, col5 = st.columns(5)

        latest = df.iloc[-1]
        prev = df.iloc[-2]
        price_change = latest['Close'] - prev['Close']
        price_change_pct = (price_change / prev['Close']) * 100

        with col1:
            st.metric(
                "Current Price",
                f"₹{latest['Close']:.2f}",
                f"{price_change:+.2f} ({price_change_pct:+.1f}%)"
            )
        with col2:
            st.metric("RSI (14-day)", f"{latest['RSI']:.1f}",
                      "Oversold" if latest['RSI'] < 30 else "Overbought" if latest['RSI'] > 70 else "Neutral")
        with col3:
            signal_color = "🟢" if ml_signal == "BUY" else "🔴" if ml_signal == "SELL" else "🟡"
            st.metric("ML Signal", f"{signal_color} {ml_signal}", f"{ml_confidence}% confidence")
        with col4:
            sent_color = "🟢" if sentiment_overall == "POSITIVE" else "🔴" if sentiment_overall == "NEGATIVE" else "⚪"
            st.metric("News Sentiment", f"{sent_color} {sentiment_overall}", f"Score: {sentiment_score:.2f}")
        with col5:
            week_high = info.get('fiftyTwoWeekHigh', 0)
            pct_from_high = ((latest['Close'] - week_high) / week_high) * 100
            st.metric("52W High", f"₹{week_high:.2f}", f"{pct_from_high:.1f}% from high")

        # --- Charts ---
        st.divider()
        st.plotly_chart(plot_candlestick(df, symbol), use_container_width=True)

        col_rsi, col_macd = st.columns(2)
        with col_rsi:
            st.plotly_chart(plot_rsi(df), use_container_width=True)
        with col_macd:
            st.plotly_chart(plot_macd(df), use_container_width=True)

        # --- ML Probability Bar ---
        st.divider()
        st.subheader("🤖 ML Model Probability Breakdown")
        prob_col1, prob_col2, prob_col3 = st.columns(3)
        with prob_col1:
            st.metric("BUY Probability", f"{prob_buy}%")
            st.progress(prob_buy / 100)
        with prob_col2:
            st.metric("HOLD Probability", f"{prob_hold}%")
            st.progress(prob_hold / 100)
        with prob_col3:
            st.metric("SELL Probability", f"{prob_sell}%")
            st.progress(prob_sell / 100)

        # --- News Headlines ---
        st.divider()
        st.subheader("📰 Recent News & Sentiment")
        if headlines:
            for item in headlines[:8]:
                emoji = "🟢" if item['sentiment'] == 'positive' else "🔴" if item['sentiment'] == 'negative' else "⚪"
                st.write(f"{emoji} **[{item['sentiment'].upper()}]** {item['headline']}")
        else:
            st.write("No recent headlines found.")

        # --- AI Explanation ---
        st.divider()
        st.subheader("🧠 AI Analysis")

        stock_data = {
            "company": selected_company,
            "price": round(latest['Close'], 2),
            "week_high": info.get('fiftyTwoWeekHigh', 'N/A'),
            "week_low": info.get('fiftyTwoWeekLow', 'N/A'),
            "rsi": latest['RSI'],
            "macd": latest['MACD'],
            "signal_line": latest['Signal_Line'],
            "macd_histogram": latest['MACD_Histogram'],
            "price_vs_sma20": latest['Price_vs_SMA20'],
            "price_vs_sma50": latest['Price_vs_SMA50'],
            "ml_signal": ml_signal,
            "ml_confidence": ml_confidence,
            "prob_buy": prob_buy,
            "prob_hold": prob_hold,
            "prob_sell": prob_sell,
            "sentiment_overall": sentiment_overall,
            "sentiment_score": sentiment_score
        }

        with st.spinner("Generating AI explanation..."):
            explanation = get_llm_explanation(stock_data, investor_profile)

        st.markdown(f"""
        <div class="explanation-box">
        {explanation.replace(chr(10), '<br>')}
        </div>
        """, unsafe_allow_html=True)

        st.success("✅ Analysis complete. Remember: This is for educational purposes only.")


if __name__ == "__main__":
    main()