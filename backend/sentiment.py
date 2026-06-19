import requests
from bs4 import BeautifulSoup
import pandas as pd
from datetime import datetime, timedelta
import time
import warnings
warnings.filterwarnings('ignore')

# Your NewsAPI key
NEWS_API_KEY = "f40f6af545ab4f048ef6e05d794ff555"  # replace with your actual key

def get_news_newsapi(company_name, days_back=7):
    """
    Fetch news headlines from NewsAPI
    company_name: search term (e.g., "Reliance Industries")
    days_back: how many days of news to fetch
    """
    # Calculate date range
    end_date = datetime.now()
    start_date = end_date - timedelta(days=days_back)

    url = "https://newsapi.org/v2/everything"
    params = {
        "q": company_name,
        "from": start_date.strftime("%Y-%m-%d"),
        "to": end_date.strftime("%Y-%m-%d"),
        "language": "en",
        "sortBy": "publishedAt",
        "pageSize": 20,       # max 20 headlines
        "apiKey": NEWS_API_KEY
    }

    response = requests.get(url, params=params)
    data = response.json()

    headlines = []
    if data.get("status") == "ok":
        for article in data.get("articles", []):
            headline = article.get("title", "")
            published = article.get("publishedAt", "")
            if headline and "[Removed]" not in headline:
                headlines.append({
                    "headline": headline,
                    "published": published,
                    "source": "NewsAPI"
                })

    return headlines


def get_news_finviz(ticker_symbol):
    """
    Scrape headlines from Finviz
    ticker_symbol: NSE symbol without .NS (e.g., "RELIANCE")
    Note: Finviz works better with US stocks
    We use it as backup
    """
    # For Indian stocks we'll use a different approach
    # Moneycontrol news scraping
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
    }

    headlines = []

    try:
        # Economic Times market news
        url = f"https://economictimes.indiatimes.com/markets/stocks/news"
        response = requests.get(url, headers=headers, timeout=10)
        soup = BeautifulSoup(response.content, 'html.parser')

        # Find article headlines
        articles = soup.find_all('h3', limit=15)
        for article in articles:
            text = article.get_text(strip=True)
            if len(text) > 20:  # filter out very short strings
                headlines.append({
                    "headline": text,
                    "published": datetime.now().strftime("%Y-%m-%d"),
                    "source": "EconomicTimes"
                })
    except Exception as e:
        print(f"Scraping failed: {e}")

    return headlines
from transformers import pipeline

def load_sentiment_model():
    """
    Load FinBERT — a BERT model fine-tuned on financial news
    First run will download the model (~500MB) — subsequent runs load from cache
    """
    print("Loading FinBERT sentiment model...")
    sentiment_pipeline = pipeline(
        "sentiment-analysis",
        model="ProsusAI/finbert",
        tokenizer="ProsusAI/finbert"
    )
    print("Model loaded.")
    return sentiment_pipeline


def analyze_sentiment(headlines, sentiment_pipeline):
    """
    Run each headline through FinBERT
    Returns a dataframe with sentiment scores
    """
    if not headlines:
        return pd.DataFrame()

    results = []

    for item in headlines:
        headline = item['headline']

        # FinBERT has a max token limit — truncate long headlines
        # Most headlines are short enough, this is just safety
        if len(headline) > 512:
            headline = headline[:512]

        try:
            # Get sentiment prediction
            result = sentiment_pipeline(headline)[0]

            results.append({
                "headline": item['headline'],
                "published": item['published'],
                "source": item['source'],
                "sentiment": result['label'],      # positive/negative/neutral
                "confidence": round(result['score'] * 100, 1)
            })
        except Exception as e:
            print(f"Error analyzing: {headline[:50]}... → {e}")
            continue

    return pd.DataFrame(results)
from transformers import pipeline

def load_sentiment_model():
    """
    Load FinBERT — a BERT model fine-tuned on financial news
    First run will download the model (~500MB) — subsequent runs load from cache
    """
    print("Loading FinBERT sentiment model...")
    sentiment_pipeline = pipeline(
        "sentiment-analysis",
        model="ProsusAI/finbert",
        tokenizer="ProsusAI/finbert"
    )
    print("Model loaded.")
    return sentiment_pipeline


def analyze_sentiment(headlines, sentiment_pipeline):
    """
    Run each headline through FinBERT
    Returns a dataframe with sentiment scores
    """
    if not headlines:
        return pd.DataFrame()

    results = []

    for item in headlines:
        headline = item['headline']

        # FinBERT has a max token limit — truncate long headlines
        # Most headlines are short enough, this is just safety
        if len(headline) > 512:
            headline = headline[:512]

        try:
            # Get sentiment prediction
            result = sentiment_pipeline(headline)[0]

            results.append({
                "headline": item['headline'],
                "published": item['published'],
                "source": item['source'],
                "sentiment": result['label'],      # positive/negative/neutral
                "confidence": round(result['score'] * 100, 1)
            })
        except Exception as e:
            print(f"Error analyzing: {headline[:50]}... → {e}")
            continue

    return pd.DataFrame(results)
def calculate_sentiment_score(sentiment_df):
    """
    Convert individual headline sentiments into one overall score
    Score ranges from -1 (very negative) to +1 (very positive)
    """
    if sentiment_df.empty:
        return 0, "neutral", {}

    # Count sentiments
    counts = sentiment_df['sentiment'].value_counts()
    total = len(sentiment_df)

    positive_count = counts.get('positive', 0)
    negative_count = counts.get('negative', 0)
    neutral_count = counts.get('neutral', 0)

    # Calculate weighted score
    # Positive headlines push score toward +1
    # Negative headlines push score toward -1
    score = (positive_count - negative_count) / total

    # Determine overall label
    if score > 0.2:
        overall = "POSITIVE"
    elif score < -0.2:
        overall = "NEGATIVE"
    else:
        overall = "NEUTRAL"

    breakdown = {
        "positive": positive_count,
        "negative": negative_count,
        "neutral": neutral_count,
        "total": total,
        "score": round(score, 3)
    }

    return score, overall, breakdown
def analyze_stock_news(stock_symbol, company_name, sentiment_pipeline):
    print(f"\n{'='*50}")
    print(f"News Sentiment Analysis: {company_name}")
    print('='*50)

    print("Fetching headlines...")
    headlines = get_news_newsapi(company_name, days_back=7)
    print(f"NewsAPI: {len(headlines)} headlines found")

    if len(headlines) < 5:
        scraped = get_news_finviz(stock_symbol)
        headlines.extend(scraped)
        print(f"After supplementing: {len(headlines)} total headlines")

    if not headlines:
        print("No headlines found.")
        return 0, "NEUTRAL", {}

    sentiment_df = analyze_sentiment(headlines, sentiment_pipeline)

    print(f"\n--- Individual Headlines ---")
    for _, row in sentiment_df.iterrows():
        emoji = "🟢" if row['sentiment'] == 'positive' else "🔴" if row['sentiment'] == 'negative' else "⚪"
        print(f"{emoji} [{row['sentiment'].upper():8}] {row['confidence']}% | {row['headline'][:80]}")

    score, overall, breakdown = calculate_sentiment_score(sentiment_df)

    print(f"\n--- Overall Sentiment ---")
    print(f"Score: {score:.3f} (range: -1 to +1)")
    print(f"Overall: {overall}")
    print(f"Breakdown: {breakdown['positive']} positive | {breakdown['negative']} negative | {breakdown['neutral']} neutral")

    return score, overall, breakdown


# --- MAIN ---
# --- MAIN ---
stocks = [
    ("RELIANCE", "Reliance Industries"),
    ("TCS", "TCS Tata Consultancy"),
    ("HDFCBANK", "HDFC Bank India"),
]

# Load model ONCE here — not inside the loop
print("Loading FinBERT model once...")
sentiment_model = load_sentiment_model()

sentiment_results = {}

for symbol, company in stocks:
    score, overall, breakdown = analyze_stock_news(symbol, company, sentiment_model)
    sentiment_results[symbol] = {
        "score": score,
        "overall": overall
    }
    time.sleep(2)

# Final summary
print(f"\n{'='*50}")
print("SENTIMENT SUMMARY")
print('='*50)
for symbol, result in sentiment_results.items():
    bar = "🟢" if result['overall'] == "POSITIVE" else "🔴" if result['overall'] == "NEGATIVE" else "⚪"
    print(f"{bar} {symbol}: {result['overall']} (score: {result['score']:.3f})")