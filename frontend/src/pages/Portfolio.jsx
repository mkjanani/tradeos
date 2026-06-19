import React, { useState, useEffect } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, AlertCircle, RefreshCw, Save } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid } from 'recharts';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import axios from 'axios';

const BASE_URL = 'http://localhost:8000';
const STORAGE_KEY = 'tradeos_portfolio';

const COLORS = ['#00D4AA', '#4FC3F7', '#FFB347', '#FF4B6E', '#A78BFA', '#F59E0B', '#10B981', '#EF4444'];

export default function Portfolio() {
  const [holdings, setHoldings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [{ symbol: '', shares: '', buy_price: '' }];
    } catch {
      return [{ symbol: '', shares: '', buy_price: '' }];
    }
  });

  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const card = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '20px'
  };

  // Save to localStorage whenever holdings change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings));
    } catch {}
  }, [holdings]);

  const addHolding = () => {
    setHoldings([...holdings, { symbol: '', shares: '', buy_price: '' }]);
  };

  const removeHolding = (index) => {
    if (holdings.length === 1) return;
    setHoldings(holdings.filter((_, i) => i !== index));
  };

  const updateHolding = (index, field, value) => {
    const updated = [...holdings];
    updated[index][field] = value;
    setHoldings(updated);
  };

  const saveHoldings = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {}
  };

  const clearHoldings = () => {
    setHoldings([{ symbol: '', shares: '', buy_price: '' }]);
    setAnalysis(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const analyzePortfolio = async () => {
    const validHoldings = holdings.filter(h =>
      h.symbol && h.shares && h.buy_price
    );

    if (validHoldings.length === 0) {
      setError('Add at least one holding with all fields filled');
      return;
    }

    setLoading(true);
    setAnalysis(null);
    setError(null);

    try {
      const response = await axios.post(`${BASE_URL}/api/portfolio/analyze`, {
        holdings: validHoldings.map(h => ({
          symbol: h.symbol.toUpperCase(),
          shares: parseFloat(h.shares),
          buy_price: parseFloat(h.buy_price)
        })),
        profile: {
          risk: 'Moderate',
          goal: 'Wealth Building',
          horizon: '3-5 years',
          budget: 10000
        }
      });
      setAnalysis(response.data);
    } catch (err) {
      setError(`Analysis failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getUrgencyColor = (urgency) => {
    if (urgency === 'HIGH') return '#FF4B6E';
    if (urgency === 'MEDIUM') return '#FFB347';
    return '#00D4AA';
  };

  const getHealthColor = (score) => {
    if (score >= 70) return '#00D4AA';
    if (score >= 40) return '#FFB347';
    return '#FF4B6E';
  };

  // Build pie chart data from analysis
  const getPieData = () => {
    if (!analysis) return [];
    return analysis.holdings.map((h, i) => ({
      name: h.symbol,
      value: round2(h.current_value),
      pct: round2(h.current_value / analysis.total_current * 100),
      color: COLORS[i % COLORS.length]
    }));
  };

  const round2 = (n) => Math.round(n * 100) / 100;

  const CustomPieTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div style={{
        background: '#1A1A2E', border: '1px solid #2A2A45',
        borderRadius: '8px', padding: '10px 14px'
      }}>
        <div style={{ color: 'white', fontWeight: '600' }}>{d.name}</div>
        <div style={{ color: '#94A3B8', fontSize: '12px' }}>
          ₹{d.value.toLocaleString('en-IN')} ({d.pct}%)
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: '700', color: 'white' }}>
          Portfolio Agent
        </h1>
        <p style={{ color: '#64748B', fontSize: '14px', marginTop: '4px' }}>
          AI monitors your holdings and alerts you when action is needed
        </p>
      </div>

      {/* Holdings Input */}
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ color: 'white', fontWeight: '600' }}>Your Holdings</h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {saved && (
              <span style={{ color: '#00D4AA', fontSize: '12px' }}>✅ Saved</span>
            )}
            <button
              onClick={saveHoldings}
              style={{
                display: 'flex', alignItems: 'center', gap: '5px',
                padding: '6px 12px', borderRadius: '6px',
                background: 'rgba(0,212,170,0.1)',
                border: '1px solid rgba(0,212,170,0.2)',
                color: '#00D4AA', cursor: 'pointer', fontSize: '12px'
              }}
            >
              <Save size={12} /> Save
            </button>
            <button
              onClick={clearHoldings}
              style={{
                padding: '6px 12px', borderRadius: '6px',
                background: 'rgba(255,75,110,0.1)',
                border: '1px solid rgba(255,75,110,0.2)',
                color: '#FF4B6E', cursor: 'pointer', fontSize: '12px'
              }}
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Table Header */}
        <div style={{
          display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto',
          gap: '10px', marginBottom: '8px', padding: '0 4px'
        }}>
          {['Stock Symbol', 'Shares', 'Buy Price (₹)', ''].map((h, i) => (
            <div key={i} style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase' }}>
              {h}
            </div>
          ))}
        </div>

        {/* Holdings Rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
          {holdings.map((holding, index) => (
            <div key={index} style={{
              display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto',
              gap: '10px', alignItems: 'center'
            }}>
              <input
                type="text"
                placeholder="e.g. RELIANCE"
                value={holding.symbol}
                onChange={e => updateHolding(index, 'symbol', e.target.value.toUpperCase())}
                style={{
                  background: '#1A1A2E',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px', padding: '10px 12px',
                  fontSize: '13px', color: 'white', outline: 'none',
                  width: '100%', boxSizing: 'border-box'
                }}
              />
              <input
                type="number"
                placeholder="100"
                value={holding.shares}
                onChange={e => updateHolding(index, 'shares', e.target.value)}
                style={{
                  background: '#1A1A2E',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px', padding: '10px 12px',
                  fontSize: '13px', color: 'white', outline: 'none',
                  width: '100%', boxSizing: 'border-box'
                }}
              />
              <input
                type="number"
                placeholder="1500"
                value={holding.buy_price}
                onChange={e => updateHolding(index, 'buy_price', e.target.value)}
                style={{
                  background: '#1A1A2E',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px', padding: '10px 12px',
                  fontSize: '13px', color: 'white', outline: 'none',
                  width: '100%', boxSizing: 'border-box'
                }}
              />
              <button
                onClick={() => removeHolding(index)}
                disabled={holdings.length === 1}
                style={{
                  padding: '10px', borderRadius: '8px',
                  background: 'rgba(255,75,110,0.1)',
                  border: '1px solid rgba(255,75,110,0.2)',
                  color: '#FF4B6E', cursor: 'pointer',
                  opacity: holdings.length === 1 ? 0.3 : 1
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={addHolding}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '10px 16px', borderRadius: '8px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#94A3B8', cursor: 'pointer', fontSize: '13px'
            }}
          >
            <Plus size={14} /> Add Stock
          </button>
          <button
            onClick={analyzePortfolio}
            disabled={loading}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '10px 24px', borderRadius: '8px',
              background: '#00D4AA', border: 'none',
              color: '#0A0A0F', cursor: 'pointer',
              fontSize: '13px', fontWeight: '600',
              opacity: loading ? 0.7 : 1
            }}
          >
            <RefreshCw size={14} />
            {loading ? 'Analyzing...' : 'Analyze Portfolio'}
          </button>
        </div>
      </div>

      {loading && <LoadingSpinner message="Running AI analysis on each holding..." />}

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

      {analysis && (
        <>
          {/* Portfolio Summary + Pie Chart */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>

            {/* Health + Metrics */}
            <div style={{
              ...card,
              border: `1px solid ${getHealthColor(analysis.health_score)}40`
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <h3 style={{ color: 'white', fontWeight: '600' }}>Portfolio Health</h3>
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    width: '72px', height: '72px', borderRadius: '50%',
                    background: `conic-gradient(${getHealthColor(analysis.health_score)} ${analysis.health_score * 3.6}deg, #2A2A45 0deg)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <div style={{
                      width: '52px', height: '52px', borderRadius: '50%',
                      background: '#12121A',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexDirection: 'column'
                    }}>
                      <div style={{
                        color: getHealthColor(analysis.health_score),
                        fontWeight: '700', fontSize: '16px',
                        fontFamily: 'JetBrains Mono, monospace'
                      }}>
                        {analysis.health_score}
                      </div>
                      <div style={{ color: '#475569', fontSize: '8px' }}>/ 100</div>
                    </div>
                  </div>
                </div>
              </div>

              <p style={{ color: '#94A3B8', fontSize: '13px', lineHeight: '1.6', marginBottom: '16px' }}>
                {analysis.portfolio_summary}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {[
                  { label: 'Invested', value: `₹${analysis.total_invested.toLocaleString('en-IN')}`, color: 'white' },
                  { label: 'Current', value: `₹${analysis.total_current.toLocaleString('en-IN')}`, color: analysis.total_current >= analysis.total_invested ? '#00D4AA' : '#FF4B6E' },
                  { label: 'P&L', value: `${analysis.total_pnl >= 0 ? '+' : ''}₹${Math.abs(analysis.total_pnl).toLocaleString('en-IN')}`, color: analysis.total_pnl >= 0 ? '#00D4AA' : '#FF4B6E' },
                  { label: 'Return', value: `${analysis.total_pnl_pct >= 0 ? '+' : ''}${analysis.total_pnl_pct}%`, color: analysis.total_pnl_pct >= 0 ? '#00D4AA' : '#FF4B6E' },
                ].map((m, i) => (
                  <div key={i} style={{ background: '#12121A', borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
                    <div style={{ color: '#475569', fontSize: '10px', marginBottom: '4px' }}>{m.label}</div>
                    <div style={{ color: m.color, fontWeight: '700', fontFamily: 'JetBrains Mono, monospace', fontSize: '13px' }}>
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Nifty Comparison */}
              {analysis.nifty_return !== undefined && (
                <div style={{
                  marginTop: '12px', padding: '10px 14px',
                  borderRadius: '8px',
                  background: analysis.total_pnl_pct >= analysis.nifty_return
                    ? 'rgba(0,212,170,0.08)' : 'rgba(255,75,110,0.08)',
                  border: `1px solid ${analysis.total_pnl_pct >= analysis.nifty_return
                    ? 'rgba(0,212,170,0.2)' : 'rgba(255,75,110,0.2)'}`
                }}>
                  <div style={{ color: '#475569', fontSize: '11px', marginBottom: '4px' }}>
                    vs Nifty 50 (same period)
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#94A3B8', fontSize: '13px' }}>
                      Your portfolio: <span style={{
                        color: analysis.total_pnl_pct >= 0 ? '#00D4AA' : '#FF4B6E',
                        fontWeight: '600'
                      }}>
                        {analysis.total_pnl_pct >= 0 ? '+' : ''}{analysis.total_pnl_pct}%
                      </span>
                    </span>
                    <span style={{ color: '#94A3B8', fontSize: '13px' }}>
                      Nifty 50: <span style={{ color: '#FFB347', fontWeight: '600' }}>
                        {analysis.nifty_return >= 0 ? '+' : ''}{analysis.nifty_return}%
                      </span>
                    </span>
                  </div>
                  <div style={{
                    color: analysis.total_pnl_pct >= analysis.nifty_return ? '#00D4AA' : '#FF4B6E',
                    fontSize: '12px', marginTop: '4px', fontWeight: '600'
                  }}>
                    {analysis.total_pnl_pct >= analysis.nifty_return
                      ? `✅ Outperforming Nifty by ${(analysis.total_pnl_pct - analysis.nifty_return).toFixed(2)}%`
                      : `❌ Underperforming Nifty by ${(analysis.nifty_return - analysis.total_pnl_pct).toFixed(2)}%`
                    }
                  </div>
                </div>
              )}
            </div>

            {/* Allocation Pie Chart */}
            <div style={card}>
              <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>
                Portfolio Allocation
              </h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={getPieData()}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {getPieData().map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomPieTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              {/* Sector Analysis */}
{analysis.sector_breakdown?.length > 0 && (
  <div style={card}>
    <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>
      Sector Concentration
    </h3>

    {analysis.concentration_warning && (
      <div style={{
        padding: '10px 14px', borderRadius: '8px', marginBottom: '16px',
        background: 'rgba(255,75,110,0.1)',
        border: '1px solid rgba(255,75,110,0.2)',
        color: '#FF4B6E', fontSize: '13px'
      }}>
        {analysis.concentration_warning}
      </div>
    )}

    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {analysis.sector_breakdown.map((sector, i) => (
        <div key={i}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: sector.warning ? '#FF4B6E' : 'white', fontSize: '13px', fontWeight: '500' }}>
                {sector.sector}
              </span>
              <span style={{ color: '#475569', fontSize: '11px' }}>
                ({sector.symbols.join(', ')})
              </span>
              {sector.warning && (
                <span style={{
                  fontSize: '10px', padding: '1px 6px', borderRadius: '4px',
                  background: 'rgba(255,75,110,0.1)', color: '#FF4B6E',
                  border: '1px solid rgba(255,75,110,0.2)'
                }}>
                  Over-concentrated
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <span style={{ color: '#475569', fontSize: '12px' }}>
                ₹{sector.value.toLocaleString('en-IN')}
              </span>
              <span style={{
                color: sector.warning ? '#FF4B6E' : '#00D4AA',
                fontWeight: '600', fontSize: '13px',
                fontFamily: 'JetBrains Mono, monospace', width: '40px', textAlign: 'right'
              }}>
                {sector.pct}%
              </span>
            </div>
          </div>
          <div style={{ height: '6px', background: '#2A2A45', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${sector.pct}%`,
              background: sector.warning ? '#FF4B6E' : COLORS[i % COLORS.length],
              borderRadius: '999px',
              transition: 'width 1s ease'
            }} />
          </div>
        </div>
      ))}
    </div>
  </div>
)}

              {/* Legend */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                {getPieData().map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: item.color }} />
                      <span style={{ color: '#94A3B8', fontSize: '12px' }}>{item.name}</span>
                    </div>
                    <span style={{ color: 'white', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace' }}>
                      {item.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Individual Holdings */}
          <div style={card}>
            <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>
              Holdings Analysis
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {analysis.holdings.map((holding, i) => (
                <div key={i} style={{
                  padding: '16px', borderRadius: '10px',
                  background: '#12121A',
                  border: `1px solid ${getUrgencyColor(holding.urgency)}20`
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: '10px', height: '10px', borderRadius: '2px',
                          background: COLORS[i % COLORS.length]
                        }} />
                        <span style={{ color: 'white', fontWeight: '700', fontSize: '16px' }}>
                          {holding.symbol}
                        </span>
                        <span style={{
                          padding: '3px 10px', borderRadius: '6px',
                          fontSize: '11px', fontWeight: '600',
                          background: `${getUrgencyColor(holding.urgency)}15`,
                          color: getUrgencyColor(holding.urgency),
                          border: `1px solid ${getUrgencyColor(holding.urgency)}30`
                        }}>
                          {holding.action}
                        </span>
                      </div>
                      <div style={{ color: '#475569', fontSize: '12px', marginTop: '2px' }}>
                        {holding.company}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{
                        color: 'white', fontFamily: 'JetBrains Mono, monospace',
                        fontWeight: '600', fontSize: '18px'
                      }}>
                        ₹{holding.current_price}
                      </div>
                      <div style={{
                        color: holding.pnl >= 0 ? '#00D4AA' : '#FF4B6E',
                        fontSize: '13px', marginTop: '2px',
                        display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end'
                      }}>
                        {holding.pnl >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {holding.pnl >= 0 ? '+' : ''}₹{Math.abs(holding.pnl).toLocaleString('en-IN')} ({holding.pnl_pct >= 0 ? '+' : ''}{holding.pnl_pct}%)
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginBottom: '10px' }}>
                    {[
                      { label: 'Shares', value: holding.shares },
                      { label: 'Buy Price', value: `₹${holding.buy_price}` },
                      { label: 'Current', value: `₹${holding.current_price}` },
                      { label: 'RSI', value: holding.rsi },
                      { label: 'ML Signal', value: `${holding.ml_signal} ${holding.ml_confidence}%` },
                    ].map((m, j) => (
                      <div key={j} style={{
                        background: '#1A1A2E', borderRadius: '6px',
                        padding: '8px', textAlign: 'center'
                      }}>
                        <div style={{ color: '#475569', fontSize: '10px', marginBottom: '3px' }}>{m.label}</div>
                        <div style={{ color: '#E2E8F0', fontSize: '12px', fontWeight: '500' }}>{m.value}</div>
                      </div>
                    ))}
                  </div>

                  {holding.reasons.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {holding.reasons.map((reason, j) => (
                        <div key={j} style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          color: '#94A3B8', fontSize: '12px'
                        }}>
                          <AlertCircle size={12} style={{ color: getUrgencyColor(holding.urgency), flexShrink: 0 }} />
                          {reason}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Alerts sent */}
          {analysis.alerts_sent?.length > 0 && (
            <div style={{
              padding: '12px 16px', borderRadius: '8px',
              background: 'rgba(255,179,71,0.05)',
              border: '1px solid rgba(255,179,71,0.2)',
              display: 'flex', alignItems: 'center', gap: '8px'
            }}>
              <AlertCircle size={14} style={{ color: '#FFB347' }} />
              <span style={{ color: '#FFB347', fontSize: '13px' }}>
                Telegram alerts sent for: {analysis.alerts_sent.join(', ')}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}