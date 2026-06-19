import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Layout/Sidebar';
import Navbar from './components/Layout/Navbar';
import Dashboard from './pages/Dashboard';
import StockIntelligence from './pages/StockIntelligence';
import OptionsIntelligence from './pages/OptionsIntelligence';
import Portfolio from './pages/Portfolio';
import MutualFunds from './pages/MutualFunds';
import Commodities from './pages/Commodities';

function App() {
  return (
    <Router>
      <div className="flex h-screen bg-dark-900 overflow-hidden">
        {/* Sidebar */}
        <Sidebar />

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <Navbar />
          <main className="flex-1 overflow-y-auto p-6">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/stocks" element={<StockIntelligence />} />
              <Route path="/options" element={<OptionsIntelligence />} />
              <Route path="/portfolio" element={<Portfolio />} />
              <Route path="/mutualfunds" element={<MutualFunds />} />
              <Route path="/commodities" element={<Commodities />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  );
}

export default App;