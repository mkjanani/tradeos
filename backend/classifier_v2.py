import yfinance as yf
import pandas as pd
import numpy as np
from xgboost import XGBClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout
from tensorflow.keras.callbacks import EarlyStopping
import joblib
import os
import warnings
warnings.filterwarnings('ignore')

# ── CONSTANTS ──────────────────────────────────────────────
MODELS_DIR = os.path.join(os.path.dirname(__file__), 'models')
os.makedirs(MODELS_DIR, exist_ok=True)

FEATURE_COLUMNS = [
    'RSI', 'MACD', 'MACD_Histogram', 'Signal_Line',
    'Price_vs_SMA20', 'Price_vs_SMA50',
    'Volume_Ratio', 'BB_Position',
    'ADX', 'ATR_Pct', 'OBV_Change',
    'Candle_Body', 'Upper_Wick', 'Lower_Wick',
    'ROC_5', 'ROC_10'
]

# ── DATA FETCHING ───────────────────────────────────────────
def fetch_stock_data(symbol, period="3y"):
    ticker = yf.Ticker(symbol)
    df = ticker.history(period=period, interval="1d")
    df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
    df.dropna(inplace=True)
    return df

# ── INDICATORS ──────────────────────────────────────────────
def add_indicators(df):
    # SMAs
    df['SMA_20'] = df['Close'].rolling(20).mean()
    df['SMA_50'] = df['Close'].rolling(50).mean()
    df['Price_vs_SMA20'] = (df['Close'] - df['SMA_20']) / df['SMA_20'] * 100
    df['Price_vs_SMA50'] = (df['Close'] - df['SMA_50']) / df['SMA_50'] * 100

    # RSI
    delta = df['Close'].diff()
    gain = delta.where(delta > 0, 0)
    loss = -delta.where(delta < 0, 0)
    avg_gain = gain.rolling(14).mean()
    avg_loss = loss.rolling(14).mean()
    rs = avg_gain / avg_loss
    df['RSI'] = 100 - (100 / (1 + rs))

    # MACD
    ema12 = df['Close'].ewm(span=12, adjust=False).mean()
    ema26 = df['Close'].ewm(span=26, adjust=False).mean()
    df['MACD'] = ema12 - ema26
    df['Signal_Line'] = df['MACD'].ewm(span=9, adjust=False).mean()
    df['MACD_Histogram'] = df['MACD'] - df['Signal_Line']

    # Volume Ratio
    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(20).mean()

    # Bollinger Bands
    df['BB_Middle'] = df['Close'].rolling(20).mean()
    df['BB_Std'] = df['Close'].rolling(20).std()
    df['BB_Upper'] = df['BB_Middle'] + df['BB_Std'] * 2
    df['BB_Lower'] = df['BB_Middle'] - df['BB_Std'] * 2
    df['BB_Position'] = (df['Close'] - df['BB_Lower']) / (df['BB_Upper'] - df['BB_Lower'])

    # ADX — measures trend strength (0-100, above 25 = strong trend)
    high_low = df['High'] - df['Low']
    high_close = abs(df['High'] - df['Close'].shift(1))
    low_close = abs(df['Low'] - df['Close'].shift(1))
    tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
    atr = tr.rolling(14).mean()
    plus_dm = df['High'].diff()
    minus_dm = -df['Low'].diff()
    plus_dm = plus_dm.where((plus_dm > minus_dm) & (plus_dm > 0), 0)
    minus_dm = minus_dm.where((minus_dm > plus_dm) & (minus_dm > 0), 0)
    plus_di = 100 * (plus_dm.rolling(14).mean() / atr)
    minus_di = 100 * (minus_dm.rolling(14).mean() / atr)
    dx = 100 * abs(plus_di - minus_di) / (plus_di + minus_di)
    df['ADX'] = dx.rolling(14).mean()

    # ATR as % of price — measures volatility relative to price level
    df['ATR_Pct'] = atr / df['Close'] * 100

    # OBV Change — On Balance Volume direction
    obv = (np.sign(df['Close'].diff()) * df['Volume']).fillna(0).cumsum()
    df['OBV_Change'] = obv.pct_change(5) * 100

    # Candlestick features
    candle_range = df['High'] - df['Low']
    df['Candle_Body'] = abs(df['Close'] - df['Open']) / candle_range.replace(0, np.nan)
    df['Upper_Wick'] = (df['High'] - df[['Close', 'Open']].max(axis=1)) / candle_range.replace(0, np.nan)
    df['Lower_Wick'] = (df[['Close', 'Open']].min(axis=1) - df['Low']) / candle_range.replace(0, np.nan)

    # Rate of Change
    df['ROC_5'] = df['Close'].pct_change(5) * 100
    df['ROC_10'] = df['Close'].pct_change(10) * 100

    return df

# ── LABELS ──────────────────────────────────────────────────
def create_labels(df, forward_days=10, threshold=0.03):
    future_price = df['Close'].shift(-forward_days)
    future_return = (future_price - df['Close']) / df['Close']
    conditions = [
        future_return >= threshold,
        future_return <= -threshold,
    ]
    choices = [2, 0]
    df['Label'] = np.select(conditions, choices, default=1)
    return df

# ── XGBOOST MODEL ───────────────────────────────────────────
def train_xgboost(df, symbol):
    df = df.dropna(subset=FEATURE_COLUMNS + ['Label']).iloc[:-10]
    X = df[FEATURE_COLUMNS]
    y = df['Label']

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, shuffle=False
    )

    
    model = XGBClassifier(
    n_estimators=300,
    max_depth=6,
    learning_rate=0.05,
    subsample=0.8,
    colsample_bytree=0.8,
    eval_metric='mlogloss',
    random_state=42,
    verbosity=0
)
    model.fit(
        X_train, y_train,
        eval_set=[(X_test, y_test)],
        verbose=False
    )

    y_pred = model.predict(X_test)
    print("\n--- XGBoost Performance ---")
    print(classification_report(y_test, y_pred,
          target_names=['SELL', 'HOLD', 'BUY']))

    # Save model
    model_path = os.path.join(MODELS_DIR, f"{symbol.replace('.', '_')}_xgb.joblib")
    joblib.dump(model, model_path)
    print(f"Model saved: {model_path}")

    return model

# ── LSTM MODEL ──────────────────────────────────────────────
def train_lstm(df, symbol, sequence_length=30):
    df = df.dropna(subset=FEATURE_COLUMNS + ['Label']).iloc[:-10]

    scaler = MinMaxScaler()
    X_scaled = scaler.fit_transform(df[FEATURE_COLUMNS])
    y = df['Label'].values

    # Build sequences — LSTM looks at last 30 days to predict today
    X_seq, y_seq = [], []
    for i in range(sequence_length, len(X_scaled)):
        X_seq.append(X_scaled[i-sequence_length:i])
        y_seq.append(y[i])

    X_seq = np.array(X_seq)
    y_seq = np.array(y_seq)

    split = int(len(X_seq) * 0.8)
    X_train, X_test = X_seq[:split], X_seq[split:]
    y_train, y_test = y_seq[:split], y_seq[split:]

    model = Sequential([
        LSTM(64, return_sequences=True,
             input_shape=(sequence_length, len(FEATURE_COLUMNS))),
        Dropout(0.2),
        LSTM(32, return_sequences=False),
        Dropout(0.2),
        Dense(16, activation='relu'),
        Dense(3, activation='softmax')
    ])

    model.compile(
        optimizer='adam',
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy']
    )

    early_stop = EarlyStopping(
        monitor='val_loss', patience=5, restore_best_weights=True
    )

    print("\nTraining LSTM...")
    model.fit(
        X_train, y_train,
        epochs=50,
        batch_size=32,
        validation_data=(X_test, y_test),
        callbacks=[early_stop],
        verbose=0
    )

    loss, acc = model.evaluate(X_test, y_test, verbose=0)
    print(f"LSTM Accuracy: {acc*100:.1f}%")

    # Save model and scaler
    model_path = os.path.join(MODELS_DIR, f"{symbol.replace('.', '_')}_lstm.keras")
    scaler_path = os.path.join(MODELS_DIR, f"{symbol.replace('.', '_')}_scaler.joblib")
    model.save(model_path)
    joblib.dump(scaler, scaler_path)
    print(f"LSTM saved: {model_path}")

    return model, scaler

# ── ENSEMBLE PREDICTION ─────────────────────────────────────
def predict_ensemble(xgb_model, lstm_model, scaler, df, sequence_length=30):
    df_clean = df.dropna(subset=FEATURE_COLUMNS)
    latest_features = df_clean[FEATURE_COLUMNS].iloc[-1].values.reshape(1, -1)

    # XGBoost prediction
    xgb_proba = xgb_model.predict_proba(latest_features)[0]

    # LSTM prediction
    X_scaled = scaler.transform(df_clean[FEATURE_COLUMNS].values)
    if len(X_scaled) >= sequence_length:
        X_seq = X_scaled[-sequence_length:].reshape(1, sequence_length, len(FEATURE_COLUMNS))
        lstm_proba = lstm_model.predict(X_seq, verbose=0)[0]
    else:
        lstm_proba = xgb_proba  # fallback

    # Ensemble — weighted average (XGBoost 60%, LSTM 40%)
    final_proba = 0.6 * xgb_proba + 0.4 * lstm_proba

    signal_map = {0: 'SELL', 1: 'HOLD', 2: 'BUY'}
    prediction = np.argmax(final_proba)
    signal = signal_map[prediction]
    confidence = round(float(max(final_proba)) * 100, 1)

    return signal, confidence, final_proba

# ── MAIN ────────────────────────────────────────────────────
if __name__ == "__main__":
    import time

    stocks = ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS"]

    for symbol in stocks:
        print(f"\n{'='*50}")
        print(f"Training ensemble model for {symbol}")
        print('='*50)

        df = fetch_stock_data(symbol, period="3y")
        df = add_indicators(df)
        df = create_labels(df)

        xgb_model = train_xgboost(df, symbol)
        lstm_model, scaler = train_lstm(df, symbol)

        signal, confidence, probabilities = predict_ensemble(
            xgb_model, lstm_model, scaler, df
        )

        print(f"\n--- ENSEMBLE SIGNAL FOR {symbol} ---")
        print(f"Signal: {signal}")
        print(f"Confidence: {confidence}%")
        print(f"Probabilities → SELL: {probabilities[0]*100:.1f}% | HOLD: {probabilities[1]*100:.1f}% | BUY: {probabilities[2]*100:.1f}%")

        time.sleep(3)