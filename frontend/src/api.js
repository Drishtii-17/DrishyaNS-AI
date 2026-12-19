const API_BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const err = await res.json()
      message = err.detail || message
    } catch {
      // ignore parse errors
    }
    throw new Error(message)
  }
  return res.json()
}

export const api = {
  getOverview: () => request('/overview'),
  getStocks: () => request('/stocks'),
  getMacro: () => request('/macro'),
  getHistory: (symbol, limit = 250) =>
    request(`/stocks/${encodeURIComponent(symbol)}/history?limit=${limit}`),
  getModels: (symbol) =>
    request(`/stocks/${encodeURIComponent(symbol)}/models`),
  getRuns: (limit = 40, symbol = '') =>
    request(`/runs?limit=${limit}${symbol ? `&symbol=${encodeURIComponent(symbol)}` : ''}`),
  getFeatures: () => request('/features'),
  getDbInfo: () => request('/db-info'),
  getWatchlist: () => request('/watchlist'),
  toggleWatchlist: (symbol, note = '') =>
    request('/watchlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ symbol, note }),
    }),
  syncData: (symbol = null, period = '5y') =>
    request('/sync', {
      method: 'POST',
      body: JSON.stringify({ symbol, period }),
    }),
  trainModels: ({ symbol, models, forecast_days = 5, test_ratio = 0.2, lstm_epochs = 14, sync_first = false }) =>
    request('/train', {
      method: 'POST',
      body: JSON.stringify({ symbol, models, forecast_days, test_ratio, lstm_epochs, sync_first }),
    }),
}

export function formatINR(value, symbol = '^NSEI') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  const num = Number(value)
  const formatted = num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return symbol === '^NSEI' ? formatted : `₹${formatted}`
}

export function formatCompact(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export function shortSymbol(symbol) {
  if (symbol === '^NSEI') return 'NIFTY 50'
  return symbol.replace('.NS', '')
}

export function modelAccent(modelName = '') {
  const n = modelName.toLowerCase()
  if (n.includes('lstm')) return { color: '#F4B13B', label: 'Deep Learning', badge: 'bg-gold/20 text-gold border-gold/40' }
  if (n.includes('xgboost')) return { color: '#E0745E', label: 'Gradient Boosting', badge: 'bg-clay/20 text-clay border-clay/40' }
  if (n.includes('random forest')) return { color: '#F2E6D6', label: 'Bagged Ensemble', badge: 'bg-sand/15 text-sand border-sand/35' }
  return { color: '#6BB8A8', label: 'Linear ML', badge: 'bg-forest-mid/60 text-sand border-sand/30' }
}
