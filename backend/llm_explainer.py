from groq import Groq
import json
from dotenv import load_dotenv
import os
load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
NEWS_API_KEY = os.getenv("NEWS_API_KEY")

# Initialize Groq client
# Replace with your actual API key
client = Groq(api_key=os.getenv("GROQ_API_KEY"))


def build_stock_prompt(stock_data, investor_profile):
    """
    Build a detailed prompt for the LLM
    The more specific and structured the prompt,
    the more useful and accurate the response

    stock_data: dictionary with all indicator values
    investor_profile: dictionary with user's risk/goal settings
    """

    prompt = f"""You are a senior equity analyst at a top Indian brokerage firm.
You are advising a retail investor on the following stock.
Be specific, direct, and actionable. No generic advice.

=== STOCK DATA ===
Company: {stock_data['company']}
Current Price: ₹{stock_data['price']}
52-Week High: ₹{stock_data['week_high']}
52-Week Low: ₹{stock_data['week_low']}

=== TECHNICAL INDICATORS ===
RSI (14-day): {stock_data['rsi']:.1f}
- Above 70 = overbought, Below 30 = oversold

MACD: {stock_data['macd']:.3f}
Signal Line: {stock_data['signal_line']:.3f}
MACD Histogram: {stock_data['macd_histogram']:.3f}
- Positive histogram = bullish momentum building
- Negative histogram = bearish momentum building

Price vs 20-day SMA: {stock_data['price_vs_sma20']:.1f}%
Price vs 50-day SMA: {stock_data['price_vs_sma50']:.1f}%
- Negative % means price is below the average (bearish)

=== ML MODEL OUTPUT ===
Signal: {stock_data['ml_signal']}
Confidence: {stock_data['ml_confidence']}%
Probability breakdown:
- BUY: {stock_data['prob_buy']}%
- HOLD: {stock_data['prob_hold']}%
- SELL: {stock_data['prob_sell']}%

=== NEWS SENTIMENT (Last 7 days) ===
Overall Sentiment: {stock_data['sentiment_overall']}
Sentiment Score: {stock_data['sentiment_score']:.3f} (range: -1 to +1)

=== INVESTOR PROFILE ===
Risk Appetite: {investor_profile['risk']}
Investment Goal: {investor_profile['goal']}
Time Horizon: {investor_profile['horizon']}
Monthly Budget: ₹{investor_profile['budget']}

=== YOUR TASK ===
Provide a structured analysis with exactly these 4 sections:

1. SITUATION (1-2 sentences): What is this stock doing right now technically?

2. KEY INSIGHT (1-2 sentences): What is the most important thing this investor must understand — especially any conflict or confirmation between technical signals and news sentiment?

3. RECOMMENDATION (2-3 sentences): Specific action — Buy/Hold/Sell, at what price level, with what condition. Give actual rupee numbers.

4. RISK WARNING (1 sentence): What is the one thing that could make this recommendation wrong?

Write for someone who understands basic investing but not technical analysis.
Do not use jargon without explaining it.
Do not give generic disclaimers — be specific to this stock's current situation."""

    return prompt
def get_llm_explanation(stock_data, investor_profile):
    """
    Send stock data to LLM and get plain English explanation
    """
    prompt = build_stock_prompt(stock_data, investor_profile)

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",  # Llama 3 70B — best free model available
            messages=[
                {
                    "role": "system",
                    "content": "You are a precise, data-driven equity analyst. Always base your analysis strictly on the data provided. Never give generic advice. Always cite specific numbers from the data in your response."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.3,   # lower = more consistent, factual responses
            max_tokens=600     # enough for 4 structured sections
        )

        explanation = response.choices[0].message.content
        return explanation

    except Exception as e:
        return f"LLM explanation failed: {e}"
def generate_full_analysis(symbol, company_name, investor_profile):
    """
    Master function — runs the full TradeOS pipeline for one stock
    and generates a complete AI-powered analysis
    """
    import yfinance as yf
    import pandas as pd
    import numpy as np
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.model_selection import train_test_split
    import warnings
    warnings.filterwarnings('ignore')

    print(f"\n{'='*60}")
    print(f"TRADEOS FULL ANALYSIS: {company_name}")
    print('='*60)

    # --- Step 1: Fetch Data ---
    print("Step 1: Fetching market data...")
    ticker = yf.Ticker(f"{symbol}.NS")
    df = ticker.history(period="2y", interval="1d")
    info = ticker.info
    df = df[['Open', 'High', 'Low', 'Close', 'Volume']]

    # --- Step 2: Calculate Indicators ---
    print("Step 2: Calculating indicators...")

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

    # Volume and Bollinger Bands
    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(window=20).mean()
    df['BB_Middle'] = df['Close'].rolling(window=20).mean()
    df['BB_Std'] = df['Close'].rolling(window=20).std()
    df['BB_Upper'] = df['BB_Middle'] + (df['BB_Std'] * 2)
    df['BB_Lower'] = df['BB_Middle'] - (df['BB_Std'] * 2)
    df['BB_Position'] = (df['Close'] - df['BB_Lower']) / (df['BB_Upper'] - df['BB_Lower'])

    latest = df.iloc[-1]

    # --- Step 3: ML Signal ---
    print("Step 3: Running ML classifier...")

    feature_columns = [
        'RSI', 'MACD', 'MACD_Histogram', 'Signal_Line',
        'Price_vs_SMA20', 'Price_vs_SMA50',
        'Volume_Ratio', 'BB_Position'
    ]

    # Create labels
    future_price = df['Close'].shift(-10)
    future_return = (future_price - df['Close']) / df['Close']
    conditions = [future_return >= 0.03, future_return <= -0.03]
    choices = [2, 0]
    df['Label'] = np.select(conditions, choices, default=1)

    df_clean = df.dropna(subset=feature_columns + ['Label']).iloc[:-10]
    X = df_clean[feature_columns]
    y = df_clean['Label']

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, shuffle=False
    )

    model = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)
    model.fit(X_train, y_train)

    latest_features = df[feature_columns].iloc[-1].values.reshape(1, -1)
    prediction = model.predict(latest_features)[0]
    probabilities = model.predict_proba(latest_features)[0]

    signal_map = {0: 'SELL', 1: 'HOLD', 2: 'BUY'}
    ml_signal = signal_map[prediction]
    ml_confidence = round(max(probabilities) * 100, 1)

    # Get probability for each class
    # model.classes_ tells us which index maps to which label
    classes = list(model.classes_)
    prob_sell = round(probabilities[classes.index(0)] * 100, 1) if 0 in classes else 0
    prob_hold = round(probabilities[classes.index(1)] * 100, 1) if 1 in classes else 0
    prob_buy = round(probabilities[classes.index(2)] * 100, 1) if 2 in classes else 0

    # --- Step 4: News Sentiment ---
    print("Step 4: Analyzing news sentiment...")

    from sentiment import get_news_newsapi, analyze_sentiment, calculate_sentiment_score, load_sentiment_model

    sentiment_model = load_sentiment_model()
    headlines = get_news_newsapi(company_name, days_back=7)
    sentiment_df = analyze_sentiment(headlines, sentiment_model)
    sentiment_score, sentiment_overall, _ = calculate_sentiment_score(sentiment_df)

    # --- Step 5: Build stock data package ---
    stock_data = {
        "company": company_name,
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

    # --- Step 6: LLM Explanation ---
    print("Step 5: Generating AI explanation...")
    explanation = get_llm_explanation(stock_data, investor_profile)

    # --- Final Output ---
    print(f"\n{'='*60}")
    print(f"TRADEOS ANALYSIS REPORT: {company_name}")
    print('='*60)
    print(f"Price: ₹{stock_data['price']} | RSI: {stock_data['rsi']:.1f} | Signal: {ml_signal} ({ml_confidence}%)")
    print(f"Sentiment: {sentiment_overall} ({sentiment_score:.3f})")
    print(f"\n--- AI EXPLANATION ---")
    print(explanation)
    print('='*60)

    return stock_data, explanation
# --- MAIN ---
import time

# Define investor profile
# In the final app this comes from the onboarding screen
investor_profile = {
    "risk": "Moderate",
    "goal": "Long-term wealth building",
    "horizon": "3-5 years",
    "budget": "10000"
}

stocks = [
    ("RELIANCE", "Reliance Industries"),
    ("HDFCBANK", "HDFC Bank"),
]

results = {}

for symbol, company in stocks:
    stock_data, explanation = generate_full_analysis(
        symbol, company, investor_profile
    )
    results[symbol] = stock_data
    time.sleep(5)  # rate limiting between stocks

print("\n✅ TradeOS analysis complete.")