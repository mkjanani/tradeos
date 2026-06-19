import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import warnings
warnings.filterwarnings('ignore')

from prediction_engine import (
    calculate_features, create_sequence_features,
    create_labels, train_prediction_model
)


def run_backtest(df, symbol, initial_capital=100000):
    """
    Simplified but effective backtesting
    Train once on first 70% of data, test on last 30%
    Much faster than walk-forward for initial version
    """
    print(f"Running backtest for {symbol}...")

    df = calculate_features(df.copy())
    df = df.dropna()

    print(f"Data points after cleaning: {len(df)}")

    if len(df) < 100:
        print("Insufficient data")
        return None

    # Train on first 70%
    split = int(len(df) * 0.7)
    train_df = df.iloc[:split]
    test_df = df.iloc[split:]

    print(f"Training on {len(train_df)} days, testing on {len(test_df)} days")

    model, scaler, agg_features = train_prediction_model(train_df)

    if model is None:
        print("Model training failed")
        return None

    print("Model trained. Running predictions on test set...")

    results = []

    for i in range(len(test_df) - 1):
        try:
            # Get data up to this test point
            predict_df = pd.concat([train_df, test_df.iloc[:i+1]])

            from prediction_engine import predict_next_day
            pred = predict_next_day(predict_df, model, scaler, agg_features)

            if pred is None:
                continue

            actual_next_close = float(test_df['Close'].iloc[i+1])
            current_close = float(test_df['Close'].iloc[i])
            actual_return = (actual_next_close - current_close) / current_close * 100
            actual_direction = 'UP' if actual_return > 0.5 else 'DOWN' if actual_return < -0.5 else 'NEUTRAL'

            is_correct = pred['direction'] == actual_direction

            results.append({
                'date': str(test_df.index[i])[:10],
                'predicted': pred['direction'],
                'actual': actual_direction,
                'confidence': pred['confidence'],
                'prob_up': pred['prob_up'],
                'prob_down': pred['prob_down'],
                'actual_return': round(actual_return, 3),
                'is_correct': is_correct,
                'price': current_close,
            })

        except Exception as e:
            print(f"Prediction error at index {i}: {e}")
            continue

    print(f"Walk-forward complete. Results collected: {len(results)}")

    if not results:
        print("No results generated")
        return None

    try:
        results_df = pd.DataFrame(results)
        print(f"Results DataFrame shape: {results_df.shape}")
        metrics = calculate_backtest_metrics(results_df, symbol, initial_capital)
        print("Metrics calculated successfully")
        return metrics
    except Exception as e:
        import traceback
        print(f"Error in metrics: {traceback.format_exc()}")
        return None


def calculate_backtest_metrics(results_df, symbol, initial_capital=100000):
    print(f"Calculating metrics for {len(results_df)} results...")
    
    try:
        total_predictions = len(results_df)
        correct_predictions = results_df['is_correct'].sum()
        overall_accuracy = round(correct_predictions / total_predictions * 100, 1)
        print(f"Overall accuracy: {overall_accuracy}%")
    except Exception as e:
        print(f"Error in accuracy calculation: {e}")
        return None

    try:
        up_predictions = results_df[results_df['predicted'] == 'UP']
        down_predictions = results_df[results_df['predicted'] == 'DOWN']
        up_accuracy = round(up_predictions['is_correct'].mean() * 100, 1) if len(up_predictions) > 0 else 0
        down_accuracy = round(down_predictions['is_correct'].mean() * 100, 1) if len(down_predictions) > 0 else 0
        print(f"UP accuracy: {up_accuracy}%, DOWN accuracy: {down_accuracy}%")
    except Exception as e:
        print(f"Error in direction accuracy: {e}")
        return None

    try:
        high_conf = results_df[results_df['confidence'] >= 70]
        high_conf_accuracy = round(high_conf['is_correct'].mean() * 100, 1) if len(high_conf) > 0 else 0
        print(f"High conf accuracy: {high_conf_accuracy}%")
    except Exception as e:
        print(f"Error in high conf: {e}")
        return None

    try:
        capital = initial_capital
        capital_history = [initial_capital]
        trades = []
        position_size = 0.1

        for _, row in results_df.iterrows():
            if row['confidence'] < 65:
                capital_history.append(capital)
                continue

            trade_capital = capital * position_size

            if row['predicted'] == 'UP':
                pnl = trade_capital * (row['actual_return'] / 100)
            elif row['predicted'] == 'DOWN':
                pnl = trade_capital * (-row['actual_return'] / 100)
            else:
                capital_history.append(capital)
                continue

            capital += pnl
            capital = max(capital, 0)
            capital_history.append(capital)

            trades.append({
                'date': row['date'],
                'direction': row['predicted'],
                'pnl': round(pnl, 2),
                'capital': round(capital, 2),
                'return_pct': round(row['actual_return'], 3)
            })

        print(f"Trades simulated: {len(trades)}")
    except Exception as e:
        print(f"Error in trade simulation: {e}")
        return None

    try:
        final_capital = capital
        total_return = round((final_capital - initial_capital) / initial_capital * 100, 1)

        trades_df = pd.DataFrame(trades) if trades else pd.DataFrame()
        winning_trades = trades_df[trades_df['pnl'] > 0] if len(trades_df) > 0 else pd.DataFrame()
        losing_trades = trades_df[trades_df['pnl'] < 0] if len(trades_df) > 0 else pd.DataFrame()

        win_rate = round(len(winning_trades) / len(trades_df) * 100, 1) if len(trades_df) > 0 else 0
        avg_win = round(winning_trades['pnl'].mean(), 2) if len(winning_trades) > 0 else 0
        avg_loss = round(losing_trades['pnl'].mean(), 2) if len(losing_trades) > 0 else 0

        capital_series = pd.Series(capital_history)
        rolling_max = capital_series.expanding().max()
        drawdown = (capital_series - rolling_max) / rolling_max * 100
        max_drawdown = round(drawdown.min(), 1)

        print(f"Final capital: {final_capital}, Return: {total_return}%")
    except Exception as e:
        print(f"Error in final metrics: {e}")
        return None

    try:
        monthly_results = []
        results_df['month'] = pd.to_datetime(results_df['date']).dt.to_period('M')
        monthly = results_df.groupby('month').agg(
            accuracy=('is_correct', lambda x: round(x.mean() * 100, 1)),
            predictions=('is_correct', 'count')
        ).reset_index()
        monthly_results = [
            {
                'month': str(row['month']),
                'accuracy': row['accuracy'],
                'predictions': row['predictions']
            }
            for _, row in monthly.tail(6).iterrows()
        ]
        print(f"Monthly breakdown: {len(monthly_results)} months")
    except Exception as e:
        print(f"Error in monthly breakdown: {e}")
        monthly_results = []

    try:
        equity_curve = []
        dates = results_df['date'].tolist()
        for idx, cap in enumerate(capital_history[-len(dates):]):
            if idx < len(dates):
                equity_curve.append({
                    'date': dates[idx],
                    'capital': round(cap, 2),
                    'return_pct': round((cap - initial_capital) / initial_capital * 100, 2)
                })
        print(f"Equity curve points: {len(equity_curve)}")
    except Exception as e:
        print(f"Error in equity curve: {e}")
        equity_curve = []

    result = {
    "symbol": symbol,
    "period": f"{results_df['date'].iloc[0]} to {results_df['date'].iloc[-1]}",
    "total_predictions": int(total_predictions),
    "overall_accuracy": float(overall_accuracy),
    "up_accuracy": float(up_accuracy),
    "down_accuracy": float(down_accuracy),
    "high_confidence_accuracy": float(high_conf_accuracy),
    "high_confidence_trades": int(len(high_conf)),
    "win_rate": float(win_rate),
    "total_trades": int(len(trades_df)),
    "winning_trades": int(len(winning_trades)),
    "losing_trades": int(len(losing_trades)),
    "avg_win": float(avg_win),
    "avg_loss": float(avg_loss),
    "initial_capital": int(initial_capital),
    "final_capital": float(round(final_capital, 2)),
    "total_return": float(total_return),
    "max_drawdown": float(max_drawdown),
    "monthly_breakdown": monthly_results,
    "equity_curve": equity_curve[-60:],
    "disclaimer": "Past performance does not guarantee future results"
   }

    print(f"Returning result with keys: {list(result.keys())}")
    return result