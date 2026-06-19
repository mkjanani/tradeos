import yfinance as yf
import pandas as pd

# Step 1: Define the stock you want
# For Indian stocks on NSE, Yahoo Finance uses the format: SYMBOL.NS
# For BSE it's SYMBOL.BO
# Examples: RELIANCE.NS, TCS.NS, HDFCBANK.NS, INFY.NS

stock_symbol = "RELIANCE.NS"

# Step 2: Create a Ticker object
# This is your connection to that stock's data
ticker = yf.Ticker(stock_symbol)

# Step 3: Fetch current info
info = ticker.info

# Step 4: Print what we got
print("Company Name:", info.get("longName"))
print("Current Price:", info.get("currentPrice"))
print("52 Week High:", info.get("fiftyTwoWeekHigh"))
print("52 Week Low:", info.get("fiftyTwoWeekLow"))
print("P/E Ratio:", info.get("trailingPE"))
print("Market Cap:", info.get("marketCap"))

# Step 5: Fetch historical price data
# period = how far back you want
# interval = candle size (1d = daily, 1h = hourly, 15m = 15 minutes)

historical_data = ticker.history(period="3mo", interval="1d")

# Step 6: Print the last 5 days
print("\n--- Last 5 Days Price Data ---")
print(historical_data.tail())
print(historical_data.columns)
print(len(historical_data))

historical_data = ticker.history(period="1y", interval="1d")
print(len(historical_data))

historical_data = ticker.history(period="5d", interval="1h")
print(len(historical_data))