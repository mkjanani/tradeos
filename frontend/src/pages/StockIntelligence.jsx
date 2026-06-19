import React, { useState } from 'react';
import { Search, TrendingUp, TrendingDown, Minus, RefreshCw } from 'lucide-react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import LoadingSpinner from '../components/Common/LoadingSpinner';
import SignalBadge from '../components/Common/SignalBadge';
import { stockAPI } from '../services/api';
import TradingChart from '../components/Charts/TradingChart';
import { Bell } from 'lucide-react';

const NIFTY_150_STOCKS = [
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy' },
  { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'IT' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking' },
  { symbol: 'INFY', name: 'Infosys', sector: 'IT' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Banking' },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG' },
  { symbol: 'WIPRO', name: 'Wipro', sector: 'IT' },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'Finance' },
  { symbol: 'ASIANPAINT', name: 'Asian Paints', sector: 'Consumer' },
  { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking' },
  { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Infrastructure' },
  { symbol: 'AXISBANK', name: 'Axis Bank', sector: 'Banking' },
  { symbol: 'MARUTI', name: 'Maruti Suzuki', sector: 'Auto' },
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical', sector: 'Pharma' },
  { symbol: 'TITAN', name: 'Titan Company', sector: 'Consumer' },
  { symbol: 'NESTLEIND', name: 'Nestle India', sector: 'FMCG' },
  { symbol: 'ULTRACEMCO', name: 'UltraTech Cement', sector: 'Cement' },
  { symbol: 'ADANIENT', name: 'Adani Enterprises', sector: 'Conglomerate' },
  { symbol: 'ONGC', name: 'ONGC', sector: 'Energy' },
  { symbol: 'NTPC', name: 'NTPC', sector: 'Power' },
  { symbol: 'POWERGRID', name: 'Power Grid Corp', sector: 'Power' },
  { symbol: 'COALINDIA', name: 'Coal India', sector: 'Mining' },
  { symbol: 'BAJAJFINSV', name: 'Bajaj Finserv', sector: 'Finance' },
  { symbol: 'SBILIFE', name: 'SBI Life Insurance', sector: 'Insurance' },
  { symbol: 'HDFCLIFE', name: 'HDFC Life Insurance', sector: 'Insurance' },
  { symbol: 'TECHM', name: 'Tech Mahindra', sector: 'IT' },
  { symbol: 'HCLTECH', name: 'HCL Technologies', sector: 'IT' },
  { symbol: 'DRREDDY', name: 'Dr Reddys Labs', sector: 'Pharma' },
  { symbol: 'CIPLA', name: 'Cipla', sector: 'Pharma' },
  { symbol: 'DIVISLAB', name: 'Divis Laboratories', sector: 'Pharma' },
  { symbol: 'APOLLOHOSP', name: 'Apollo Hospitals', sector: 'Healthcare' },
  { symbol: 'TATACONSUM', name: 'Tata Consumer', sector: 'FMCG' },
  { symbol: 'BRITANNIA', name: 'Britannia Industries', sector: 'FMCG' },
  { symbol: 'ITC', name: 'ITC Limited', sector: 'FMCG' },
  { symbol: 'EICHERMOT', name: 'Eicher Motors', sector: 'Auto' },
  { symbol: 'HEROMOTOCO', name: 'Hero MotoCorp', sector: 'Auto' },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto', sector: 'Auto' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Auto' },
  { symbol: 'M&M', name: 'Mahindra & Mahindra', sector: 'Auto' },
  { symbol: 'TATAPOWER', name: 'Tata Power', sector: 'Power' },
  { symbol: 'TATASTEEL', name: 'Tata Steel', sector: 'Metal' },
  { symbol: 'JSWSTEEL', name: 'JSW Steel', sector: 'Metal' },
  { symbol: 'HINDALCO', name: 'Hindalco Industries', sector: 'Metal' },
  { symbol: 'VEDL', name: 'Vedanta', sector: 'Metal' },
  { symbol: 'GRASIM', name: 'Grasim Industries', sector: 'Cement' },
  { symbol: 'AMBUJACEM', name: 'Ambuja Cements', sector: 'Cement' },
  { symbol: 'SHREECEM', name: 'Shree Cement', sector: 'Cement' },
  { symbol: 'INDUSINDBK', name: 'IndusInd Bank', sector: 'Banking' },
  { symbol: 'BANDHANBNK', name: 'Bandhan Bank', sector: 'Banking' },
  { symbol: 'FEDERALBNK', name: 'Federal Bank', sector: 'Banking' },
  { symbol: 'IDFCFIRSTB', name: 'IDFC First Bank', sector: 'Banking' },
  { symbol: 'PNB', name: 'Punjab National Bank', sector: 'Banking' },
  { symbol: 'BANKBARODA', name: 'Bank of Baroda', sector: 'Banking' },
  { symbol: 'CANBK', name: 'Canara Bank', sector: 'Banking' },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking' },
  { symbol: 'IRCTC', name: 'IRCTC', sector: 'Travel' },
  { symbol: 'IRFC', name: 'Indian Railway Finance', sector: 'Finance' },
  { symbol: 'HAL', name: 'Hindustan Aeronautics', sector: 'Defence' },
  { symbol: 'BEL', name: 'Bharat Electronics', sector: 'Defence' },
  { symbol: 'BHEL', name: 'Bharat Heavy Electricals', sector: 'Capital Goods' },
  { symbol: 'SIEMENS', name: 'Siemens India', sector: 'Capital Goods' },
  { symbol: 'ABB', name: 'ABB India', sector: 'Capital Goods' },
  { symbol: 'HAVELLS', name: 'Havells India', sector: 'Consumer Electricals' },
  { symbol: 'VOLTAS', name: 'Voltas', sector: 'Consumer Electricals' },
  { symbol: 'WHIRLPOOL', name: 'Whirlpool India', sector: 'Consumer Electricals' },
  { symbol: 'PIDILITIND', name: 'Pidilite Industries', sector: 'Chemicals' },
  { symbol: 'SRF', name: 'SRF Limited', sector: 'Chemicals' },
  { symbol: 'DEEPAKNTR', name: 'Deepak Nitrite', sector: 'Chemicals' },
  { symbol: 'AARTIIND', name: 'Aarti Industries', sector: 'Chemicals' },
  { symbol: 'ZOMATO', name: 'Zomato', sector: 'Consumer Tech' },
  { symbol: 'NYKAA', name: 'Nykaa', sector: 'Consumer Tech' },
  { symbol: 'PAYTM', name: 'Paytm', sector: 'Fintech' },
  { symbol: 'POLICYBZR', name: 'PB Fintech', sector: 'Fintech' },
  { symbol: 'DELHIVERY', name: 'Delhivery', sector: 'Logistics' },
  { symbol: 'INDIGO', name: 'IndiGo', sector: 'Aviation' },
  { symbol: 'SPICEJET', name: 'SpiceJet', sector: 'Aviation' },
  { symbol: 'OBEROIRLTY', name: 'Oberoi Realty', sector: 'Real Estate' },
  { symbol: 'DLF', name: 'DLF Limited', sector: 'Real Estate' },
  { symbol: 'GODREJPROP', name: 'Godrej Properties', sector: 'Real Estate' },
  { symbol: 'PRESTIGE', name: 'Prestige Estates', sector: 'Real Estate' },
  { symbol: 'MUTHOOTFIN', name: 'Muthoot Finance', sector: 'Finance' },
  { symbol: 'CHOLAFIN', name: 'Cholamandalam Finance', sector: 'Finance' },
  { symbol: 'LICHSGFIN', name: 'LIC Housing Finance', sector: 'Finance' },
  { symbol: 'PGHH', name: 'Procter & Gamble', sector: 'FMCG' },
  { symbol: 'COLPAL', name: 'Colgate Palmolive', sector: 'FMCG' },
  { symbol: 'MARICO', name: 'Marico', sector: 'FMCG' },
  { symbol: 'DABUR', name: 'Dabur India', sector: 'FMCG' },
  { symbol: 'EMAMILTD', name: 'Emami', sector: 'FMCG' },
  { symbol: 'GODREJCP', name: 'Godrej Consumer', sector: 'FMCG' },
  { symbol: 'UBL', name: 'United Breweries', sector: 'Beverages' },
  { symbol: 'RADICO', name: 'Radico Khaitan', sector: 'Beverages' },
  { symbol: 'UNITDSPR', name: 'United Spirits', sector: 'Beverages' },
  { symbol: 'JUBLFOOD', name: 'Jubilant Foodworks', sector: 'QSR' },
  { symbol: 'DEVYANI', name: 'Devyani International', sector: 'QSR' },
  { symbol: 'WESTLIFE', name: 'Westlife Foodworld', sector: 'QSR' },
  { symbol: 'TRENT', name: 'Trent', sector: 'Retail' },
  { symbol: 'DMART', name: 'Avenue Supermarts', sector: 'Retail' },
  { symbol: 'VSTIND', name: 'VST Industries', sector: 'Tobacco' },
  { symbol: 'MPHASIS', name: 'Mphasis', sector: 'IT' },
  { symbol: 'LTIM', name: 'LTIMindtree', sector: 'IT' },
  { symbol: 'PERSISTENT', name: 'Persistent Systems', sector: 'IT' },
  { symbol: 'COFORGE', name: 'Coforge', sector: 'IT' },
  { symbol: 'TATAELXSI', name: 'Tata Elxsi', sector: 'IT' },
  { symbol: 'KPITTECH', name: 'KPIT Technologies', sector: 'IT' },
  { symbol: 'OFSS', name: 'Oracle Financial', sector: 'IT' },
  { symbol: 'NAUKRI', name: 'Info Edge', sector: 'Internet' },
  { symbol: 'JUSTDIAL', name: 'Just Dial', sector: 'Internet' },
  { symbol: 'AFFLE', name: 'Affle India', sector: 'Adtech' },
  { symbol: 'DIXON', name: 'Dixon Technologies', sector: 'Electronics' },
  { symbol: 'AMBER', name: 'Amber Enterprises', sector: 'Electronics' },
  { symbol: 'KAYNES', name: 'Kaynes Technology', sector: 'Electronics' },
  { symbol: 'ASTRAL', name: 'Astral', sector: 'Pipes' },
  { symbol: 'SUPREMEIND', name: 'Supreme Industries', sector: 'Pipes' },
  { symbol: 'POLYCAB', name: 'Polycab India', sector: 'Cables' },
  { symbol: 'KEI', name: 'KEI Industries', sector: 'Cables' },
  { symbol: 'TRIDENT', name: 'Trident', sector: 'Textiles' },
  { symbol: 'PAGEIND', name: 'Page Industries', sector: 'Textiles' },
  { symbol: 'KITEX', name: 'Kitex Garments', sector: 'Textiles' },
  { symbol: 'RELAXO', name: 'Relaxo Footwears', sector: 'Footwear' },
  { symbol: 'BATA', name: 'Bata India', sector: 'Footwear' },
  { symbol: 'METROBRAND', name: 'Metro Brands', sector: 'Footwear' },
  { symbol: 'CAMPUS', name: 'Campus Activewear', sector: 'Footwear' },
  { symbol: 'LALPATHLAB', name: 'Dr Lal PathLabs', sector: 'Healthcare' },
  { symbol: 'METROPOLIS', name: 'Metropolis Healthcare', sector: 'Healthcare' },
  { symbol: 'THYROCARE', name: 'Thyrocare Technologies', sector: 'Healthcare' },
  { symbol: 'MAXHEALTH', name: 'Max Healthcare', sector: 'Healthcare' },
  { symbol: 'FORTIS', name: 'Fortis Healthcare', sector: 'Healthcare' },
  { symbol: 'NH', name: 'Narayana Hrudayalaya', sector: 'Healthcare' },
  { symbol: 'TORNTPHARM', name: 'Torrent Pharma', sector: 'Pharma' },
  { symbol: 'ALKEM', name: 'Alkem Laboratories', sector: 'Pharma' },
  { symbol: 'AUROPHARMA', name: 'Aurobindo Pharma', sector: 'Pharma' },
  { symbol: 'IPCALAB', name: 'IPCA Laboratories', sector: 'Pharma' },
  { symbol: 'GLENMARK', name: 'Glenmark Pharma', sector: 'Pharma' },
  { symbol: 'LUPIN', name: 'Lupin', sector: 'Pharma' },
  { symbol: 'BIOCON', name: 'Biocon', sector: 'Pharma' },
  { symbol: 'LAURUSLABS', name: 'Laurus Labs', sector: 'Pharma' },
  { symbol: 'GRANULES', name: 'Granules India', sector: 'Pharma' },
  { symbol: 'CONCOR', name: 'Container Corporation', sector: 'Logistics' },
  { symbol: 'BLUEDART', name: 'Blue Dart Express', sector: 'Logistics' },
  { symbol: 'GESHIP', name: 'Great Eastern Shipping', sector: 'Shipping' },
  { symbol: 'SCI', name: 'Shipping Corp of India', sector: 'Shipping' },
];

// Custom candlestick bar
const CandlestickBar = (props) => {
  const { x, y, width, height, payload } = props;
  if (!payload) return null;

  const { open, high, low, close } = payload;
  const isUp = close >= open;
  const color = isUp ? '#00D4AA' : '#FF4B6E';
  const barWidth = Math.max(width * 0.6, 3);
  const centerX = x + width / 2;

  const bodyTop = Math.min(open, close);
  const bodyBottom = Math.max(open, close);
  const bodyHeight = Math.max(Math.abs(close - open), 1);
 // 'daily' or 'intraday'

  return (
    <g>
      {/* Wick */}
      <line x1={centerX} y1={y} x2={centerX} y2={y + height}
        stroke={color} strokeWidth={1} />
      {/* Body */}
      <rect
        x={centerX - barWidth / 2}
        y={y + (bodyTop - high) / (high - low || 1) * height}
        width={barWidth}
        height={Math.max(bodyHeight / (high - low || 1) * height, 2)}
        fill={color}
        opacity={0.9}
      />
    </g>
  );
};

// RSI Chart
const RSIChart = ({ data }) => {
  const rsiData = data.filter(d => d.rsi !== null);
  return (
    <div style={{ background: '#12121A', borderRadius: '8px', padding: '16px' }}>
      <div style={{ color: '#94A3B8', fontSize: '12px', marginBottom: '8px' }}>
        RSI (14) — Overbought &gt;70 | Oversold &lt;30
      </div>
      <ResponsiveContainer width="100%" height={120}>
        <ComposedChart data={rsiData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E1E35" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#475569' }}
            tickFormatter={v => v.slice(5)} interval={20} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#475569' }} width={30} />
          <Tooltip
            contentStyle={{ background: '#1A1A2E', border: '1px solid #2A2A45', borderRadius: '8px' }}
            labelStyle={{ color: '#94A3B8' }}
          />
          <ReferenceLine y={70} stroke="#FF4B6E" strokeDasharray="3 3" />
          <ReferenceLine y={30} stroke="#00D4AA" strokeDasharray="3 3" />
          <ReferenceLine y={50} stroke="#475569" strokeDasharray="2 2" />
          <Line type="monotone" dataKey="rsi" stroke="#A78BFA"
            dot={false} strokeWidth={2} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

// MACD Chart
const MACDChart = ({ data }) => {
  const macdData = data.filter(d => d.macd_histogram !== null);
  return (
    <div style={{ background: '#12121A', borderRadius: '8px', padding: '16px' }}>
      <div style={{ color: '#94A3B8', fontSize: '12px', marginBottom: '8px' }}>
        MACD Histogram — Green = Bullish | Red = Bearish
      </div>
      <ResponsiveContainer width="100%" height={120}>
        <ComposedChart data={macdData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E1E35" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#475569' }}
            tickFormatter={v => v.slice(5)} interval={20} />
          <YAxis tick={{ fontSize: 10, fill: '#475569' }} width={40} />
          <Tooltip
            contentStyle={{ background: '#1A1A2E', border: '1px solid #2A2A45', borderRadius: '8px' }}
            labelStyle={{ color: '#94A3B8' }}
          />
          <ReferenceLine y={0} stroke="#475569" />
          <Bar dataKey="macd_histogram"
            fill="#00D4AA"
            label={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

// Price Chart
const PriceChart = ({ data, symbol }) => {
  return (
    <div style={{ background: '#12121A', borderRadius: '8px', padding: '16px' }}>
      <div style={{ color: 'white', fontSize: '14px', fontWeight: '600', marginBottom: '12px' }}>
        {symbol} — Price Chart (Last 120 Days)
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E1E35" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#475569' }}
            tickFormatter={v => v.slice(5)} interval={15} />
          <YAxis domain={['auto', 'auto']}
            tick={{ fontSize: 10, fill: '#475569' }} width={60} />
          <Tooltip
            contentStyle={{ background: '#1A1A2E', border: '1px solid #2A2A45', borderRadius: '8px' }}
            labelStyle={{ color: '#94A3B8' }}
            formatter={(value, name) => [
              typeof value === 'number' ? `₹${value.toFixed(2)}` : value,
              name
            ]}
          />
          {/* Close price as area */}
          <Line type="monotone" dataKey="close" stroke="#00D4AA"
            dot={false} strokeWidth={2} name="Price" />
          <Line type="monotone" dataKey="sma20" stroke="#FFB347"
            dot={false} strokeWidth={1.5} strokeDasharray="4 2" name="SMA 20" />
          <Line type="monotone" dataKey="sma50" stroke="#4FC3F7"
            dot={false} strokeWidth={1.5} strokeDasharray="4 2" name="SMA 50" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default function StockIntelligence() {
  const [selectedStock, setSelectedStock] = useState(null);
const [analysis, setAnalysis] = useState(null);
const [loading, setLoading] = useState(false);
const [error, setError] = useState(null);
const [searchTerm, setSearchTerm] = useState('');
const [intradayData, setIntradayData] = useState(null);
const [mode, setMode] = useState('daily');
const [prediction, setPrediction] = useState(null);
const [predicting, setPredicting] = useState(false);
const [backtestData, setBacktestData] = useState(null);
const [backtesting, setBacktesting] = useState(false);
  const [profile] = useState({
    risk: 'Moderate',
    goal: 'Wealth Building',
    horizon: '3-5 years',
    budget: 10000
  });

  const filteredStocks = NIFTY_150_STOCKS.filter(s =>
    s.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.sector.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const analyzeStock = async (stock) => {
    setSelectedStock(stock);
    setLoading(true);
    setAnalysis(null);
    setError(null);

    try {
      const response = await stockAPI.analyze(stock.symbol, profile);
      setAnalysis(response.data);
    } catch (err) {
      setError(`Analysis failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  };
  const fetchIntraday = async (stock) => {
  setMode('intraday');
  setLoading(true);
  setIntradayData(null);
  setError(null);

  try {
    const response = await stockAPI.intraday(stock.symbol, profile);
    setIntradayData(response.data);
  } catch (err) {
    setError(`Intraday analysis failed: ${err.response?.data?.detail || err.message}`);
  } finally {
    setLoading(false);
  }
};
const fetchPrediction = async (stock) => {
  setPredicting(true);
  setPrediction(null);
  try {
    const response = await stockAPI.predict(stock.symbol, profile);
    setPrediction(response.data.prediction);
  } catch (err) {
    console.error('Prediction failed:', err);
  } finally {
    setPredicting(false);
  }
};

const fetchBacktest = async (stock) => {
  setBacktesting(true);
  setBacktestData(null);
  try {
    const response = await stockAPI.backtest(stock.symbol, profile);
    setBacktestData(response.data);
  } catch (err) {
    console.error('Backtest failed:', err);
  } finally {
    setBacktesting(false);
  }
};

  const formatMarketCap = (val) => {
    if (!val) return 'N/A';
    if (val >= 1e12) return `₹${(val / 1e12).toFixed(1)}T`;
    if (val >= 1e9) return `₹${(val / 1e9).toFixed(1)}B`;
    return `₹${(val / 1e6).toFixed(0)}M`;
  };

  const card = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '12px',
    padding: '16px'
  };

  return (
    <div style={{ display: 'flex', gap: '24px', height: '100%' }}>

      {/* Stock List */}
      <div style={{
        width: '260px', flexShrink: 0,
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '12px', overflow: 'hidden',
        display: 'flex', flexDirection: 'column'
      }}>
        <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <h2 style={{ color: 'white', fontWeight: '600', marginBottom: '12px' }}>
            Nifty 150 Universe
          </h2>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{
              position: 'absolute', left: '10px',
              top: '50%', transform: 'translateY(-50%)', color: '#475569'
            }} />
            <input
              type="text"
              placeholder="Search stocks..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              style={{
                width: '100%', background: '#1A1A2E',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px', padding: '8px 12px 8px 32px',
                fontSize: '13px', color: 'white', outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>
        </div>

        {/* Sector Filter */}
        <div style={{ padding: '8px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <select
            onChange={e => setSearchTerm(e.target.value === 'ALL' ? '' : e.target.value)}
            style={{
              width: '100%', background: '#1A1A2E',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px', padding: '6px 10px',
              fontSize: '12px', color: '#94A3B8', outline: 'none'
            }}
          >
            <option value="ALL">All Sectors</option>
            {[...new Set(NIFTY_150_STOCKS.map(s => s.sector))].sort().map(sector => (
              <option key={sector} value={sector}>{sector}</option>
            ))}
          </select>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
          {filteredStocks.map(stock => (
            <button
              key={stock.symbol}
              onClick={() => analyzeStock(stock)}
              style={{
                width: '100%', textAlign: 'left',
                padding: '12px', borderRadius: '8px',
                marginBottom: '2px', cursor: 'pointer',
                border: selectedStock?.symbol === stock.symbol
                  ? '1px solid rgba(0,212,170,0.3)'
                  : '1px solid transparent',
                background: selectedStock?.symbol === stock.symbol
                  ? 'rgba(0,212,170,0.08)' : 'transparent',
                transition: 'all 0.15s'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ color: 'white', fontSize: '13px', fontWeight: '500' }}>
                    {stock.symbol}
                  </div>
                  <div style={{ color: '#475569', fontSize: '11px', marginTop: '2px' }}>
                    {stock.sector}
                  </div>
                </div>
                <TrendingUp size={14} style={{ color: '#2A2A45' }} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Analysis Panel */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {/* Empty state */}
        {!selectedStock && (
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
              Select a Stock
            </h3>
            <p style={{ color: '#475569', fontSize: '14px', maxWidth: '280px' }}>
              Choose any stock from the Nifty 150 universe to get full AI-powered analysis
            </p>
          </div>
        )}

        {loading && <LoadingSpinner message="Running AI analysis pipeline — this takes 30-60 seconds..." />}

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

        {analysis && selectedStock && !loading && (
          <>
            {/* Stock Header */}
            <div style={card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h2 style={{ fontSize: '28px', fontWeight: '700', color: 'white' }}>
                    {analysis.symbol}
                  </h2>
                  <p style={{ color: '#64748B', fontSize: '14px' }}>{analysis.company}</p>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '11px', background: '#1A1A2E',
                      color: '#94A3B8', padding: '3px 8px', borderRadius: '4px'
                    }}>
                      {selectedStock.sector}
                    </span>
                    <span style={{
                      fontSize: '11px', background: '#1A1A2E',
                      color: '#94A3B8', padding: '3px 8px', borderRadius: '4px'
                    }}>
                      P/E: {analysis.pe_ratio ? analysis.pe_ratio.toFixed(1) : 'N/A'}
                    </span>
                    <span style={{
                      fontSize: '11px', background: '#1A1A2E',
                      color: '#94A3B8', padding: '3px 8px', borderRadius: '4px'
                    }}>
                      MCap: {formatMarketCap(analysis.market_cap)}
                    </span>
                    <span style={{
                      fontSize: '11px',
                      background: 'rgba(0,212,170,0.1)',
                      color: '#00D4AA',
                      padding: '3px 8px', borderRadius: '4px',
                      border: '1px solid rgba(0,212,170,0.2)'
                    }}>
                      ● NSE Live
                    </span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{
                    fontSize: '36px', fontWeight: '700',
                    fontFamily: 'JetBrains Mono, monospace', color: 'white'
                  }}>
                    ₹{Number(analysis.price).toLocaleString('en-IN')}
                  </div>
                  <div style={{
                    fontSize: '14px', fontWeight: '500', marginTop: '4px',
                    color: analysis.price_change >= 0 ? '#00D4AA' : '#FF4B6E',
                    display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end'
                  }}>
                    {analysis.price_change >= 0
                      ? <TrendingUp size={14} />
                      : <TrendingDown size={14} />
                    }
                    {analysis.price_change >= 0 ? '+' : ''}{analysis.price_change} ({analysis.price_change_pct}%)
                  </div>
                </div>
              </div>

              {/* Alert Button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch('http://localhost:8000/api/alerts/stock', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          symbol: selectedStock.symbol,
                          profile: profile
                        })
                      });
                      const data = await res.json();
                      alert(data.success ? '✅ Alert sent to Telegram!' : '❌ Alert failed');
                    } catch (err) {
                      alert('❌ Could not send alert');
                    }
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '8px 16px', borderRadius: '8px',
                    background: 'rgba(0,212,170,0.1)',
                    border: '1px solid rgba(0,212,170,0.2)',
                    color: '#00D4AA', cursor: 'pointer', fontSize: '13px',
                    fontWeight: '500'
                  }}
                >
                  <Bell size={14} />
                  Send Alert to Telegram
                </button>
              </div>

            </div>

            {/* Mode Toggle */}
<div style={{
  display: 'flex', gap: '8px',
  padding: '4px', background: '#12121A',
  borderRadius: '10px', width: 'fit-content'
}}>
  <button
    onClick={() => setMode('daily')}
    style={{
      padding: '8px 20px', borderRadius: '8px',
      fontSize: '13px', fontWeight: '500', cursor: 'pointer',
      border: 'none', transition: 'all 0.15s',
      background: mode === 'daily' ? '#00D4AA' : 'transparent',
      color: mode === 'daily' ? '#0A0A0F' : '#64748B',
    }}
  >
    📊 Daily Analysis
  </button>
  <button
    onClick={() => fetchIntraday(selectedStock)}
    style={{
      padding: '8px 20px', borderRadius: '8px',
      fontSize: '13px', fontWeight: '500', cursor: 'pointer',
      border: 'none', transition: 'all 0.15s',
      background: mode === 'intraday' ? '#FFB347' : 'transparent',
      color: mode === 'intraday' ? '#0A0A0F' : '#64748B',
    }}
  >
    ⚡ Intraday (15min)
  </button>
  <button
  onClick={() => fetchPrediction(selectedStock)}
  style={{
    padding: '8px 20px', borderRadius: '8px',
    fontSize: '13px', fontWeight: '500', cursor: 'pointer',
    border: 'none', transition: 'all 0.15s',
    background: prediction ? '#A78BFA' : 'transparent',
    color: prediction ? '#0A0A0F' : '#64748B',
  }}
>
  {predicting ? '⏳ Predicting...' : '🔮 Predict Tomorrow'}
</button>
<button
  onClick={() => fetchBacktest(selectedStock)}
  style={{
    padding: '8px 20px', borderRadius: '8px',
    fontSize: '13px', fontWeight: '500', cursor: 'pointer',
    border: 'none', transition: 'all 0.15s',
    background: backtestData ? '#F59E0B' : 'transparent',
    color: backtestData ? '#0A0A0F' : '#64748B',
  }}
>
  {backtesting ? '⏳ Running...' : '📊 Backtest'}
</button>
</div>

{/* Intraday Panel */}
{mode === 'intraday' && intradayData && (
  <div style={card}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
      <div>
        <div style={{ color: '#FFB347', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
          ⚡ INTRADAY SIGNAL — 15 MIN CHART
        </div>
        <div style={{ color: 'white', fontSize: '13px' }}>{intradayData.reason}</div>
      </div>
      <div style={{
        padding: '8px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '16px',
        background: intradayData.signal === 'BUY' ? 'rgba(0,212,170,0.15)'
          : intradayData.signal === 'SELL' ? 'rgba(255,75,110,0.15)' : 'rgba(255,179,71,0.15)',
        color: intradayData.signal === 'BUY' ? '#00D4AA'
          : intradayData.signal === 'SELL' ? '#FF4B6E' : '#FFB347',
        border: `1px solid ${intradayData.signal === 'BUY' ? 'rgba(0,212,170,0.3)'
          : intradayData.signal === 'SELL' ? 'rgba(255,75,110,0.3)' : 'rgba(255,179,71,0.3)'}`
      }}>
        {intradayData.signal}
      </div>
    </div>

    {/* Entry Exit Levels */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '16px' }}>
      {[
        { label: 'Entry', value: `₹${intradayData.entry}`, color: 'white' },
        { label: 'Stop Loss', value: `₹${intradayData.stop_loss}`, color: '#FF4B6E' },
        { label: 'Target 1', value: `₹${intradayData.target1}`, color: '#00D4AA' },
        { label: 'Target 2', value: `₹${intradayData.target2}`, color: '#00D4AA' },
      ].map((item, i) => (
        <div key={i} style={{
          padding: '12px', borderRadius: '8px',
          background: '#12121A', textAlign: 'center'
        }}>
          <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>{item.label}</div>
          <div style={{ color: item.color, fontWeight: '700', fontFamily: 'JetBrains Mono, monospace', fontSize: '15px' }}>
            {item.value}
          </div>
        </div>
      ))}
    </div>

    <div style={{ color: '#475569', fontSize: '12px' }}>
      Risk/Reward Ratio: <span style={{ color: intradayData.risk_reward >= 1.5 ? '#00D4AA' : '#FFB347', fontWeight: '600' }}>
        1:{intradayData.risk_reward}
      </span>
      {intradayData.risk_reward >= 1.5
        ? ' ✅ Good setup'
        : ' ⚠ Marginal setup — consider waiting for better entry'}
    </div>

    {/* Intraday Chart */}
    {intradayData.chart_data?.length > 0 && (
      <div style={{ marginTop: '16px' }}>
        <TradingChart
  chartData={intradayData.chart_data}
  symbol={`${intradayData.symbol} — 15min`}
  isIntraday={true}
/>
      </div>
    )}
  </div>
)}

{/* Prediction Panel */}
{prediction && (
  <div style={{
    ...card,
    border: `1px solid ${prediction.direction === 'UP'
      ? 'rgba(0,212,170,0.3)'
      : prediction.direction === 'DOWN'
      ? 'rgba(255,75,110,0.3)'
      : 'rgba(255,179,71,0.3)'}`
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
      <div>
        <div style={{ color: '#A78BFA', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
          🔮 NEXT DAY PREDICTION
        </div>
        <div style={{ color: '#475569', fontSize: '12px' }}>
          Model accuracy: {prediction.model_accuracy}% on test data
        </div>
      </div>
      <div style={{
        padding: '10px 24px', borderRadius: '10px', fontWeight: '700', fontSize: '20px',
        background: prediction.direction === 'UP'
          ? 'rgba(0,212,170,0.15)' : prediction.direction === 'DOWN'
          ? 'rgba(255,75,110,0.15)' : 'rgba(255,179,71,0.15)',
        color: prediction.direction === 'UP' ? '#00D4AA'
          : prediction.direction === 'DOWN' ? '#FF4B6E' : '#FFB347',
        border: `1px solid ${prediction.direction === 'UP'
          ? 'rgba(0,212,170,0.3)' : prediction.direction === 'DOWN'
          ? 'rgba(255,75,110,0.3)' : 'rgba(255,179,71,0.3)'}`
      }}>
        {prediction.direction === 'UP' ? '📈' : prediction.direction === 'DOWN' ? '📉' : '➡️'} {prediction.direction}
      </div>
    </div>

    {/* Price Target */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
      {[
        { label: 'Current Price', value: `₹${prediction.current_price}`, color: 'white' },
        { label: 'Price Target', value: `₹${prediction.price_target}`, color: prediction.direction === 'UP' ? '#00D4AA' : prediction.direction === 'DOWN' ? '#FF4B6E' : '#FFB347' },
        { label: 'Expected Move', value: `${prediction.target_pct > 0 ? '+' : ''}${prediction.target_pct}%`, color: prediction.target_pct >= 0 ? '#00D4AA' : '#FF4B6E' },
      ].map((item, i) => (
        <div key={i} style={{ padding: '12px', borderRadius: '8px', background: '#12121A', textAlign: 'center' }}>
          <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>{item.label}</div>
          <div style={{ color: item.color, fontWeight: '700', fontFamily: 'JetBrains Mono, monospace', fontSize: '15px' }}>
            {item.value}
          </div>
        </div>
      ))}
    </div>

    {/* Probability Bars */}
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {[
        { label: '📈 UP', value: prediction.prob_up, color: '#00D4AA' },
        { label: '➡️ NEUTRAL', value: prediction.prob_neutral, color: '#FFB347' },
        { label: '📉 DOWN', value: prediction.prob_down, color: '#FF4B6E' },
      ].map(item => (
        <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#64748B', fontSize: '12px', width: '80px' }}>{item.label}</span>
          <div style={{ flex: 1, height: '6px', background: '#2A2A45', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{
              height: '100%', background: item.color,
              borderRadius: '999px', width: `${item.value}%`,
              transition: 'width 1s ease'
            }} />
          </div>
          <span style={{ color: 'white', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace', width: '36px', textAlign: 'right' }}>
            {item.value}%
          </span>
        </div>
      ))}
    </div>

    <div style={{ color: '#475569', fontSize: '11px', marginTop: '12px', textAlign: 'center' }}>
      ⚠️ Predictions are probabilistic estimates. Not financial advice.
    </div>
  </div>
)}

{/* Backtest Panel */}
{backtestData && (
  <div style={card}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
      <div>
        <div style={{ color: '#F59E0B', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
          📊 BACKTEST RESULTS
        </div>
        <div style={{ color: '#475569', fontSize: '12px' }}>
          {backtestData.period} — {backtestData.total_predictions} predictions
        </div>
      </div>
      <div style={{
        padding: '8px 16px', borderRadius: '8px',
        background: backtestData.total_return >= 0
          ? 'rgba(0,212,170,0.1)' : 'rgba(255,75,110,0.1)',
        color: backtestData.total_return >= 0 ? '#00D4AA' : '#FF4B6E',
        fontWeight: '700', fontSize: '18px',
        border: `1px solid ${backtestData.total_return >= 0
          ? 'rgba(0,212,170,0.3)' : 'rgba(255,75,110,0.3)'}`
      }}>
        {backtestData.total_return >= 0 ? '+' : ''}{backtestData.total_return}% return
      </div>
    </div>

    {/* Key Stats */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '20px' }}>
      {[
        { label: 'Overall Accuracy', value: `${backtestData.overall_accuracy}%`, color: backtestData.overall_accuracy >= 55 ? '#00D4AA' : '#FFB347' },
        { label: 'High Conf Accuracy', value: `${backtestData.high_confidence_accuracy}%`, color: backtestData.high_confidence_accuracy >= 60 ? '#00D4AA' : '#FFB347' },
        { label: 'Win Rate', value: `${backtestData.win_rate}%`, color: backtestData.win_rate >= 50 ? '#00D4AA' : '#FF4B6E' },
        { label: 'Max Drawdown', value: `${backtestData.max_drawdown}%`, color: '#FF4B6E' },
      ].map((item, i) => (
        <div key={i} style={{ padding: '12px', borderRadius: '8px', background: '#12121A', textAlign: 'center' }}>
          <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>{item.label}</div>
          <div style={{ color: item.color, fontWeight: '700', fontFamily: 'JetBrains Mono, monospace', fontSize: '16px' }}>
            {item.value}
          </div>
        </div>
      ))}
    </div>

    {/* Direction accuracy */}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
      <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(0,212,170,0.08)', border: '1px solid rgba(0,212,170,0.2)' }}>
        <div style={{ color: '#00D4AA', fontSize: '12px', marginBottom: '4px' }}>📈 UP Prediction Accuracy</div>
        <div style={{ color: 'white', fontSize: '22px', fontWeight: '700' }}>{backtestData.up_accuracy}%</div>
      </div>
      <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(255,75,110,0.08)', border: '1px solid rgba(255,75,110,0.2)' }}>
        <div style={{ color: '#FF4B6E', fontSize: '12px', marginBottom: '4px' }}>📉 DOWN Prediction Accuracy</div>
        <div style={{ color: 'white', fontSize: '22px', fontWeight: '700' }}>{backtestData.down_accuracy}%</div>
      </div>
    </div>

    {/* Capital growth */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '20px' }}>
      {[
        { label: 'Initial Capital', value: `₹${backtestData.initial_capital.toLocaleString('en-IN')}`, color: 'white' },
        { label: 'Final Capital', value: `₹${backtestData.final_capital.toLocaleString('en-IN')}`, color: backtestData.final_capital >= backtestData.initial_capital ? '#00D4AA' : '#FF4B6E' },
        { label: 'Avg Win / Avg Loss', value: `₹${backtestData.avg_win} / ₹${Math.abs(backtestData.avg_loss)}`, color: '#FFB347' },
      ].map((item, i) => (
        <div key={i} style={{ padding: '12px', borderRadius: '8px', background: '#12121A', textAlign: 'center' }}>
          <div style={{ color: '#475569', fontSize: '11px', marginBottom: '6px' }}>{item.label}</div>
          <div style={{ color: item.color, fontWeight: '600', fontFamily: 'JetBrains Mono, monospace', fontSize: '13px' }}>
            {item.value}
          </div>
        </div>
      ))}
    </div>
    {/* Equity Curve Chart */}
{backtestData.equity_curve?.length > 0 && (
  <div style={{ marginBottom: '20px' }}>
    <div style={{ color: 'white', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
      Equity Curve — ₹1,00,000 Starting Capital
    </div>
    <div style={{ height: '120px', display: 'flex', alignItems: 'flex-end', gap: '2px' }}>
      {backtestData.equity_curve.map((point, i) => {
        const minReturn = Math.min(...backtestData.equity_curve.map(p => p.return_pct));
        const maxReturn = Math.max(...backtestData.equity_curve.map(p => p.return_pct));
        const range = maxReturn - minReturn || 1;
        const height = ((point.return_pct - minReturn) / range) * 100;
        return (
          <div
            key={i}
            title={`${point.date}: ${point.return_pct}%`}
            style={{
              flex: 1,
              height: `${Math.max(height, 2)}%`,
              background: point.return_pct >= 0 ? '#00D4AA' : '#FF4B6E',
              opacity: 0.7,
              borderRadius: '2px 2px 0 0',
              transition: 'opacity 0.2s',
              cursor: 'pointer',
            }}
            onMouseEnter={e => e.target.style.opacity = 1}
            onMouseLeave={e => e.target.style.opacity = 0.7}
          />
        );
      })}
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
      <span style={{ color: '#475569', fontSize: '10px' }}>
        {backtestData.equity_curve[0]?.date}
      </span>
      <span style={{ color: '#475569', fontSize: '10px' }}>
        {backtestData.equity_curve[backtestData.equity_curve.length-1]?.date}
      </span>
    </div>
  </div>
)}

    {/* Monthly breakdown */}
    {backtestData.monthly_breakdown?.length > 0 && (
      <div style={{ marginBottom: '16px' }}>
        <div style={{ color: 'white', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
          Monthly Accuracy
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {backtestData.monthly_breakdown.map((month, i) => (
            <div key={i} style={{
              padding: '8px 12px', borderRadius: '8px',
              background: month.accuracy >= 55 ? 'rgba(0,212,170,0.1)' : 'rgba(255,75,110,0.1)',
              border: `1px solid ${month.accuracy >= 55 ? 'rgba(0,212,170,0.2)' : 'rgba(255,75,110,0.2)'}`,
              textAlign: 'center'
            }}>
              <div style={{ color: '#475569', fontSize: '10px' }}>{month.month}</div>
              <div style={{
                color: month.accuracy >= 55 ? '#00D4AA' : '#FF4B6E',
                fontWeight: '700', fontSize: '14px'
              }}>
                {month.accuracy}%
              </div>
              <div style={{ color: '#475569', fontSize: '10px' }}>{month.predictions} calls</div>
            </div>
          ))}
        </div>
      </div>
    )}

    <div style={{ color: '#475569', fontSize: '11px', textAlign: 'center' }}>
      ⚠️ {backtestData.disclaimer}
    </div>
  </div>
)}

            {/* Key Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
              {[
                {
                  title: 'RSI (14)',
                  value: analysis.indicators?.rsi,
                  sub: analysis.indicators?.rsi < 30 ? '⚠ Oversold'
                    : analysis.indicators?.rsi > 70 ? '⚠ Overbought' : 'Neutral',
                  color: analysis.indicators?.rsi < 30 ? '#00D4AA'
                    : analysis.indicators?.rsi > 70 ? '#FF4B6E' : '#94A3B8'
                },
                {
                  title: '52W High',
                  value: `₹${analysis.week_high}`,
                  sub: `${(((analysis.price - analysis.week_high) / analysis.week_high) * 100).toFixed(1)}% from high`,
                  color: '#FF4B6E'
                },
                {
                  title: '52W Low',
                  value: `₹${analysis.week_low}`,
                  sub: `${(((analysis.price - analysis.week_low) / analysis.week_low) * 100).toFixed(1)}% from low`,
                  color: '#00D4AA'
                },
                {
                  title: 'News Sentiment',
                  value: analysis.sentiment?.overall,
                  sub: `Score: ${analysis.sentiment?.score?.toFixed(3)}`,
                  color: analysis.sentiment?.overall === 'POSITIVE' ? '#00D4AA'
                    : analysis.sentiment?.overall === 'NEGATIVE' ? '#FF4B6E' : '#94A3B8'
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

            {/* ML Signal + Support/Resistance */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>

              {/* ML Signal */}
              <div style={card}>
                <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                  ML Signal
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                  <SignalBadge signal={analysis.ml?.signal} confidence={analysis.ml?.confidence} />
                  <span style={{ color: '#475569', fontSize: '13px' }}>
                    Top feature: {analysis.ml?.top_features?.[0]}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[
                    { label: 'BUY', value: analysis.ml?.prob_buy, color: '#00D4AA' },
                    { label: 'HOLD', value: analysis.ml?.prob_hold, color: '#FFB347' },
                    { label: 'SELL', value: analysis.ml?.prob_sell, color: '#FF4B6E' },
                  ].map(item => (
                    <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: '#64748B', fontSize: '12px', width: '32px' }}>{item.label}</span>
                      <div style={{ flex: 1, height: '6px', background: '#2A2A45', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{
                          height: '100%', background: item.color,
                          borderRadius: '999px', width: `${item.value}%`,
                          transition: 'width 1s ease'
                        }} />
                      </div>
                      <span style={{ color: 'white', fontSize: '12px', fontFamily: 'JetBrains Mono, monospace', width: '36px', textAlign: 'right' }}>
                        {item.value}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Support & Resistance */}
              <div style={card}>
                <div style={{ color: '#475569', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>
                  Support & Resistance
                </div>
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ color: '#FF4B6E', fontSize: '12px', marginBottom: '6px' }}>
                    🔴 Resistance Levels
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(analysis.support_resistance?.resistance || []).map((level, i) => (
                      <span key={i} style={{
                        padding: '4px 10px', borderRadius: '6px',
                        background: 'rgba(255,75,110,0.1)',
                        border: '1px solid rgba(255,75,110,0.2)',
                        color: '#FF4B6E', fontSize: '13px',
                        fontFamily: 'JetBrains Mono, monospace'
                      }}>
                        ₹{level}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ color: '#00D4AA', fontSize: '12px', marginBottom: '6px' }}>
                    🟢 Support Levels
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(analysis.support_resistance?.support || []).map((level, i) => (
                      <span key={i} style={{
                        padding: '4px 10px', borderRadius: '6px',
                        background: 'rgba(0,212,170,0.1)',
                        border: '1px solid rgba(0,212,170,0.2)',
                        color: '#00D4AA', fontSize: '13px',
                        fontFamily: 'JetBrains Mono, monospace'
                      }}>
                        ₹{level}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Trading Charts */}
            {analysis.chart_data && analysis.chart_data.length > 0 && (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
    <TradingChart
      chartData={analysis.chart_data}
      symbol={analysis.symbol}
    />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
      <RSIChart data={analysis.chart_data} />
      <MACDChart data={analysis.chart_data} />
    </div>
  </div>
)}

            {/* News Headlines */}
            {analysis.sentiment?.headlines?.length > 0 && (
              <div style={card}>
                <div style={{ color: 'white', fontWeight: '600', marginBottom: '12px' }}>
                  📰 Recent News & Sentiment
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {analysis.sentiment.headlines.slice(0, 6).map((item, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'flex-start', gap: '10px',
                      padding: '10px', background: '#12121A', borderRadius: '6px'
                    }}>
                      <span style={{ fontSize: '16px', flexShrink: 0 }}>
                        {item.sentiment === 'positive' ? '🟢' : item.sentiment === 'negative' ? '🔴' : '⚪'}
                      </span>
                      <div>
                        <div style={{ color: '#E2E8F0', fontSize: '13px', lineHeight: '1.4' }}>
                          {item.headline}
                        </div>
                        <div style={{
                          color: item.sentiment === 'positive' ? '#00D4AA'
                            : item.sentiment === 'negative' ? '#FF4B6E' : '#475569',
                          fontSize: '11px', marginTop: '4px'
                        }}>
                          {item.sentiment?.toUpperCase()} — {item.confidence}% confidence
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                <h3 style={{ color: 'white', fontWeight: '600' }}>AI Analysis</h3>
                <span style={{ color: '#475569', fontSize: '12px' }}>
                  Powered by Llama 3.3 70B
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {analysis.explanation?.split('\n\n').map((para, i) => (
                  <p key={i} style={{
                    color: '#CBD5E1', fontSize: '14px',
                    lineHeight: '1.7', margin: 0
                  }}>
                    {para}
                  </p>
                ))}
              </div>
            </div>

          </>
        )}
      </div>
    </div>
  );
}