import React, { useState, useEffect } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import SignalBadge from '../components/Common/SignalBadge';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import { stockAPI } from '../services/api';
import axios from 'axios';

const BASE_URL = 'http://localhost:8000';

export default function Dashboard() {
  const [mood, setMood] = useState(null);
  const [signals, setSignals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [signalsLoading, setSignalsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchMood = async () => {
    try {
      setLoading(true);
      const response = await stockAPI.marketMood();
      setMood(response.data);
      setLastUpdated(new Date().toLocaleTimeString('en-IN'));
      setError(null);
    } catch (err) {
      setError("Failed to fetch market data");
    } finally {
      setLoading(false);
    }
  };

  const fetchSignals = async () => {
    try {
      setSignalsLoading(true);
      const response = await axios.get(`${BASE_URL}/api/stocks/scanner`);
      const results = response.data.results || [];
      // Sort by confidence, take top 5
      const sorted = results
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 5)
        .map(r => ({
          symbol: r.symbol,
          signal: r.signal,
          confidence: r.confidence,
          reason: `RSI: ${r.rsi} | Change: ${r.change_pct > 0 ? '+' : ''}${r.change_pct}% | Price: ₹${r.price}`
        }));
      setSignals(sorted);
    } catch (err) {
      console.error('Signals fetch failed:', err);
      setSignals([]);
    } finally {
      setSignalsLoading(false);
    }
  };

  useEffect(() => {
    fetchMood();
    fetchSignals();
    const interval = setInterval(fetchMood, 300000);
    return () => clearInterval(interval);
  }, []);

  const getMoodColor = (score) => {
    if (score >= 70) return '#FF4B6E';
    if (score >= 55) return '#FFB347';
    if (score >= 45) return '#E2E8F0';
    if (score >= 30) return '#FFB347';
    return '#FF4B6E';
  };

  if (loading) return <LoadingSpinner message="Fetching live market data..." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '700', color: 'white' }}>
            Market Overview
          </h1>
          <p style={{ color: '#94A3B8', fontSize: '14px', marginTop: '4px' }}>
            AI-powered market intelligence — live data from NSE
          </p>
        </div>
        <button
          onClick={() => { fetchMood(); fetchSignals(); }}
          style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '8px 16px', borderRadius: '8px',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#94A3B8', cursor: 'pointer', fontSize: '13px'
          }}
        >
          <RefreshCw size={14} />
          {lastUpdated ? `Updated ${lastUpdated}` : 'Refresh'}
        </button>
      </div>

      {error && (
        <div style={{
          padding: '12px 16px', borderRadius: '8px',
          background: 'rgba(255,75,110,0.1)',
          border: '1px solid rgba(255,75,110,0.2)',
          color: '#FF4B6E', fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {/* Market Mood */}
      {mood && (
        <div className="glass" style={{ borderRadius: '12px', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
            <div>
              <h2 style={{ color: 'white', fontWeight: '600' }}>Market Mood Index</h2>
              <p style={{ color: '#64748B', fontSize: '12px', marginTop: '4px' }}>
                Composite of VIX, PCR, FII activity, and price action
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{
                fontSize: '36px', fontWeight: '700',
                fontFamily: 'JetBrains Mono, monospace',
                color: getMoodColor(mood.score)
              }}>
                {mood.score}
              </div>
              <div style={{ fontSize: '14px', fontWeight: '600', color: getMoodColor(mood.score) }}>
                {mood.label}
              </div>
            </div>
          </div>

          {/* Mood Bar */}
          <div style={{
            height: '12px', background: '#2A2A45',
            borderRadius: '999px', overflow: 'hidden', marginBottom: '8px'
          }}>
            <div style={{
              height: '100%', borderRadius: '999px',
              width: `${mood.score}%`,
              background: 'linear-gradient(90deg, #00D4AA, #FFB347, #FF4B6E)',
              transition: 'width 1s ease'
            }} />
          </div>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            fontSize: '11px', color: '#475569', marginBottom: '24px'
          }}>
            <span>Extreme Fear</span>
            <span>Neutral</span>
            <span>Extreme Greed</span>
          </div>

          {/* Mood Components */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            {[
              { label: 'Nifty 50', value: mood.nifty?.value, sub: mood.nifty?.change, positive: !mood.nifty?.change?.includes('-') },
              { label: 'India VIX', value: mood.vix?.value, sub: 'Volatility Index', positive: parseFloat(mood.vix?.value) < 15 },
              { label: 'PCR Ratio', value: mood.pcr?.value, sub: mood.pcr?.label, positive: mood.pcr?.label === 'Bullish' },
              { label: 'FII Activity', value: mood.fii?.value, sub: mood.fii?.label, positive: mood.fii?.label === 'Net Buyers' },
            ].map((item, i) => (
              <div key={i} style={{
                background: '#1A1A2E', borderRadius: '8px', padding: '12px'
              }}>
                <div style={{ color: '#64748B', fontSize: '11px', marginBottom: '6px' }}>
                  {item.label}
                </div>
                <div style={{
                  color: 'white', fontFamily: 'JetBrains Mono, monospace',
                  fontWeight: '600', fontSize: '15px'
                }}>
                  {item.value || 'N/A'}
                </div>
                <div style={{
                  fontSize: '11px', marginTop: '4px',
                  color: item.positive ? '#00D4AA' : '#FF4B6E'
                }}>
                  {item.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Signals — Real Data */}
      <div className="glass" style={{ borderRadius: '12px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h2 style={{ color: 'white', fontWeight: '600' }}>Today's Top Signals</h2>
            <p style={{ color: '#475569', fontSize: '12px', marginTop: '2px' }}>
              Live AI signals from Nifty 150 scanner
            </p>
          </div>
          <span style={{ fontSize: '12px', color: '#64748B' }}>
            Not financial advice
          </span>
        </div>

        {signalsLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '16px' }}>
            <div style={{
              width: '16px', height: '16px', borderRadius: '50%',
              border: '2px solid #00D4AA', borderTopColor: 'transparent',
              animation: 'spin 0.8s linear infinite'
            }} />
            <span style={{ color: '#475569', fontSize: '13px' }}>
              Scanning Nifty 150 stocks...
            </span>
          </div>
        ) : signals.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {signals.map((item, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 16px', background: '#1A1A2E',
                borderRadius: '8px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{
                    width: '38px', height: '38px', borderRadius: '8px',
                    background: '#2A2A45', display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    color: 'white', fontWeight: '700', fontSize: '11px'
                  }}>
                    {item.symbol.slice(0, 2)}
                  </div>
                  <div>
                    <div style={{ color: 'white', fontWeight: '500', fontSize: '14px' }}>
                      {item.symbol}
                    </div>
                    <div style={{ color: '#64748B', fontSize: '12px', marginTop: '2px' }}>
                      {item.reason}
                    </div>
                  </div>
                </div>
                <SignalBadge signal={item.signal} confidence={item.confidence} />
              </div>
            ))}
          </div>
        ) : (
          <div style={{ color: '#475569', fontSize: '13px', padding: '16px', textAlign: 'center' }}>
            No strong signals detected right now. Market is in consolidation.
          </div>
        )}
      </div>

      {/* Disclaimer */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: '8px',
        padding: '12px 16px', borderRadius: '8px',
        background: 'rgba(255,179,71,0.05)',
        border: '1px solid rgba(255,179,71,0.2)'
      }}>
        <AlertCircle size={14} style={{ color: '#FFB347', flexShrink: 0, marginTop: '2px' }} />
        <p style={{ color: 'rgba(255,179,71,0.7)', fontSize: '12px', margin: 0 }}>
          TradeOS provides AI-powered analysis for educational purposes only.
          All signals are informational and not financial advice.
          Please consult a SEBI registered investment advisor before making investment decisions.
        </p>
      </div>
    </div>
  );
}