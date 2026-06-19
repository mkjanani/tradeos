import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, TrendingUp, Activity, Briefcase, PieChart, BarChart2, ChevronLeft, ChevronRight, Zap } from 'lucide-react';



const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/stocks', icon: TrendingUp, label: 'Stock Intelligence' },
  { path: '/options', icon: Activity, label: 'Options Intelligence' },
  { path: '/portfolio', icon: Briefcase, label: 'Portfolio Agent' },
    { path: '/mutualfunds', icon: PieChart, label: 'Mutual Funds' },
    { path: '/commodities', icon: BarChart2, label: 'Commodities' },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={`
      ${collapsed ? 'w-16' : 'w-56'}
      transition-all duration-300 ease-in-out
      bg-dark-800 border-r border-white/5
      flex flex-col
    `}>
      {/* Logo */}
      <div className="h-16 flex items-center px-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
            <Zap size={16} className="text-dark-900" />
          </div>
          {!collapsed && (
            <span className="font-bold text-white text-lg tracking-tight">
              TradeOS
            </span>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map(({ path, icon: Icon, label }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2.5 rounded-lg
              transition-all duration-150 group
              ${isActive
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'
              }
            `}
          >
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && (
              <span className="text-sm font-medium">{label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Collapse Button */}
      <div className="p-3 border-t border-white/5">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center p-2 rounded-lg text-gray-400 hover:bg-white/5 hover:text-white transition-all"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </div>
  );
}