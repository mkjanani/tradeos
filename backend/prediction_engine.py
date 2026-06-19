import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.model_selection import train_test_split
import warnings
warnings.filterwarnings('ignore')

# We use a lighter approach than full TensorFlow LSTM
# Pure numpy LSTM implementation — faster, no GPU needed
# Combined with XGBoost for final prediction

def calculate_features(df):
    """Calculate all features needed for prediction"""

    # Price features
    df['Returns'] = df['Close'].pct_change()
    df['Returns_2d'] = df['Close'].pct_change(2)
    df['Returns_5d'] = df['Close'].pct_change(5)
    df['Returns_10d'] = df['Close'].pct_change(10)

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

    # Bollinger Bands
    df['BB_Middle'] = df['Close'].rolling(20).mean()
    bb_std = df['Close'].rolling(20).std()
    df['BB_Upper'] = df['BB_Middle'] + bb_std * 2
    df['BB_Lower'] = df['BB_Middle'] - bb_std * 2
    df['BB_Width'] = (df['BB_Upper'] - df['BB_Lower']) / df['BB_Middle']
    df['BB_Position'] = (df['Close'] - df['BB_Lower']) / (df['BB_Upper'] - df['BB_Lower'])

    # Moving averages
    df['SMA_5'] = df['Close'].rolling(5).mean()
    df['SMA_10'] = df['Close'].rolling(10).mean()
    df['SMA_20'] = df['Close'].rolling(20).mean()
    df['SMA_50'] = df['Close'].rolling(50).mean()
    df['Price_vs_SMA5'] = (df['Close'] - df['SMA_5']) / df['SMA_5'] * 100
    df['Price_vs_SMA20'] = (df['Close'] - df['SMA_20']) / df['SMA_20'] * 100
    df['Price_vs_SMA50'] = (df['Close'] - df['SMA_50']) / df['SMA_50'] * 100

    # Volatility
    df['Volatility_5d'] = df['Returns'].rolling(5).std()
    df['Volatility_20d'] = df['Returns'].rolling(20).std()

    # Volume features
    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(20).mean()
    df['Volume_Trend'] = df['Volume'].rolling(5).mean() / df['Volume'].rolling(20).mean()

    # Candlestick features
    df['Body_Size'] = abs(df['Close'] - df['Open']) / df['Open'] * 100
    df['Upper_Wick'] = (df['High'] - df[['Open', 'Close']].max(axis=1)) / df['Open'] * 100
    df['Lower_Wick'] = (df[['Open', 'Close']].min(axis=1) - df['Low']) / df['Open'] * 100
    df['Is_Bullish'] = (df['Close'] > df['Open']).astype(int)

    # Momentum
    df['ROC_5'] = df['Close'].pct_change(5) * 100
    df['ROC_10'] = df['Close'].pct_change(10) * 100

    # ATR
    tr = np.maximum(
        df['High'] - df['Low'],
        np.maximum(
            abs(df['High'] - df['Close'].shift(1)),
            abs(df['Low'] - df['Close'].shift(1))
        )
    )
    df['ATR'] = tr.rolling(14).mean()
    df['ATR_Ratio'] = df['ATR'] / df['Close'] * 100

    return df


def create_sequence_features(df, lookback=10):
    """
    Create features from the last N days as a sequence
    This captures the temporal pattern — like LSTM but simpler
    """
    base_features = [
        'Returns', 'RSI', 'MACD_Histogram', 'BB_Position',
        'Volume_Ratio', 'Price_vs_SMA20', 'Volatility_5d',
        'Body_Size', 'Is_Bullish', 'ROC_5'
    ]

    sequence_data = []
    valid_indices = []

    for i in range(lookback, len(df)):
        window = df[base_features].iloc[i-lookback:i].values
        if not np.any(np.isnan(window)):
            sequence_data.append(window.flatten())
            valid_indices.append(i)

    return np.array(sequence_data), valid_indices


def create_labels(df, threshold=0.005):
    """
    Next day direction labels
    UP = next day close > today close by threshold%
    DOWN = next day close < today close by threshold%
    NEUTRAL = within threshold
    """
    next_day_return = df['Close'].shift(-1) / df['Close'] - 1

    labels = np.where(
        next_day_return > threshold, 2,      # UP
        np.where(next_day_return < -threshold, 0, 1)  # DOWN or NEUTRAL
    )

    return labels, next_day_return


def train_prediction_model(df):
    """
    Train the next-day prediction model
    Uses sequence features + gradient boosting
    """
    df = calculate_features(df.copy())

    # Create labels
    labels, next_returns = create_labels(df)

    # Create sequence features
    X_seq, valid_indices = create_sequence_features(df, lookback=10)

    if len(X_seq) < 50:
        return None, None, None

    # Align labels with valid sequence indices
    y = labels[valid_indices]

    # Remove last row (no future data)
    X_seq = X_seq[:-1]
    y = y[:-1]

    # Also add current-day aggregate features
    aggregate_features = [
        'RSI', 'MACD', 'MACD_Histogram', 'BB_Position', 'BB_Width',
        'Volume_Ratio', 'Volume_Trend', 'Volatility_5d', 'Volatility_20d',
        'Price_vs_SMA5', 'Price_vs_SMA20', 'Price_vs_SMA50',
        'ATR_Ratio', 'Body_Size', 'Upper_Wick', 'Lower_Wick',
        'Is_Bullish', 'ROC_5', 'ROC_10'
    ]

    X_agg = df[aggregate_features].iloc[valid_indices[:-1]].values

    # Combine sequence + aggregate features
    X_combined = np.hstack([X_seq, X_agg])

    # Remove NaN rows
    valid_mask = ~np.any(np.isnan(X_combined), axis=1)
    X_combined = X_combined[valid_mask]
    y = y[valid_mask]

    if len(X_combined) < 50:
        return None, None, None

    # Train/test split — no shuffle for time series
    split = int(len(X_combined) * 0.8)
    X_train = X_combined[:split]
    X_test = X_combined[split:]
    y_train = y[:split]
    y_test = y[split:]

    # Scale features
    scaler = MinMaxScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # Gradient Boosting — better than Random Forest for next-day prediction
    model = GradientBoostingClassifier(
        n_estimators=300,
        max_depth=5,
        learning_rate=0.05,
        subsample=0.8,
        min_samples_split=10,
        random_state=42
    )

    model.fit(X_train_scaled, y_train)

    # Evaluate
    test_accuracy = model.score(X_test_scaled, y_test)
    print(f"Prediction model accuracy: {test_accuracy:.2%}")

    return model, scaler, aggregate_features


def predict_next_day(df, model, scaler, aggregate_features):
    """
    Predict tomorrow's direction for a stock
    Returns direction, confidence, and price target
    """
    df = calculate_features(df.copy())

    # Get sequence features for last 10 days
    base_features = [
        'Returns', 'RSI', 'MACD_Histogram', 'BB_Position',
        'Volume_Ratio', 'Price_vs_SMA20', 'Volatility_5d',
        'Body_Size', 'Is_Bullish', 'ROC_5'
    ]

    window = df[base_features].tail(10).values
    if np.any(np.isnan(window)):
        return None

    seq_features = window.flatten().reshape(1, -1)

    # Get aggregate features for today
    agg_features = df[aggregate_features].iloc[-1].values.reshape(1, -1)

    # Combine
    X = np.hstack([seq_features, agg_features])

    if np.any(np.isnan(X)):
        return None

    X_scaled = scaler.transform(X)

    # Predict
    prediction = model.predict(X_scaled)[0]
    probabilities = model.predict_proba(X_scaled)[0]
    classes = list(model.classes_)

    direction_map = {0: 'DOWN', 1: 'NEUTRAL', 2: 'UP'}
    direction = direction_map[prediction]
    confidence = round(max(probabilities) * 100, 1)

    prob_up = round(probabilities[classes.index(2)] * 100, 1) if 2 in classes else 0
    prob_neutral = round(probabilities[classes.index(1)] * 100, 1) if 1 in classes else 0
    prob_down = round(probabilities[classes.index(0)] * 100, 1) if 0 in classes else 0

    # Price target based on ATR
    current_price = float(df['Close'].iloc[-1])
    atr = float(df['ATR'].iloc[-1])
    volatility = float(df['Volatility_5d'].iloc[-1])

    if direction == 'UP':
        expected_move = round(atr * 0.5, 2)
        price_target = round(current_price + expected_move, 2)
        target_pct = round(expected_move / current_price * 100, 2)
    elif direction == 'DOWN':
        expected_move = round(atr * 0.5, 2)
        price_target = round(current_price - expected_move, 2)
        target_pct = round(-expected_move / current_price * 100, 2)
    else:
        price_target = current_price
        target_pct = 0

    return {
        "direction": direction,
        "confidence": confidence,
        "prob_up": prob_up,
        "prob_neutral": prob_neutral,
        "prob_down": prob_down,
        "current_price": current_price,
        "price_target": price_target,
        "target_pct": target_pct,
        "model_accuracy": None
    }