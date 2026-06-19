import yfinance as yf
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
import warnings
warnings.filterwarnings('ignore')

def fetch_stock_data(symbol, period="2y"):
    ticker = yf.Ticker(symbol)
    df = ticker.history(period=period, interval="1d")
    df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
    return df

def add_indicators(df):
    # SMA
    df['SMA_20'] = df['Close'].rolling(window=20).mean()
    df['SMA_50'] = df['Close'].rolling(window=50).mean()

    # Price distance from SMAs (in percentage)
    # This tells the model HOW FAR price is from average, not just above/below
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

    # Volume indicator
    # Is today's volume higher than the 20-day average volume?
    # High volume moves are more significant than low volume moves
    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(window=20).mean()

    # Bollinger Bands
    # These measure volatility — how wide the price range is
    df['BB_Middle'] = df['Close'].rolling(window=20).mean()
    df['BB_Std'] = df['Close'].rolling(window=20).std()
    df['BB_Upper'] = df['BB_Middle'] + (df['BB_Std'] * 2)
    df['BB_Lower'] = df['BB_Middle'] - (df['BB_Std'] * 2)
    # Where is price within the bands? 0 = at lower band, 1 = at upper band
    df['BB_Position'] = (df['Close'] - df['BB_Lower']) / (df['BB_Upper'] - df['BB_Lower'])

    return df
def create_labels(df, forward_days=10, threshold=0.03):
    # Calculate future return
    # shift(-forward_days) moves the future price back to align with current row
    future_price = df['Close'].shift(-forward_days)
    future_return = (future_price - df['Close']) / df['Close']

    # Label each row
    # 2 = BUY, 1 = HOLD, 0 = SELL
    conditions = [
        future_return >= threshold,      # price goes up 3%+ → BUY
        future_return <= -threshold,     # price drops 3%+ → SELL
    ]
    choices = [2, 0]

    df['Label'] = np.select(conditions, choices, default=1)  # default = HOLD
    return df
def train_model(df):
    # These are the features the model will learn from
    feature_columns = [
        'RSI', 'MACD', 'MACD_Histogram', 'Signal_Line',
        'Price_vs_SMA20', 'Price_vs_SMA50',
        'Volume_Ratio', 'BB_Position'
    ]

    # Drop rows with NaN values
    # NaN values appear in early rows where indicators need warmup data
    df = df.dropna(subset=feature_columns + ['Label'])

    # Also drop the last 10 rows
    # Why? Because we labeled using future price 10 days ahead
    # The last 10 rows don't have a future yet — they'd have wrong labels
    df = df.iloc[:-10]

    X = df[feature_columns]  # features (input)
    y = df['Label']          # labels (correct answer)

    print(f"Total training examples: {len(df)}")
    print(f"Label distribution:\n{y.value_counts()}")

    # Split data: 80% for training, 20% for testing
    # test_size=0.2 means 20% held back for evaluation
    # shuffle=False is critical — we never shuffle time series data
    # Why? Because shuffling would let the model see future data while training on past data
    # That's called data leakage — it makes accuracy look great but model fails in real life
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, shuffle=False
    )

    # Random Forest Classifier
    # Think of it as 100 decision trees voting together
    # Each tree looks at the data slightly differently
    # The majority vote wins — this makes it robust and hard to overfit
    model = RandomForestClassifier(
        n_estimators=100,    # 100 decision trees
        max_depth=10,        # each tree can go 10 levels deep
        random_state=42      # fixed seed for reproducibility
    )
   

    model.fit(X_train, y_train)

    # Evaluate on test data
    y_pred = model.predict(X_test)
    print("\n--- Model Performance ---")
    print(classification_report(y_test, y_pred,
          target_names=['SELL', 'HOLD', 'BUY']))

    return model, feature_columns
def predict_today(model, df, feature_columns):
    # Get the latest row of indicators
    latest = df[feature_columns].iloc[-1].values.reshape(1, -1)

    # Get prediction and probability
    prediction = model.predict(latest)[0]
    probability = model.predict_proba(latest)[0]

    signal_map = {0: 'SELL', 1: 'HOLD', 2: 'BUY'}
    signal = signal_map[prediction]
    confidence = round(max(probability) * 100, 1)

    return signal, confidence, probability
# --- MAIN ---
import time

stocks = ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS"]

for symbol in stocks:
    print(f"\n{'='*50}")
    print(f"Training model for {symbol}")
    print('='*50)

    # Fetch and prepare data
    df = fetch_stock_data(symbol, period="2y")
    df = add_indicators(df)
    df = create_labels(df)

    # Train model
    model, feature_columns = train_model(df)

    # Predict today
    signal, confidence, probabilities = predict_today(model, df, feature_columns)

    print(f"\n--- TODAY'S SIGNAL FOR {symbol} ---")
    print(f"Signal: {signal}")
    print(f"Confidence: {confidence}%")
    print(f"Probabilities → SELL: {probabilities[0]*100:.1f}% | HOLD: {probabilities[1]*100:.1f}% | BUY: {probabilities[2]*100:.1f}%")

    time.sleep(3)  # avoid rate limiting