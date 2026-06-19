import yfinance as yf
import pandas as pd

# Fetch 1 year of daily data for HDFC
ticker = yf.Ticker("HDFCBANK.NS")
df = ticker.history(period="1y", interval="1d")

# We only need the Close price for these indicators
# Let's simplify the dataframe
df = df[['Open', 'High', 'Low', 'Close', 'Volume']]

print("Shape of data:", df.shape)
print(df.tail(3))

# --- SMA (Simple Moving Average) ---
# pandas has a built-in rolling() function
# rolling(20) creates a sliding window of 20 days
# .mean() takes the average of that window

df['SMA_20'] = df['Close'].rolling(window=20).mean()
df['SMA_50'] = df['Close'].rolling(window=50).mean()

print("\n--- SMA Values (last 5 rows) ---")
print(df[['Close', 'SMA_20', 'SMA_50']].tail())

# --- RSI (Relative Strength Index) ---
# Step 1: Calculate daily price change
delta = df['Close'].diff()

# Step 2: Separate gains and losses
gain = delta.where(delta > 0, 0)   # keep positive changes, replace negatives with 0
loss = -delta.where(delta < 0, 0)  # keep negative changes (make positive), replace positives with 0

# Step 3: Calculate 14-day average gain and loss
avg_gain = gain.rolling(window=14).mean()
avg_loss = loss.rolling(window=14).mean()

# Step 4: Calculate RS and RSI
rs = avg_gain / avg_loss
df['RSI'] = 100 - (100 / (1 + rs))

print("\n--- RSI Values (last 5 rows) ---")
print(df[['Close', 'RSI']].tail())

# --- MACD ---
# EMA = Exponential Moving Average
# pandas ewm() function calculates EMA
# span = the period, adjust=False is standard for finance calculations

ema_12 = df['Close'].ewm(span=12, adjust=False).mean()
ema_26 = df['Close'].ewm(span=26, adjust=False).mean()

df['MACD'] = ema_12 - ema_26
df['Signal_Line'] = df['MACD'].ewm(span=9, adjust=False).mean()
df['MACD_Histogram'] = df['MACD'] - df['Signal_Line']

print("\n--- MACD Values (last 5 rows) ---")
print(df[['Close', 'MACD', 'Signal_Line', 'MACD_Histogram']].tail())

# --- Signal Generator ---
# This is the logic engine of TradeOS
# We look at the latest row (today's data)

latest = df.iloc[-1]  # gets the last row = today

print("\n--- TODAY'S ANALYSIS FOR HDFC ---")
print(f"Current Price: ₹{latest['Close']:.2f}")
print(f"RSI: {latest['RSI']:.2f}")
print(f"MACD: {latest['MACD']:.4f}")
print(f"Signal Line: {latest['Signal_Line']:.4f}")
print(f"SMA 20: {latest['SMA_20']:.2f}")
print(f"SMA 50: {latest['SMA_50']:.2f}")

# Signal logic
print("\n--- SIGNALS ---")

# RSI Signal
if latest['RSI'] > 70:
    print("RSI Signal: OVERBOUGHT — caution, possible pullback")
elif latest['RSI'] < 30:
    print("RSI Signal: OVERSOLD — possible bounce incoming")
else:
    print(f"RSI Signal: NEUTRAL ({latest['RSI']:.1f})")

# SMA Trend Signal
if latest['Close'] > latest['SMA_20'] > latest['SMA_50']:
    print("Trend Signal: BULLISH — price above both moving averages")
elif latest['Close'] < latest['SMA_20'] < latest['SMA_50']:
    print("Trend Signal: BEARISH — price below both moving averages")
else:
    print("Trend Signal: MIXED — no clear trend")

# MACD Signal
if latest['MACD'] > latest['Signal_Line']:
    print("MACD Signal: BULLISH MOMENTUM")
else:
    print("MACD Signal: BEARISH MOMENTUM")