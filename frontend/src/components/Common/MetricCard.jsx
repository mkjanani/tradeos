import React from 'react';

export default function MetricCard({ title, value, subtitle, trend, icon: Icon }) {
  return (
    <div className="glass rounded-xl p-4 hover:border-white/10 transition-all">
      <div className="flex items-start justify-between mb-3">
        <span className="text-gray-400 text-xs font-medium uppercase tracking-wider">
          {title}
        </span>
        {Icon && (
          <div className="p-1.5 rounded-lg bg-white/5">
            <Icon size={14} className="text-gray-400" />
          </div>
        )}
      </div>
      <div className="text-2xl font-bold text-white font-mono mb-1">
        {value}
      </div>
      {subtitle && (
        <div className={`text-xs ${
          trend === 'up' ? 'text-primary' :
          trend === 'down' ? 'text-danger' :
          'text-gray-400'
        }`}>
          {subtitle}
        </div>
      )}
    </div>
  );
}