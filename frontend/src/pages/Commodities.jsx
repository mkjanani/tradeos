import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, RefreshCw, AlertCircle, ChevronRight } from 'lucide-react';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import TradingChart from '../components/Charts/TradingChart';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import axios from 'axios';

const BASE_URL = 'http://localhost:8000';

const COMMODITY_CONFIG = [
  { key: 'GOLD', name: 'Gold', emoji: '🥇', color: '#FFB347' },
  { key: 'SILVER', name: 'Silver', emoji: '🥈', color: '#94A3B8' },
  { key: 'CRUDEOIL', name: 'Crude Oil', emoji: '🛢️', color: '#FF4B6E' },
  { key: 'NATURALGAS', name: 'Natural Gas', emoji: '⚡', color: '#4FC3F7' },
  { key: 'COPPER', name: 'Copper', emoji: '🔶', color: '#F97316' },
];

export default function Commodities() {
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [intelligence, setIntelligence] = useState(null);
  const [intelLoading, setIntelLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('setup');

  const card = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '20px'
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const fetchOverview = async () => {
    setOverviewLoading(true);
    try {
      const response = await axios.get(`${BASE_URL}/api/commodities`);
      setOverview(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setOverviewLoading(false);
    }
  };

  const loadIntelligence = async (commodity) => {
    setSelected(commodity);
    setIntelligence(null);
    setIntelLoading(true);
    setActiveTab('setup');
    try {
      const response = await axios.get(
        `${BASE_URL}/api/commodities/intelligence/${commodity.key}`
      );
      setIntelligence(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIntelLoading(false);
    }
  };

  const getBiasColor = (bias) => {
    if (bias === 'BULLISH') return '#00D4AA';
    if (bias === 'BEARISH') return '#FF4B6E';
    return '#FFB347';
  };

  const getImpactColor = (impact) => {
    if (impact === 'VERY HIGH') return '#FF4B6E';
    if (impact === 'HIGH') return '#FFB347';
    return '#94A3B8';
  };

  const getCorrelationColor = (coef) => {
    if (coef > 0.5) return '#00D4AA';
    if (coef < -0.5) return '#FF4B6E';
    return '#FFB347';
  };

  const overviewMap = {};
  overview?.commodities?.forEach(c => {
    const key = {
      'GC=F': 'GOLD', 'SI=F': 'SILVER', 'CL=F': 'CRUDEOIL',
      'NG=F': 'NATURALGAS', 'HG=F': 'COPPER'
    }[c.symbol];
    if (key) overviewMap[key] = c;
  });

  return (
    <div style={{ display: 'flex', gap: '24px', height: '100%' }}>

      {/* Left Panel — Commodity List */}
      <div style={{
        width: '220px', flexShrink: 0,
        display: 'flex', flexDirection: 'column', gap: '8px'
      }}>
        <h2 style={{ color: 'white', fontWeight: '600', fontSize: '16px', marginBottom: '4px' }}>
          Commodities
        </h2>
        <p style={{ color: '#475569', fontSize: '12px', marginBottom: '8px' }}>
          Select for full trade intelligence
        </p>

        {COMMODITY_CONFIG.map(commodity => {
          const ov = overviewMap[commodity.key];
          return (
            <button
              key={commodity.key}
              onClick={() => loadIntelligence(commodity)}
              style={{
                textAlign: 'left', padding: '14px',
                borderRadius: '10px', cursor: 'pointer',
                transition: 'all 0.15s',
                background: selected?.key === commodity.key
                  ? `${commodity.color}15` : 'rgba(255,255,255,0.03)',
                border: selected?.key === commodity.key
                  ? `1px solid ${commodity.color}40` : '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '20px' }}>{commodity.emoji}</span>
                  <div>
                    <div style={{ color: 'white', fontSize: '13px', fontWeight: '500' }}>
                      {commodity.name}
                    </div>
                    {ov && (
                      <div style={{
                        color: ov.change_1d >= 0 ? '#00D4AA' : '#FF4B6E',
                        fontSize: '11px', fontFamily: 'JetBrains Mono, monospace'
                      }}>
                        {ov.change_1d >= 0 ? '+' : ''}{ov.change_1d}% today
                      </div>
                    )}
                  </div>
                </div>
                <ChevronRight size={14} style={{ color: '#475569' }} />
              </div>

              {ov && (
                <div style={{ marginTop: '8px' }}>
                  <div style={{
                    color: 'white', fontSize: '13px',
                    fontFamily: 'JetBrains Mono, monospace', fontWeight: '600'
                  }}>
                    ${ov.current_price}
                  </div>
                  {ov.inr_price && (
                    <div style={{ color: '#FFB347', fontSize: '11px', fontFamily: 'JetBrains Mono, monospace' }}>
                      ₹{ov.inr_price.toLocaleString('en-IN')}
                    </div>
                  )}
                  {/* Sparkline */}
                  {ov.chart_data?.length > 0 && (
                    <div style={{ height: '30px', marginTop: '6px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={ov.chart_data.slice(-20)}>
                          <Line
                            type="monotone" dataKey="price"
                            stroke={ov.change_1m >= 0 ? '#00D4AA' : '#FF4B6E'}
                            dot={false} strokeWidth={1.5}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              )}
            </button>
          );
        })}

        {/* AI Commentary */}
        {overview?.commentary && (
          <div style={{
            marginTop: '8px', padding: '12px', borderRadius: '10px',
            background: 'rgba(0,212,170,0.05)',
            border: '1px solid rgba(0,212,170,0.15)'
          }}>
            <div style={{ color: '#00D4AA', fontSize: '11px', fontWeight: '600', marginBottom: '6px' }}>
              AI Market Commentary
            </div>
            <p style={{ color: '#94A3B8', fontSize: '11px', lineHeight: '1.5' }}>
              {overview.commentary}
            </p>
          </div>
        )}
      </div>

      {/* Right Panel — Intelligence */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {!selected && (
          <div style={{
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            height: '400px', textAlign: 'center'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🛢️</div>
            <h3 style={{ color: 'white', fontWeight: '500', marginBottom: '8px' }}>
              Select a Commodity
            </h3>
            <p style={{ color: '#475569', fontSize: '14px', maxWidth: '280px' }}>
              Get full trade intelligence — entry/exit levels, MCX specs, correlations, global events
            </p>
          </div>
        )}

        {intelLoading && (
          <LoadingSpinner message={`Loading ${selected?.name} intelligence...`} />
        )}

        {intelligence && !intelLoading && (
          <>
            {/* Header */}
            <div style={card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                    <span style={{ fontSize: '28px' }}>{selected.emoji}</span>
                    <h2 style={{ color: 'white', fontWeight: '700', fontSize: '22px' }}>
                      {intelligence.name}
                    </h2>
                    <div style={{
                      padding: '4px 14px', borderRadius: '8px', fontWeight: '700',
                      background: `${getBiasColor(intelligence.bias)}15`,
                      color: getBiasColor(intelligence.bias),
                      border: `1px solid ${getBiasColor(intelligence.bias)}30`,
                      fontSize: '13px'
                    }}>
                      {intelligence.bias}
                    </div>
                  </div>
                  <div style={{ color: '#475569', fontSize: '12px' }}>
                    USD/INR: ₹{intelligence.usd_inr} | RSI: {intelligence.rsi} | ATR: {intelligence.atr}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '28px', fontWeight: '700', color: 'white', fontFamily: 'JetBrains Mono, monospace' }}>
                    ${intelligence.current_price_usd}
                  </div>
                  <div style={{ color: '#FFB347', fontSize: '16px', fontFamily: 'JetBrains Mono, monospace', marginTop: '2px' }}>
                    ₹{intelligence.mcx_price?.toLocaleString('en-IN')} {intelligence.mcx_unit_label}
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: '4px', background: '#12121A', padding: '4px', borderRadius: '10px', width: 'fit-content' }}>
              {[
                { key: 'setup', label: '📊 Trade Setup' },
                { key: 'mcx', label: '🏭 MCX Specs' },
                { key: 'correlations', label: '🔗 Correlations' },
                { key: 'events', label: '📅 Events' },
                { key: 'chart', label: '📈 Chart' },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  style={{
                    padding: '8px 16px', borderRadius: '8px',
                    fontSize: '13px', fontWeight: '500', cursor: 'pointer',
                    border: 'none', transition: 'all 0.15s',
                    background: activeTab === tab.key ? '#00D4AA' : 'transparent',
                    color: activeTab === tab.key ? '#0A0A0F' : '#64748B',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab: Trade Setup */}
            {activeTab === 'setup' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                {/* Signal Strength */}
                <div style={card}>
                  <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                    Signal Strength
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{
                      padding: '12px', borderRadius: '8px',
                      background: 'rgba(0,212,170,0.08)',
                      border: '1px solid rgba(0,212,170,0.2)'
                    }}>
                      <div style={{ color: '#00D4AA', fontSize: '11px', marginBottom: '4px' }}>
                        Bullish Signals
                      </div>
                      <div style={{ fontSize: '24px', fontWeight: '700', color: '#00D4AA' }}>
                        {intelligence.trade_setup.bullish_signals}/5
                      </div>
                    </div>
                    <div style={{
                      padding: '12px', borderRadius: '8px',
                      background: 'rgba(255,75,110,0.08)',
                      border: '1px solid rgba(255,75,110,0.2)'
                    }}>
                      <div style={{ color: '#FF4B6E', fontSize: '11px', marginBottom: '4px' }}>
                        Bearish Signals
                      </div>
                      <div style={{ fontSize: '24px', fontWeight: '700', color: '#FF4B6E' }}>
                        {intelligence.trade_setup.bearish_signals}/5
                      </div>
                    </div>
                  </div>
                </div>

                {/* Entry/Exit Levels */}
                <div style={card}>
                  <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '16px' }}>
                    Trade Setup — USD Prices (MCX estimate in brackets)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      { label: 'Entry Zone', value: intelligence.trade_setup.entry, color: 'white', desc: 'Enter at market or limit' },
                      { label: 'Stop Loss', value: intelligence.trade_setup.stop_loss, color: '#FF4B6E', desc: 'Exit if breached — no questions asked' },
                      { label: 'Target 1', value: intelligence.trade_setup.target_1, color: '#00D4AA', desc: 'Book 50% profits here' },
                      { label: 'Target 2', value: intelligence.trade_setup.target_2, color: '#00D4AA', desc: 'Trail stop to entry, hold remaining' },
                      { label: 'Target 3', value: intelligence.trade_setup.target_3, color: '#00D4AA', desc: 'Full exit — extended target' },
                    ].map((level, i) => (
                      <div key={i} style={{
                        display: 'flex', justifyContent: 'space-between',
                        alignItems: 'center', padding: '12px 14px',
                        borderRadius: '8px', background: '#12121A'
                      }}>
                        <div>
                          <div style={{ color: '#475569', fontSize: '11px', marginBottom: '2px' }}>
                            {level.label}
                          </div>
                          <div style={{ color: '#64748B', fontSize: '11px' }}>{level.desc}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{
                            color: level.color, fontWeight: '700',
                            fontFamily: 'JetBrains Mono, monospace', fontSize: '16px'
                          }}>
                            ${level.value}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Risk Reward */}
                  <div style={{
                    marginTop: '16px', padding: '12px 14px', borderRadius: '8px',
                    background: intelligence.trade_setup.rr_ratio >= 1.5
                      ? 'rgba(0,212,170,0.08)' : 'rgba(255,179,71,0.08)',
                    border: `1px solid ${intelligence.trade_setup.rr_ratio >= 1.5
                      ? 'rgba(0,212,170,0.2)' : 'rgba(255,179,71,0.2)'}`
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#94A3B8', fontSize: '13px' }}>Risk/Reward Ratio</span>
                      <span style={{
                        color: intelligence.trade_setup.rr_ratio >= 1.5 ? '#00D4AA' : '#FFB347',
                        fontWeight: '700', fontSize: '16px', fontFamily: 'JetBrains Mono, monospace'
                      }}>
                        1:{intelligence.trade_setup.rr_ratio}
                      </span>
                    </div>
                    <div style={{
                      color: intelligence.trade_setup.rr_ratio >= 1.5 ? '#00D4AA' : '#FFB347',
                      fontSize: '12px', marginTop: '4px'
                    }}>
                      {intelligence.trade_setup.rr_ratio >= 2 ? '✅ Excellent setup' :
                       intelligence.trade_setup.rr_ratio >= 1.5 ? '✅ Good setup' :
                       '⚠️ Marginal — wait for better entry'}
                    </div>
                  </div>
                </div>

                {/* Support & Resistance */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div style={card}>
                    <div style={{ color: '#FF4B6E', fontSize: '12px', marginBottom: '8px' }}>🔴 Resistance Levels</div>
                    {(intelligence.support_resistance?.resistance || []).map((level, i) => (
                      <div key={i} style={{
                        padding: '6px 10px', borderRadius: '6px', marginBottom: '6px',
                        background: 'rgba(255,75,110,0.08)',
                        border: '1px solid rgba(255,75,110,0.2)',
                        color: '#FF4B6E', fontFamily: 'JetBrains Mono, monospace', fontSize: '13px'
                      }}>
                        ${level}
                      </div>
                    ))}
                  </div>
                  <div style={card}>
                    <div style={{ color: '#00D4AA', fontSize: '12px', marginBottom: '8px' }}>🟢 Support Levels</div>
                    {(intelligence.support_resistance?.support || []).map((level, i) => (
                      <div key={i} style={{
                        padding: '6px 10px', borderRadius: '6px', marginBottom: '6px',
                        background: 'rgba(0,212,170,0.08)',
                        border: '1px solid rgba(0,212,170,0.2)',
                        color: '#00D4AA', fontFamily: 'JetBrains Mono, monospace', fontSize: '13px'
                      }}>
                        ${level}
                      </div>
                    ))}
                  </div>
                </div>

                {/* AI Commentary */}
                <div style={card}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                    <div style={{
                      width: '28px', height: '28px', borderRadius: '8px',
                      background: 'rgba(0,212,170,0.2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: '#00D4AA', fontSize: '11px', fontWeight: '700'
                    }}>AI</div>
                    <h3 style={{ color: 'white', fontWeight: '600' }}>Trade Analysis</h3>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {intelligence.ai_commentary?.split('\n\n').map((para, i) => (
                      <p key={i} style={{ color: '#CBD5E1', fontSize: '14px', lineHeight: '1.7', margin: 0 }}>
                        {para}
                      </p>
                    ))}
                  </div>
                </div>

                {/* Key Drivers */}
                <div style={card}>
                  <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '12px' }}>
                    🎯 What Moves {intelligence.name}
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                    {intelligence.key_drivers?.map((driver, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'flex-start', gap: '8px',
                        padding: '8px 12px', background: '#12121A', borderRadius: '6px'
                      }}>
                        <span style={{ color: '#00D4AA', fontSize: '12px', flexShrink: 0 }}>→</span>
                        <span style={{ color: '#94A3B8', fontSize: '13px' }}>{driver}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{
                    padding: '10px 12px', borderRadius: '8px',
                    background: 'rgba(167,139,250,0.08)',
                    border: '1px solid rgba(167,139,250,0.2)'
                  }}>
                    <div style={{ color: '#A78BFA', fontSize: '11px', marginBottom: '4px' }}>
                      📅 Seasonal Pattern
                    </div>
                    <div style={{ color: '#CBD5E1', fontSize: '13px' }}>
                      {intelligence.seasonal_pattern}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab: MCX Specs */}
            {activeTab === 'mcx' && (
              <div style={card}>
                <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '20px' }}>
                  🏭 MCX Contract Specifications
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: '20px' }}>
                  {[
                    { label: 'Lot Size', value: `${intelligence.mcx_specs.lot_size} ${intelligence.mcx_specs.unit}` },
                    { label: 'Tick Size', value: `₹${intelligence.mcx_specs.tick_size}` },
                    { label: 'Lot Value', value: `₹${intelligence.mcx_specs.lot_value?.toLocaleString('en-IN')}` },
                    { label: 'Margin Required', value: `₹${intelligence.mcx_specs.margin_required?.toLocaleString('en-IN')}` },
                    { label: 'Margin %', value: `${intelligence.mcx_specs.margin_pct}% of lot value` },
                    { label: 'USD/INR Rate', value: `₹${intelligence.usd_inr}` },
                  ].map((spec, i) => (
                    <div key={i} style={{ padding: '14px', borderRadius: '8px', background: '#12121A' }}>
                      <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>{spec.label}</div>
                      <div style={{ color: 'white', fontFamily: 'JetBrains Mono, monospace', fontWeight: '600', fontSize: '16px' }}>
                        {spec.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* MCX Price Breakdown */}
                <div style={{
                  padding: '16px', borderRadius: '10px',
                  background: 'rgba(255,179,71,0.08)',
                  border: '1px solid rgba(255,179,71,0.2)',
                  marginBottom: '16px'
                }}>
                  <div style={{ color: '#FFB347', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>
                    📊 Estimated MCX Price Calculation
                  </div>
                  <div style={{ color: '#94A3B8', fontSize: '13px', lineHeight: '1.8' }}>
                    International Price: <span style={{ color: 'white', fontFamily: 'JetBrains Mono, monospace' }}>${intelligence.current_price_usd}</span><br/>
                    USD/INR Rate: <span style={{ color: 'white', fontFamily: 'JetBrains Mono, monospace' }}>₹{intelligence.usd_inr}</span><br/>
                    MCX Estimated Price: <span style={{ color: '#FFB347', fontFamily: 'JetBrains Mono, monospace', fontWeight: '700', fontSize: '16px' }}>₹{intelligence.mcx_price?.toLocaleString('en-IN')} {intelligence.mcx_unit_label}</span>
                  </div>
                </div>

                {/* Position Sizing */}
                <div style={{ padding: '16px', borderRadius: '10px', background: '#12121A' }}>
                  <div style={{ color: 'white', fontSize: '13px', fontWeight: '600', marginBottom: '12px' }}>
                    💰 Position Sizing Guide
                  </div>
                  {[50000, 100000, 200000, 500000].map(capital => {
                    const lots = Math.floor(capital * 0.1 / (intelligence.mcx_specs.margin_required || 1));
                    return (
                      <div key={capital} style={{
                        display: 'flex', justifyContent: 'space-between',
                        padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.05)'
                      }}>
                        <span style={{ color: '#475569', fontSize: '13px' }}>
                          Capital: ₹{capital.toLocaleString('en-IN')}
                        </span>
                        <span style={{ color: lots > 0 ? '#00D4AA' : '#FF4B6E', fontSize: '13px', fontFamily: 'JetBrains Mono, monospace' }}>
                          {lots > 0 ? `${lots} lot${lots > 1 ? 's' : ''} (10% risk)` : 'Insufficient capital'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab: Correlations */}
            {activeTab === 'correlations' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={card}>
                  <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '8px' }}>
                    🔗 Correlation Intelligence
                  </h3>
                  <p style={{ color: '#475569', fontSize: '13px', marginBottom: '16px' }}>
                    How {intelligence.name} moves relative to other assets. Correlation ranges from -1 (perfect inverse) to +1 (perfect positive).
                  </p>

                  {intelligence.correlations?.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {intelligence.correlations.map((corr, i) => (
                        <div key={i} style={{
                          padding: '16px', borderRadius: '10px', background: '#12121A'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                            <div>
                              <div style={{ color: 'white', fontWeight: '600', fontSize: '14px' }}>
                                {corr.name}
                              </div>
                              <div style={{
                                color: corr.change >= 0 ? '#00D4AA' : '#FF4B6E',
                                fontSize: '12px', marginTop: '2px', fontFamily: 'JetBrains Mono, monospace'
                              }}>
                                {corr.current} ({corr.change >= 0 ? '+' : ''}{corr.change}% today)
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{
                                fontSize: '22px', fontWeight: '700',
                                color: getCorrelationColor(corr.correlation),
                                fontFamily: 'JetBrains Mono, monospace'
                              }}>
                                {corr.correlation > 0 ? '+' : ''}{corr.correlation}
                              </div>
                              <div style={{
                                fontSize: '11px',
                                color: corr.relationship === 'Inverse' ? '#FF4B6E'
                                  : corr.relationship === 'Positive' ? '#00D4AA' : '#FFB347'
                              }}>
                                {corr.relationship}
                              </div>
                            </div>
                          </div>

                          {/* Correlation bar */}
                          <div style={{ position: 'relative', height: '6px', background: '#2A2A45', borderRadius: '999px' }}>
                            <div style={{
                              position: 'absolute',
                              left: '50%',
                              width: `${Math.abs(corr.correlation) * 50}%`,
                              height: '100%',
                              background: getCorrelationColor(corr.correlation),
                              borderRadius: '999px',
                              transform: corr.correlation < 0 ? 'translateX(-100%)' : 'none'
                            }} />
                            <div style={{
                              position: 'absolute', left: '50%',
                              width: '2px', height: '100%', background: '#475569'
                            }} />
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                            <span style={{ color: '#475569', fontSize: '10px' }}>-1 (Inverse)</span>
                            <span style={{ color: '#475569', fontSize: '10px' }}>0</span>
                            <span style={{ color: '#475569', fontSize: '10px' }}>+1 (Positive)</span>
                          </div>

                          <div style={{ color: '#64748B', fontSize: '12px', marginTop: '8px' }}>
                            {corr.relationship === 'Inverse'
                              ? `When ${corr.name} rises, ${intelligence.name} tends to fall`
                              : corr.relationship === 'Positive'
                              ? `When ${corr.name} rises, ${intelligence.name} tends to rise too`
                              : `${corr.name} and ${intelligence.name} move independently`
                            }
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ color: '#475569', fontSize: '13px', textAlign: 'center', padding: '20px' }}>
                      Correlation data unavailable
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab: Global Events */}
            {activeTab === 'events' && (
              <div style={card}>
                <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '8px' }}>
                  📅 Global Events Affecting {intelligence.name}
                </h3>
                <p style={{ color: '#475569', fontSize: '13px', marginBottom: '16px' }}>
                  These events historically cause significant price movements. Plan your positions around them.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {intelligence.global_events?.map((event, i) => (
                    <div key={i} style={{
                      padding: '14px 16px', borderRadius: '10px', background: '#12121A',
                      border: `1px solid ${getImpactColor(event.impact)}20`
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                        <div style={{ color: 'white', fontWeight: '600', fontSize: '14px' }}>
                          {event.event}
                        </div>
                        <div style={{
                          padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '600',
                          background: `${getImpactColor(event.impact)}15`,
                          color: getImpactColor(event.impact),
                          border: `1px solid ${getImpactColor(event.impact)}30`
                        }}>
                          {event.impact} IMPACT
                        </div>
                      </div>
                      <div style={{ color: '#475569', fontSize: '12px', marginBottom: '4px' }}>
                        📅 Next: {event.next}
                      </div>
                      <div style={{ color: '#94A3B8', fontSize: '13px' }}>
                        → {event.direction}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{
                  marginTop: '16px', padding: '12px 14px', borderRadius: '8px',
                  background: 'rgba(255,75,110,0.08)',
                  border: '1px solid rgba(255,75,110,0.2)'
                }}>
                  <AlertCircle size={14} style={{ color: '#FF4B6E', display: 'inline', marginRight: '6px' }} />
                  <span style={{ color: '#FF4B6E', fontSize: '12px' }}>
                    Avoid holding large positions 24 hours before VERY HIGH impact events. Volatility spikes dramatically.
                  </span>
                </div>
              </div>
            )}

            {/* Tab: Chart */}
            {activeTab === 'chart' && intelligence.chart_data?.length > 0 && (
              <div style={card}>
                <TradingChart
                  chartData={intelligence.chart_data}
                  symbol={intelligence.name}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}