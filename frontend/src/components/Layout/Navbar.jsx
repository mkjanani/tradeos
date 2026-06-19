import React, { useState, useEffect } from 'react';
import { Bell, Settings, TrendingUp, TrendingDown } from 'lucide-react';

// Mock ticker data — replaced with real API data later
const tickerData = [
  { symbol: 'NIFTY 50', price: '23,847.25', change: '+0.42%', up: true },
  { symbol: 'SENSEX', price: '78,429.50', change: '+0.38%', up: true },
  { symbol: 'BANK NIFTY', price: '51,234.75', change: '-0.21%', up: false },
  { symbol: 'INDIA VIX', price: '13.45', change: '-2.10%', up: false },
  { symbol: 'RELIANCE', price: '₹1,291', change: '-0.31%', up: false },
  { symbol: 'TCS', price: '₹2,198', change: '-1.24%', up: false },
  { symbol: 'HDFCBANK', price: '₹747', change: '-0.95%', up: false },
];

export default function Navbar() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const isMarketOpen = () => {
    const hours = time.getHours();
    const minutes = time.getMinutes();
    const day = time.getDay();
    const totalMinutes = hours * 60 + minutes;
    return day >= 1 && day <= 5 && totalMinutes >= 555 && totalMinutes <= 930;
  };

  return (
    <div className="h-16 bg-dark-800 border-b border-white/5 flex flex-col justify-between">
      {/* Ticker Tape */}
      <div className="h-7 bg-dark-900 overflow-hidden flex items-center border-b border-white/5">
        <div className="flex gap-8 ticker-tape whitespace-nowrap">
          {[...tickerData, ...tickerData].map((item, i) => (
            <span key={i} className="flex items-center gap-1.5 text-xs">
              <span className="text-gray-400">{item.symbol}</span>
              <span className="text-white font-mono">{item.price}</span>
              <span className={item.up ? 'text-primary' : 'text-danger'}>
                {item.up
                  ? <TrendingUp size={10} className="inline" />
                  : <TrendingDown size={10} className="inline" />
                }
                {item.change}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Navbar */}
      <div className="flex-1 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className={`
            flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium
            ${isMarketOpen()
              ? 'bg-primary/10 text-primary border border-primary/20'
              : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
            }
          `}>
            <span className={`w-1.5 h-1.5 rounded-full ${isMarketOpen() ? 'bg-primary signal-pulse' : 'bg-gray-500'}`} />
            {isMarketOpen() ? 'Market Open' : 'Market Closed'}
          </div>
          <span className="text-gray-500 text-xs font-mono">
            {time.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button className="p-2 rounded-lg text-gray-400 hover:bg-white/5 hover:text-white transition-all relative">
            <Bell size={16} />
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-primary rounded-full" />
          </button>
          <button className="p-2 rounded-lg text-gray-400 hover:bg-white/5 hover:text-white transition-all">
            <Settings size={16} />
          </button>
          <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
            <span className="text-primary text-xs font-bold">J</span>
          </div>
        </div>
      </div>
    </div>
  );
}