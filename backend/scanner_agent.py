import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime
import warnings
warnings.filterwarnings('ignore')

from alerts import send_telegram_alert, format_stock_alert

# Stocks to scan — top 50 from Nifty 150
WATCHLIST = [
    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
    "HINDUNILVR", "WIPRO", "BAJFINANCE", "ASIANPAINT", "KOTAKBANK",
    "LT", "AXISBANK", "MARUTI", "SUNPHARMA", "TITAN",
    "NESTLEIND", "ULTRACEMCO", "NTPC", "POWERGRID", "COALINDIA",
    "TECHM", "HCLTECH", "DRREDDY", "CIPLA", "APOLLOHOSP",
    "TATACONSUM", "ITC", "EICHERMOT", "TATAMOTORS", "TATASTEEL",
    "JSWSTEEL", "HINDALCO", "SBIN", "INDUSINDBK", "BAJAJFINSV",
    "ZOMATO", "IRCTC", "HAL", "BEL", "HAVELLS",
    "PIDILITIND", "DIXON", "POLYCAB", "TRENT", "DMART",
    "MUTHOOTFIN", "CHOLAFIN", "LTIM", "PERSISTENT", "COFORGE"
]

def calculate_indicators_quick(df):
    """Fast indicator calculation for scanner"""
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

    # SMA
    df['SMA_20'] = df['Close'].rolling(20).mean()
    df['SMA_50'] = df['Close'].rolling(50).mean()

    # ATR
    tr = np.maximum(
        df['High'] - df['Low'],
        np.maximum(
            abs(df['High'] - df['Close'].shift(1)),
            abs(df['Low'] - df['Close'].shift(1))
        )
    )
    df['ATR'] = tr.rolling(14).mean()

    # Volume ratio
    df['Volume_Ratio'] = df['Volume'] / df['Volume'].rolling(20).mean()

    return df


def check_signal_strength(latest, prev):
    """
    Returns signal, confidence, and reason
    Only fires on HIGH CONFIDENCE setups — not every small move
    """
    rsi = float(latest['RSI'])
    macd_hist = float(latest['MACD_Histogram'])
    prev_macd_hist = float(prev['MACD_Histogram'])
    close = float(latest['Close'])
    sma20 = float(latest['SMA_20'])
    sma50 = float(latest['SMA_50'])
    volume_ratio = float(latest['Volume_Ratio'])

    signals = []
    score = 0

    # Strong BUY conditions
    if rsi < 30:
        signals.append("RSI oversold")
        score += 3
    elif rsi < 40:
        signals.append("RSI approaching oversold")
        score += 1

    if macd_hist > 0 and prev_macd_hist < 0:
        signals.append("MACD bullish crossover")
        score += 3
    elif macd_hist > prev_macd_hist and macd_hist > 0:
        signals.append("MACD momentum building")
        score += 1

    if close > sma20 > sma50:
        signals.append("Price above both SMAs")
        score += 2

    if volume_ratio > 2.0:
        signals.append("Volume spike detected")
        score += 2

    # Strong SELL conditions
    sell_score = 0
    sell_signals = []

    if rsi > 70:
        sell_signals.append("RSI overbought")
        sell_score += 3
    elif rsi > 60:
        sell_signals.append("RSI approaching overbought")
        sell_score += 1

    if macd_hist < 0 and prev_macd_hist > 0:
        sell_signals.append("MACD bearish crossover")
        sell_score += 3
    elif macd_hist < prev_macd_hist and macd_hist < 0:
        sell_signals.append("MACD momentum weakening")
        sell_score += 1

    if close < sma20 < sma50:
        sell_signals.append("Price below both SMAs")
        sell_score += 2

    # Only fire if score is high enough — avoids noise
    if score >= 5:
        confidence = min(95, 50 + score * 5)
        return "BUY", confidence, " + ".join(signals)
    elif sell_score >= 5:
        confidence = min(95, 50 + sell_score * 5)
        return "SELL", confidence, " + ".join(sell_signals)

    return None, 0, ""


def scan_market():
    """
    Main scanner function — runs every 15 minutes
    Scans all stocks, fires alerts for strong signals only
    """
    print(f"\n🔍 Scanner running at {datetime.now().strftime('%H:%M:%S')}...")

    # Check if market is open
    now = datetime.now()
    hour = now.hour
    minute = now.minute
    weekday = now.weekday()
    total_minutes = hour * 60 + minute

    is_market_open = (weekday < 5 and 555 <= total_minutes <= 930)

    if not is_market_open:
        print("Market closed — scanner sleeping")
        return

    alerts_fired = 0
    strong_signals = []

    for symbol in WATCHLIST:
        try:
            ticker = yf.Ticker(f"{symbol}.NS")
            df = ticker.history(period="3mo", interval="1d")

            if df.empty or len(df) < 30:
                continue

            df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
            df = calculate_indicators_quick(df)
            df = df.dropna()

            if len(df) < 2:
                continue

            latest = df.iloc[-1]
            prev = df.iloc[-2]

            signal, confidence, reason = check_signal_strength(latest, prev)

            if signal and confidence >= 65:
                current_price = round(float(latest['Close']), 2)
                atr = round(float(latest['ATR']), 2)

                if signal == "BUY":
                    entry = current_price
                    stop_loss = round(current_price - atr * 1.5, 2)
                    target1 = round(current_price + atr * 1.5, 2)
                    target2 = round(current_price + atr * 3, 2)
                else:
                    entry = current_price
                    stop_loss = round(current_price + atr * 1.5, 2)
                    target1 = round(current_price - atr * 1.5, 2)
                    target2 = round(current_price - atr * 3, 2)

                strong_signals.append({
                    "symbol": symbol,
                    "signal": signal,
                    "confidence": confidence,
                    "price": current_price,
                    "reason": reason
                })

                message = format_stock_alert(
                    symbol=symbol,
                    signal=signal,
                    confidence=confidence,
                    price=current_price,
                    entry=entry,
                    stop_loss=stop_loss,
                    target1=target1,
                    target2=target2,
                    reason=reason,
                    rsi=round(float(latest['RSI']), 1),
                    timeframe="Scanner"
                )

                send_telegram_alert(message)
                alerts_fired += 1

                import time
                time.sleep(1)  # avoid rate limiting

        except Exception as e:
            print(f"Error scanning {symbol}: {e}")
            continue

    print(f"✅ Scan complete — {alerts_fired} alerts fired")

    if strong_signals:
        summary = f"📊 <b>Scanner Summary</b>\n{datetime.now().strftime('%H:%M')}\n\n"
        for s in strong_signals:
            emoji = "🟢" if s['signal'] == 'BUY' else "🔴"
            summary += f"{emoji} <b>{s['symbol']}</b> — {s['signal']} ({s['confidence']}%)\n"
        summary += "\n⚠️ <i>Educational purposes only</i>"
        send_telegram_alert(summary)

    return strong_signals