from pnsea import NSE

nse = NSE()

# Test 1: Option chain — WORKING
print("=== NIFTY OPTION CHAIN ===")
try:
    chain, expiries, spot = nse.options.option_chain("NIFTY")
    print("Spot Price:", spot)
    print("Expiry Dates:", expiries[:3])
    print("Total records:", len(chain))
    
    # Print first record properly
    first = chain.iloc[0] if hasattr(chain, 'iloc') else chain[0]
    print("Columns:", chain.columns.tolist() if hasattr(chain, 'columns') else "not a dataframe")
    print(chain.head(2))
except Exception as e:
    print(f"Error: {e}")

# Test 2: Equity price — try different method
print("\n=== RELIANCE LIVE PRICE ===")
try:
    import yfinance as yf
    ticker = yf.Ticker("RELIANCE.NS")
    info = ticker.fast_info
    print("Last Price:", info.last_price)
    print("Previous Close:", info.previous_close)
except Exception as e:
    print(f"Error: {e}")