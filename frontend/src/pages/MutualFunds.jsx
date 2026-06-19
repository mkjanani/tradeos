import React, { useState } from 'react';
import { Search, TrendingUp, TrendingDown } from 'lucide-react';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import axios from 'axios';

const BASE_URL = 'http://localhost:8000';

export default function MutualFunds() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedFund, setSelectedFund] = useState(null);
  const [fundData, setFundData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sipAmount, setSipAmount] = useState(10000);
  const [sipYears, setSipYears] = useState(10);
  const [compareMode, setCompareMode] = useState(false);
  const [compareFund, setCompareFund] = useState(null);
  const [compareFundData, setCompareFundData] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);

  const card = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '20px'
  };

  const searchFunds = async () => {
    if (!searchTerm.trim()) return;
    setSearching(true);
    try {
      const response = await axios.get(
        `${BASE_URL}/api/mutualfunds/search?q=${searchTerm}`
      );
      setSearchResults(response.data.funds);
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const loadFund = async (fund) => {
    setSelectedFund(fund);
    setLoading(true);
    setFundData(null);
    try {
      const response = await axios.get(
        `${BASE_URL}/api/mutualfunds/${fund.schemeCode}`
      );
      setFundData(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  const loadCompareFund = async (fund) => {
  setCompareFund(fund);
  setCompareLoading(true);
  setCompareFundData(null);
  try {
    const response = await axios.get(
      `${BASE_URL}/api/mutualfunds/${fund.schemeCode}`
    );
    setCompareFundData(response.data);
  } catch (err) {
    console.error(err);
  } finally {
    setCompareLoading(false);
  }
};

  const calculateCustomSIP = () => {
    if (!fundData) return null;
    const expectedReturn = Math.max(fundData.returns['1y'], 8);
    const monthlyRate = expectedReturn / 12 / 100;
    const months = sipYears * 12;
    if (monthlyRate === 0) return sipAmount * months;
    const fv = sipAmount * (
      ((1 + monthlyRate) ** months - 1) / monthlyRate
    ) * (1 + monthlyRate);
    return Math.round(fv);
  };

  const getReturnColor = (val) => val >= 0 ? '#00D4AA' : '#FF4B6E';

  return (
    <div style={{ display: 'flex', gap: '24px', height: '100%' }}>

      {/* Left Panel — Search */}
      <div style={{
        width: '280px', flexShrink: 0,
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '12px', overflow: 'hidden',
        display: 'flex', flexDirection: 'column'
      }}>
        <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <h2 style={{ color: 'white', fontWeight: '600', marginBottom: '12px' }}>
            Mutual Fund Search
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="Search funds..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && searchFunds()}
              style={{
                flex: 1, background: '#1A1A2E',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px', padding: '8px 12px',
                fontSize: '13px', color: 'white', outline: 'none'
              }}
            />
            <button
              onClick={searchFunds}
              style={{
                padding: '8px 12px', borderRadius: '8px',
                background: '#00D4AA', border: 'none',
                color: '#0A0A0F', cursor: 'pointer'
              }}
            >
              <Search size={14} />
            </button>
          </div>
          <div style={{ color: '#475569', fontSize: '11px', marginTop: '8px' }}>
            Try: "HDFC", "SBI", "Axis", "Mirae", "Parag Parikh"
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
          {searching && (
            <div style={{ color: '#475569', fontSize: '13px', padding: '16px', textAlign: 'center' }}>
              Searching...
            </div>
          )}
          {searchResults.map((fund, i) => (
            <button
              key={i}
              onClick={() => {
  if (compareMode && fundData) {
    loadCompareFund(fund);
  } else {
    loadFund(fund);
  }
}}
              style={{
                width: '100%', textAlign: 'left',
                padding: '10px 12px', borderRadius: '8px',
                marginBottom: '2px', cursor: 'pointer',
                border: selectedFund?.schemeCode === fund.schemeCode
                  ? '1px solid rgba(0,212,170,0.3)'
                  : '1px solid transparent',
                background: selectedFund?.schemeCode === fund.schemeCode
                  ? 'rgba(0,212,170,0.08)' : 'transparent',
              }}
            >
              <div style={{ color: 'white', fontSize: '12px', fontWeight: '500', lineHeight: '1.4' }}>
                {fund.schemeName}
              </div>
              <div style={{ color: '#475569', fontSize: '10px', marginTop: '2px' }}>
                Code: {fund.schemeCode}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right Panel — Fund Analysis */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {!selectedFund && (
          <div style={{
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            height: '400px', textAlign: 'center'
          }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '16px',
              background: 'rgba(0,212,170,0.1)',
              border: '1px solid rgba(0,212,170,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: '16px'
            }}>
              <TrendingUp size={28} style={{ color: '#00D4AA' }} />
            </div>
            <h3 style={{ color: 'white', fontWeight: '500', marginBottom: '8px' }}>
              Search & Select a Fund
            </h3>
            <p style={{ color: '#475569', fontSize: '14px', maxWidth: '280px' }}>
              Search by fund house or fund name to get AI-powered analysis
            </p>
          </div>
        )}

        {loading && <LoadingSpinner message="Fetching fund data and generating analysis..." />}

        {fundData && !loading && (
          <>
            {/* Fund Header */}
            <div style={card}>
              <h2 style={{ color: 'white', fontWeight: '700', fontSize: '18px', marginBottom: '4px' }}>
                {fundData.name}
              </h2>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: '11px', background: '#1A1A2E',
                  color: '#94A3B8', padding: '3px 8px', borderRadius: '4px'
                }}>
                  {fundData.fund_house}
                </span>
                <span style={{
                  fontSize: '11px', background: '#1A1A2E',
                  color: '#94A3B8', padding: '3px 8px', borderRadius: '4px'
                }}>
                  {fundData.category}
                </span>
                <span style={{
                  fontSize: '11px',
                  background: fundData.beats_benchmark
                    ? 'rgba(0,212,170,0.1)' : 'rgba(255,75,110,0.1)',
                  color: fundData.beats_benchmark ? '#00D4AA' : '#FF4B6E',
                  padding: '3px 8px', borderRadius: '4px',
                  border: `1px solid ${fundData.beats_benchmark
                    ? 'rgba(0,212,170,0.2)' : 'rgba(255,75,110,0.2)'}`
                }}>
                  {fundData.beats_benchmark ? '✅ Beats Nifty 50' : '❌ Underperforms Nifty 50'}
                </span>
              </div>
              <div style={{ fontSize: '32px', fontWeight: '700', color: 'white', fontFamily: 'JetBrains Mono, monospace' }}>
                ₹{fundData.current_nav}
              </div>
            </div>

            {/* Compare Toggle */}
{fundData && (
  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
    <button
      onClick={() => {
        setCompareMode(!compareMode);
        if (!compareMode) {
          setCompareFund(null);
          setCompareFundData(null);
        }
      }}
      style={{
        padding: '8px 16px', borderRadius: '8px',
        background: compareMode ? 'rgba(167,139,250,0.15)' : 'rgba(255,255,255,0.05)',
        border: compareMode ? '1px solid rgba(167,139,250,0.3)' : '1px solid rgba(255,255,255,0.1)',
        color: compareMode ? '#A78BFA' : '#94A3B8',
        cursor: 'pointer', fontSize: '13px', fontWeight: '500'
      }}
    >
      {compareMode ? '✅ Compare Mode ON' : '⚖️ Compare with Another Fund'}
    </button>
    {compareMode && compareFund && compareLoading && (
  <div style={{
    padding: '12px 16px', borderRadius: '8px',
    background: 'rgba(167,139,250,0.1)',
    border: '1px solid rgba(167,139,250,0.2)',
    color: '#A78BFA', fontSize: '13px',
    display: 'flex', alignItems: 'center', gap: '8px'
  }}>
    <div style={{
      width: '14px', height: '14px', borderRadius: '50%',
      border: '2px solid #A78BFA',
      borderTopColor: 'transparent',
      animation: 'spin 0.8s linear infinite'
    }} />
    Loading {compareFund.schemeName?.slice(0, 40)}... for comparison
  </div>
)}

{compareMode && !compareFund && fundData && (
  <div style={{
    padding: '12px 16px', borderRadius: '8px',
    background: 'rgba(167,139,250,0.08)',
    border: '1px solid rgba(167,139,250,0.2)',
    color: '#A78BFA', fontSize: '13px',
    display: 'flex', alignItems: 'center', gap: '8px'
  }}>
    👆 Now click any fund from the sidebar to compare
  </div>
)}
  </div>
)}

            {/* Returns */}
            {/* Returns — Single or Comparison */}
{!compareMode || !compareFundData ? (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
    {[
      { label: '1 Month', value: fundData.returns['1m'] },
      { label: '3 Months', value: fundData.returns['3m'] },
      { label: '6 Months', value: fundData.returns['6m'] },
      { label: '1 Year', value: fundData.returns['1y'] },
    ].map((r, i) => (
      <div key={i} style={card}>
        <div style={{ color: '#475569', fontSize: '11px', marginBottom: '8px' }}>{r.label}</div>
        <div style={{
          fontSize: '22px', fontWeight: '700',
          color: getReturnColor(r.value),
          fontFamily: 'JetBrains Mono, monospace'
        }}>
          {r.value >= 0 ? '+' : ''}{r.value}%
        </div>
      </div>
    ))}
  </div>
) : (
  /* Comparison Table */
  <div style={card}>
    <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>
      ⚖️ Side by Side Comparison
    </h3>
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
      <thead>
        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <th style={{ padding: '10px', textAlign: 'left', color: '#475569', fontWeight: '500' }}>Metric</th>
          <th style={{ padding: '10px', textAlign: 'center', color: '#00D4AA', fontWeight: '600', maxWidth: '180px' }}>
            {fundData.name.slice(0, 30)}...
          </th>
          <th style={{ padding: '10px', textAlign: 'center', color: '#A78BFA', fontWeight: '600', maxWidth: '180px' }}>
            {compareFundData.name.slice(0, 30)}...
          </th>
          <th style={{ padding: '10px', textAlign: 'center', color: '#FFB347', fontWeight: '500' }}>Winner</th>
        </tr>
      </thead>
      <tbody>
        {[
          { label: 'Current NAV', v1: `₹${fundData.current_nav}`, v2: `₹${compareFundData.current_nav}`, compare: null },
          { label: '1 Month Return', v1: `${fundData.returns['1m']}%`, v2: `${compareFundData.returns['1m']}%`, compare: [fundData.returns['1m'], compareFundData.returns['1m']] },
          { label: '3 Month Return', v1: `${fundData.returns['3m']}%`, v2: `${compareFundData.returns['3m']}%`, compare: [fundData.returns['3m'], compareFundData.returns['3m']] },
          { label: '6 Month Return', v1: `${fundData.returns['6m']}%`, v2: `${compareFundData.returns['6m']}%`, compare: [fundData.returns['6m'], compareFundData.returns['6m']] },
          { label: '1 Year Return', v1: `${fundData.returns['1y']}%`, v2: `${compareFundData.returns['1y']}%`, compare: [fundData.returns['1y'], compareFundData.returns['1y']] },
          { label: 'Beats Nifty 50', v1: fundData.beats_benchmark ? '✅ Yes' : '❌ No', v2: compareFundData.beats_benchmark ? '✅ Yes' : '❌ No', compare: null },
          { label: 'Category', v1: fundData.category?.slice(0, 20), v2: compareFundData.category?.slice(0, 20), compare: null },
        ].map((row, i) => {
          let winner = null;
          if (row.compare) {
            winner = row.compare[0] > row.compare[1] ? '🟢 Fund 1' : row.compare[1] > row.compare[0] ? '🟣 Fund 2' : '🟡 Tie';
          }
          return (
            <tr key={i} style={{
              borderBottom: '1px solid rgba(255,255,255,0.04)',
              background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent'
            }}>
              <td style={{ padding: '10px', color: '#64748B' }}>{row.label}</td>
              <td style={{
                padding: '10px', textAlign: 'center',
                color: row.compare
                  ? row.compare[0] >= row.compare[1] ? '#00D4AA' : '#FF4B6E'
                  : '#E2E8F0',
                fontFamily: 'JetBrains Mono, monospace', fontWeight: '500'
              }}>
                {row.v1}
              </td>
              <td style={{
                padding: '10px', textAlign: 'center',
                color: row.compare
                  ? row.compare[1] >= row.compare[0] ? '#A78BFA' : '#FF4B6E'
                  : '#E2E8F0',
                fontFamily: 'JetBrains Mono, monospace', fontWeight: '500'
              }}>
                {row.v2}
              </td>
              <td style={{ padding: '10px', textAlign: 'center', fontSize: '12px' }}>
                {winner || '—'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>

    {/* Comparison NAV Chart */}
    <div style={{ marginTop: '20px' }}>
      <div style={{ color: 'white', fontSize: '13px', fontWeight: '600', marginBottom: '12px' }}>
        NAV Performance Comparison
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E1E35" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: '#475569' }}
            tickFormatter={v => v?.slice(0, 5)}
            interval={10}
          />
          <YAxis tick={{ fontSize: 10, fill: '#475569' }} width={60} />
          <Tooltip
            contentStyle={{ background: '#1A1A2E', border: '1px solid #2A2A45', borderRadius: '8px' }}
          />
          <Line
            data={fundData.nav_history}
            type="monotone" dataKey="nav"
            stroke="#00D4AA" dot={false} strokeWidth={2}
            name={fundData.name.slice(0, 20)}
          />
          <Line
            data={compareFundData.nav_history}
            type="monotone" dataKey="nav"
            stroke="#A78BFA" dot={false} strokeWidth={2}
            name={compareFundData.name.slice(0, 20)}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </div>
)}

            {/* NAV Chart */}
            <div style={{ ...card }}>
              <div style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>
                NAV History (Last 60 Days)
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={fundData.nav_history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E1E35" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: '#475569' }}
                    tickFormatter={v => v.slice(0, 5)}
                    interval={10}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#475569' }}
                    domain={['auto', 'auto']}
                    width={60}
                  />
                  <Tooltip
                    contentStyle={{ background: '#1A1A2E', border: '1px solid #2A2A45', borderRadius: '8px' }}
                    formatter={(v) => [`₹${v}`, 'NAV']}
                  />
                  <Line
                    type="monotone" dataKey="nav"
                    stroke="#00D4AA" dot={false} strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* SIP Calculator */}
            <div style={card}>
              <h3 style={{ color: 'white', fontWeight: '600', marginBottom: '16px' }}>
                🧮 SIP Calculator
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div>
                  <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>
                    Monthly SIP Amount (₹)
                  </div>
                  <input
                    type="number"
                    value={sipAmount}
                    onChange={e => setSipAmount(Number(e.target.value))}
                    style={{
                      width: '100%', background: '#1A1A2E',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px', padding: '10px 12px',
                      fontSize: '14px', color: 'white', outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>
                    Investment Duration (Years)
                  </div>
                  <input
                    type="number"
                    value={sipYears}
                    onChange={e => setSipYears(Number(e.target.value))}
                    min={1} max={30}
                    style={{
                      width: '100%', background: '#1A1A2E',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px', padding: '10px 12px',
                      fontSize: '14px', color: 'white', outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                {[
                  {
                    label: 'Total Invested',
                    value: `₹${(sipAmount * sipYears * 12).toLocaleString('en-IN')}`,
                    color: 'white'
                  },
                  {
                    label: 'Expected Value',
                    value: `₹${(calculateCustomSIP() || 0).toLocaleString('en-IN')}`,
                    color: '#00D4AA'
                  },
                  {
                    label: 'Expected Gain',
                    value: `₹${((calculateCustomSIP() || 0) - sipAmount * sipYears * 12).toLocaleString('en-IN')}`,
                    color: '#00D4AA'
                  },
                ].map((m, i) => (
                  <div key={i} style={{ background: '#12121A', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                    <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>{m.label}</div>
                    <div style={{ color: m.color, fontWeight: '700', fontFamily: 'JetBrains Mono, monospace', fontSize: '14px' }}>
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ color: '#475569', fontSize: '11px', marginTop: '8px', textAlign: 'center' }}>
                Based on fund's 1Y return of {Math.max(fundData.returns['1y'], 8)}% p.a. (minimum 8% assumed)
              </div>
            </div>

            {/* AI Analysis */}
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <div style={{
                  width: '28px', height: '28px', borderRadius: '8px',
                  background: 'rgba(0,212,170,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#00D4AA', fontSize: '11px', fontWeight: '700'
                }}>
                  AI
                </div>
                <h3 style={{ color: 'white', fontWeight: '600' }}>Fund Analysis</h3>
              </div>
              <p style={{ color: '#CBD5E1', fontSize: '14px', lineHeight: '1.7' }}>
                {fundData.ai_analysis}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}