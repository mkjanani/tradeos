import axios from 'axios';

const BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,  // 2 minutes
});

export const stockAPI = {
  analyze: (symbol, profile) =>
    api.post('/api/stocks/analyze', { symbol, profile }),

  intraday: (symbol, profile) =>
    api.post('/api/stocks/intraday', { symbol, profile }),

  predict: (symbol, profile) =>
    api.post('/api/stocks/predict', { symbol, profile }),

  scanner: (filters) =>
    api.post('/api/stocks/scanner', filters),

  marketMood: () =>
    api.get('/api/market/mood'),

  backtest: (symbol, profile) =>
  api.post('/api/stocks/backtest', { symbol, profile }),
};

export const optionsAPI = {
  analyze: (symbol, expiry, market_view, profile) =>
    api.post('/api/options/analyze', { symbol, expiry, market_view, profile }),
};



export default api;