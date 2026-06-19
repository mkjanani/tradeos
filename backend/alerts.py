import os
import requests
from datetime import datetime
from dotenv import load_dotenv
import os
load_dotenv()


TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")

def send_telegram_alert(message: str):
    """Send a message to Telegram"""
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_ID:
        print("Telegram credentials not configured")
        return False

    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "text": message,
        "parse_mode": "HTML"
    }
    print(f"Sending to chat_id: {TELEGRAM_CHAT_ID}")
    print(f"Token starts with: {TELEGRAM_BOT_TOKEN[:15]}")
    print(f"URL: {url}")

    try:
        response = requests.post(url, json=payload, timeout=10)
        if response.status_code == 200:
            print(f"Telegram alert sent successfully")
            return True
        else:
            print(f"Telegram error: {response.text}")
            return False
    except Exception as e:
        print(f"Telegram send failed: {e}")
        return False


def format_stock_alert(symbol, signal, confidence, price,
                       entry, stop_loss, target1, target2,
                       reason, rsi, timeframe="Daily"):
    """Format a stock signal alert message"""
    signal_emoji = "🟢" if signal == "BUY" else "🔴" if signal == "SELL" else "🟡"
    time = datetime.now().strftime("%d %b %Y %I:%M %p")

    message = f"""
{signal_emoji} <b>TradeOS Signal Alert</b>

📊 <b>{symbol}</b> — {timeframe} Analysis
🕐 {time}

<b>Signal:</b> {signal} ({confidence}%)
<b>Current Price:</b> ₹{price}
<b>RSI:</b> {rsi}

💰 <b>Trade Setup:</b>
- Entry: ₹{entry}
- Stop Loss: ₹{stop_loss} 🛑
- Target 1: ₹{target1} ✅
- Target 2: ₹{target2} ✅

📝 <b>Reason:</b> {reason}

⚠️ <i>For educational purposes only. Not financial advice.</i>
"""
    return message.strip()


def format_options_alert(symbol, expiry, pcr, max_pain,
                         iv_percentile, strategy_name, spot_price):
    """Format an options alert message"""
    time = datetime.now().strftime("%d %b %Y %I:%M %p")
    pcr_label = "Bullish" if pcr > 1.2 else "Bearish" if pcr < 0.8 else "Neutral"

    message = f"""
📈 <b>TradeOS Options Alert</b>

🎯 <b>{symbol}</b> | Expiry: {expiry}
🕐 {time}

<b>Spot Price:</b> ₹{spot_price}
<b>PCR:</b> {pcr} ({pcr_label})
<b>Max Pain:</b> ₹{max_pain}
<b>IV Percentile:</b> {iv_percentile}th

💡 <b>Suggested Strategy:</b> {strategy_name}

⚠️ <i>For educational purposes only. Not financial advice.</i>
"""
    return message.strip()


def format_market_mood_alert(score, label, nifty_change, vix):
    """Format a market mood alert"""
    mood_emoji = "🔴" if score < 30 else "🟡" if score < 50 else "🟢"
    time = datetime.now().strftime("%d %b %Y %I:%M %p")

    message = f"""
{mood_emoji} <b>TradeOS Market Mood Update</b>
🕐 {time}

<b>Mood Score:</b> {score}/100 — {label}
<b>Nifty Change:</b> {nifty_change}%
<b>India VIX:</b> {vix}

⚠️ <i>For educational purposes only.</i>
"""
    return message.strip()