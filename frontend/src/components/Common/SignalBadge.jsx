import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function SignalBadge({ signal, confidence }) {
  const config = {
    BUY: {
      bg: 'bg-primary/10',
      border: 'border-primary/30',
      text: 'text-primary',
      icon: TrendingUp,
      glow: 'glow-green'
    },
    SELL: {
      bg: 'bg-danger/10',
      border: 'border-danger/30',
      text: 'text-danger',
      icon: TrendingDown,
      glow: 'glow-red'
    },
    HOLD: {
      bg: 'bg-warning/10',
      border: 'border-warning/30',
      text: 'text-warning',
      icon: Minus,
      glow: ''
    }
  };

  const c = config[signal] || config.HOLD;
  const Icon = c.icon;

  return (
    <div className={`
      inline-flex items-center gap-2 px-3 py-1.5 rounded-lg
      ${c.bg} ${c.border} border ${c.glow}
    `}>
      <Icon size={14} className={c.text} />
      <span className={`font-bold text-sm ${c.text}`}>{signal}</span>
      {confidence && (
        <span className={`text-xs ${c.text} opacity-70`}>{confidence}%</span>
      )}
    </div>
  );
}