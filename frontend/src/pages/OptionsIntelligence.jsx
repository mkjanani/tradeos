import React, { useState } from 'react';
import { Activity, AlertCircle, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import { optionsAPI } from '../services/api';

const INDICES = [
  { symbol: 'NIFTY', name: 'Nifty 50', lotSize: 25 },
  { symbol: 'BANKNIFTY', name: 'Bank Nifty', lotSize: 15 },
  { symbol: 'FINNIFTY', name: 'Fin Nifty', lotSize: 40 },
];

const VIEWS = ['STRONGLY BULLISH', 'BULLISH', 'NEUTRAL', 'BEARISH', 'STRONGLY BEARISH'];

export default function OptionsIntelligence() {
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('BULLISH');
  const [expiry, setExpiry] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const card = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '20px'
  };

  const runAnalysis = async () => {
    if (!selected) return;
    setLoading(true);
    setAnalysis(null);
    setError(null);

    try {
      const response = await optionsAPI.analyze(selected.symbol, expiry, view, {
        risk: 'Moderate',
        goal: 'Wealth Building',
        horizon: '3-5 years',
        budget: 10000
      });
      setAnalysis(response.data);
      if (response.data.expiries?.length > 0 && !expiry) {
        setExpiry(response.data.expiries[0]);
      }
    } catch (err) {
      setError(`Analysis failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getViewColor = (v) => {
    if (v.includes('BULL')) return '#00D4AA';
    if (v === 'NEUTRAL') return '#FFB347';
    return '#FF4B6E';
  };

  const getPCRLabel = (pcr) => {
    if (pcr > 1.2) return { label: 'BULLISH', color: '#00D4AA' };
    if (pcr < 0.8) return { label: 'BEARISH', color: '#FF4B6E' };
    return { label: 'NEUTRAL', color: '#FFB347' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: '700', color: 'white' }}>
          Options Intelligence
        </h1>
        <p style={{ color: '#64748B', fontSize: '14px', marginTop: '4px' }}>
          Live NSE option chain analysis with AI-powered strategy suggestions
        </p>
      </div>

      {/* Index + Expiry + View Selector */}
      <div style={card}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Index Selector */}
          <div>
            <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Select Index
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              {INDICES.map(idx => (
                <button
                  key={idx.symbol}
                  onClick={() => { setSelected(idx); setAnalysis(null); setExpiry(''); }}
                  style={{
                    padding: '10px 20px', borderRadius: '10px',
                    fontWeight: '500', fontSize: '14px', cursor: 'pointer',
                    transition: 'all 0.15s',
                    background: selected?.symbol === idx.symbol ? '#00D4AA' : 'rgba(255,255,255,0.05)',
                    color: selected?.symbol === idx.symbol ? '#0A0A0F' : '#94A3B8',
                    border: selected?.symbol === idx.symbol ? 'none' : '1px solid rgba(255,255,255,0.08)'
                  }}
                >
                  {idx.name}
                  <span style={{ fontSize: '11px', marginLeft: '6px', opacity: 0.7 }}>
                    Lot: {idx.lotSize}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Market View */}
          <div>
            <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Your Market View
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {VIEWS.map(v => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  style={{
                    padding: '8px 16px', borderRadius: '8px',
                    fontSize: '12px', fontWeight: '500', cursor: 'pointer',
                    transition: 'all 0.15s',
                    background: view === v ? `${getViewColor(v)}20` : 'rgba(255,255,255,0.03)',
                    color: view === v ? getViewColor(v) : '#64748B',
                    border: view === v
                      ? `1px solid ${getViewColor(v)}40`
                      : '1px solid rgba(255,255,255,0.06)'
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Expiry selector — shows after first analysis */}
          {analysis?.expiries && (
            <div>
              <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                Expiry Date
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {analysis.expiries.map(exp => (
                  <button
                    key={exp}
                    onClick={() => setExpiry(exp)}
                    style={{
                      padding: '6px 14px', borderRadius: '6px',
                      fontSize: '12px', cursor: 'pointer',
                      background: expiry === exp ? 'rgba(0,212,170,0.1)' : 'rgba(255,255,255,0.03)',
                      color: expiry === exp ? '#00D4AA' : '#64748B',
                      border: expiry === exp ? '1px solid rgba(0,212,170,0.3)' : '1px solid rgba(255,255,255,0.06)'
                    }}
                  >
                    {exp}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Run Button */}
          <button
            onClick={runAnalysis}
            disabled={!selected || loading}
            style={{
              padding: '12px 24px', borderRadius: '10px',
              background: selected ? '#00D4AA' : '#2A2A45',
              color: selected ? '#0A0A0F' : '#475569',
              fontWeight: '600', fontSize: '14px',
              cursor: selected ? 'pointer' : 'not-allowed',
              border: 'none', alignSelf: 'flex-start',
              transition: 'all 0.15s'
            }}
          >
            {loading ? 'Analyzing...' : '🚀 Run Options Analysis'}
          </button>
        </div>
      </div>

      {/* Empty state */}
      {!selected && (
        <div style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          height: '300px', textAlign: 'center'
        }}>
          <div style={{
            width: '64px', height: '64px', borderRadius: '16px',
            background: 'rgba(0,212,170,0.1)',
            border: '1px solid rgba(0,212,170,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: '16px'
          }}>
            <Activity size={28} style={{ color: '#00D4AA' }} />
          </div>
          <h3 style={{ color: 'white', fontWeight: '500', marginBottom: '8px' }}>
            Select an Index to Begin
          </h3>
          <p style={{ color: '#475569', fontSize: '14px', maxWidth: '280px' }}>
            Choose Nifty 50, Bank Nifty, or Fin Nifty to analyze live option chain data
          </p>
        </div>
      )}

      {loading && <LoadingSpinner message="Fetching live option chain from NSE..." />}

      {error && (
        <div style={{
          padding: '16px', borderRadius: '8px',
          background: 'rgba(255,75,110,0.1)',
          border: '1px solid rgba(255,75,110,0.2)',
          color: '#FF4B6E', fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {analysis && !loading && (
        <>
          {/* Key Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            {[
              {
                title: 'Spot Price',
                value: `₹${Number(analysis.spot_price).toLocaleString('en-IN')}`,
                sub: selected?.name,
                color: '#E2E8F0'
              },
              {
                title: 'PCR Ratio',
                value: analysis.pcr,
                sub: getPCRLabel(analysis.pcr).label,
                color: getPCRLabel(analysis.pcr).color
              },
              {
                title: 'Max Pain',
                value: `₹${analysis.max_pain}`,
                sub: 'Market tends toward this at expiry',
                color: '#FFB347'
              },
              {
                title: 'ATM IV',
                value: `${analysis.atm_iv}%`,
                sub: `${analysis.iv_percentile}th percentile — ${analysis.iv_percentile < 30 ? 'Cheap' : analysis.iv_percentile > 60 ? 'Expensive' : 'Moderate'}`,
                color: analysis.iv_percentile < 30 ? '#00D4AA' : analysis.iv_percentile > 60 ? '#FF4B6E' : '#FFB347'
              },
            ].map((m, i) => (
              <div key={i} style={card}>
                <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                  {m.title}
                </div>
                <div style={{ fontSize: '22px', fontWeight: '700', color: 'white', fontFamily: 'JetBrains Mono, monospace' }}>
                  {m.value}
                </div>
                <div style={{ fontSize: '12px', color: m.color, marginTop: '4px' }}>
                  {m.sub}
                </div>
              </div>
            ))}
          </div>

          {/* AI Explanation + Unusual OI */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>

            {/* AI Explanation */}
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <div style={{
                  width: '28px', height: '28px', borderRadius: '8px',
                  background: 'rgba(0,212,170,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#00D4AA', fontSize: '11px', fontWeight: '700'
                }}>
                  AI
                </div>
                <h3 style={{ color: 'white', fontWeight: '600' }}>Options Analysis</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {analysis.explanation?.split('\n\n').map((para, i) => (
                  <p key={i} style={{ color: '#CBD5E1', fontSize: '13px', lineHeight: '1.7', margin: 0 }}>
                    {para}
                  </p>
                ))}
              </div>
            </div>

            {/* Unusual OI */}
            <div style={card}>
              <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '12px' }}>
                🔍 Unusual OI Activity
              </h3>
              <p style={{ color: '#475569', fontSize: '12px', marginBottom: '12px' }}>
                Strikes with abnormally high OI buildup — signals where smart money is positioning
              </p>
              {analysis.unusual_oi?.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {analysis.unusual_oi.map((item, i) => (
                    <div key={i} style={{
                      padding: '10px 12px', borderRadius: '8px',
                      background: item.type === 'CE' ? 'rgba(255,75,110,0.08)' : 'rgba(0,212,170,0.08)',
                      border: `1px solid ${item.type === 'CE' ? 'rgba(255,75,110,0.2)' : 'rgba(0,212,170,0.2)'}`
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{
                          fontFamily: 'JetBrains Mono, monospace',
                          color: item.type === 'CE' ? '#FF4B6E' : '#00D4AA',
                          fontWeight: '600', fontSize: '14px'
                        }}>
                          {item.strike} {item.type}
                        </span>
                        <span style={{ color: '#64748B', fontSize: '11px' }}>
                          OI Change: +{item.oi_change.toLocaleString()}
                        </span>
                      </div>
                      <div style={{ color: '#94A3B8', fontSize: '12px' }}>
                        {item.interpretation}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#475569', fontSize: '13px', textAlign: 'center', padding: '20px' }}>
                  No unusual OI activity detected
                </div>
              )}
            </div>
          </div>

          {/* Strategy Suggestions */}
          <div style={card}>
            <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '4px' }}>
              🎯 Strategy Recommendations
            </h3>
            <p style={{ color: '#475569', fontSize: '12px', marginBottom: '16px' }}>
              Based on your {view} view, current IV at {analysis.iv_percentile}th percentile, and PCR of {analysis.pcr}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {analysis.strategies?.map((strat, i) => (
                <div key={i} style={{
                  padding: '16px', borderRadius: '10px',
                  background: '#12121A',
                  border: '1px solid rgba(255,255,255,0.06)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <span style={{ color: 'white', fontWeight: '600', fontSize: '15px' }}>
                        {strat.name}
                      </span>
                      <span style={{
                        marginLeft: '10px', fontSize: '11px',
                        padding: '2px 8px', borderRadius: '4px',
                        background: strat.risk_level === 'Low-Medium'
                          ? 'rgba(0,212,170,0.1)' : 'rgba(255,179,71,0.1)',
                        color: strat.risk_level === 'Low-Medium' ? '#00D4AA' : '#FFB347',
                      }}>
                        {strat.risk_level} Risk
                      </span>
                    </div>
                  </div>

                  <div style={{
                    fontFamily: 'JetBrains Mono, monospace',
                    color: '#00D4AA', fontSize: '12px', marginBottom: '10px',
                    padding: '8px', background: 'rgba(0,212,170,0.05)',
                    borderRadius: '6px'
                  }}>
                    {strat.legs}
                  </div>

                  <p style={{ color: '#94A3B8', fontSize: '13px', marginBottom: '10px', lineHeight: '1.5' }}>
                    {strat.rationale}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div style={{ padding: '8px', background: 'rgba(255,75,110,0.08)', borderRadius: '6px' }}>
                      <div style={{ color: '#FF4B6E', fontSize: '11px', marginBottom: '2px' }}>Max Loss</div>
                      <div style={{ color: '#E2E8F0', fontSize: '12px' }}>{strat.max_loss}</div>
                    </div>
                    <div style={{ padding: '8px', background: 'rgba(0,212,170,0.08)', borderRadius: '6px' }}>
                      <div style={{ color: '#00D4AA', fontSize: '11px', marginBottom: '2px' }}>Max Profit</div>
                      <div style={{ color: '#E2E8F0', fontSize: '12px' }}>{strat.max_profit}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Option Chain Table */}
          <div style={card}>
            <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '4px' }}>
              📊 Live Option Chain — {selected?.name}
            </h3>
            <p style={{ color: '#475569', fontSize: '12px', marginBottom: '16px' }}>
              Spot: ₹{analysis.spot_price} | Expiry: {analysis.expiry || analysis.expiries?.[0]}
              | Showing strikes near ATM
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
  <thead>
    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
      {/* CALL headers */}
      {['OI', 'Chg OI', 'Vol', 'IV%', 'Bid', 'Ask', 'LTP'].map((h, i) => (
        <th key={`ch-${i}`} style={{
          padding: '8px 4px', textAlign: 'center',
          color: '#FF4B6E', fontWeight: '600', fontSize: '10px'
        }}>
          {h}
        </th>
      ))}
      <th style={{ padding: '8px 6px', textAlign: 'center', color: 'white', fontWeight: '700', fontSize: '11px' }}>
        STRIKE
      </th>
      {/* PUT headers */}
      {['LTP', 'Bid', 'Ask', 'IV%', 'Vol', 'Chg OI', 'OI'].map((h, i) => (
        <th key={`ph-${i}`} style={{
          padding: '8px 4px', textAlign: 'center',
          color: '#00D4AA', fontWeight: '600', fontSize: '10px'
        }}>
          {h}
        </th>
      ))}
    </tr>
  </thead>
  <tbody>
    {analysis.chain
      ?.filter(row => Math.abs(row.strike - analysis.spot_price) <= 500)
      .sort((a, b) => b.strike - a.strike)
      .map((row, i) => {
        const isATM = Math.abs(row.strike - analysis.spot_price) < 100;
        const fmt = (n) => n ? (n >= 1000 ? `${(n/1000).toFixed(0)}K` : n.toFixed(0)) : '0';
        return (
          <tr key={i} style={{
            borderBottom: '1px solid rgba(255,255,255,0.04)',
            background: isATM ? 'rgba(255,179,71,0.05)' : 'transparent'
          }}>
            {/* CALL side */}
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#FF4B6E', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>{fmt(row.ce_oi)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: row.ce_chg_oi > 0 ? '#FF4B6E' : '#94A3B8', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>{row.ce_chg_oi > 0 ? '+' : ''}{fmt(row.ce_chg_oi)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#94A3B8', fontSize: '10px' }}>{fmt(row.ce_volume)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#94A3B8', fontSize: '10px' }}>{row.ce_iv?.toFixed(1)}%</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#64748B', fontSize: '10px' }}>₹{row.ce_bid?.toFixed(1)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#64748B', fontSize: '10px' }}>₹{row.ce_ask?.toFixed(1)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#FF4B6E', fontWeight: '600', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>₹{row.ce_ltp?.toFixed(1)}</td>

            {/* Strike */}
            <td style={{
              padding: '6px 8px', textAlign: 'center',
              color: isATM ? '#FFB347' : 'white',
              fontWeight: isATM ? '700' : '500',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '11px',
              background: isATM ? 'rgba(255,179,71,0.1)' : 'transparent'
            }}>
              {row.strike}
              {isATM && <div style={{ fontSize: '8px', color: '#FFB347' }}>ATM</div>}
            </td>

            {/* PUT side */}
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#00D4AA', fontWeight: '600', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>₹{row.pe_ltp?.toFixed(1)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#64748B', fontSize: '10px' }}>₹{row.pe_bid?.toFixed(1)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#64748B', fontSize: '10px' }}>₹{row.pe_ask?.toFixed(1)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#94A3B8', fontSize: '10px' }}>{row.pe_iv?.toFixed(1)}%</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#94A3B8', fontSize: '10px' }}>{fmt(row.pe_volume)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: row.pe_chg_oi > 0 ? '#00D4AA' : '#94A3B8', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>{row.pe_chg_oi > 0 ? '+' : ''}{fmt(row.pe_chg_oi)}</td>
            <td style={{ padding: '6px 4px', textAlign: 'center', color: '#00D4AA', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>{fmt(row.pe_oi)}</td>
          </tr>
        );
      })}
  </tbody>
</table>
            </div>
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
              Options trading involves significant risk. TradeOS provides analysis for educational purposes only.
              Always consult a SEBI registered advisor. Never risk more than you can afford to lose.
            </p>
          </div>
        </>
      )}
    </div>
  );
}