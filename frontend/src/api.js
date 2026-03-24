const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  getDashboard: () => request('/dashboard'),
  getForecast: (horizon = 48) => request(`/forecast?horizon=${horizon}`),
  simulate: (params) => request('/simulate', { method: 'POST', body: JSON.stringify(params) }),
  getDrivers: () => request('/drivers'),
  runScenario: (params) => request('/scenario', { method: 'POST', body: JSON.stringify(params) }),
  optimize: (params) => request('/optimize', { method: 'POST', body: JSON.stringify(params) }),
  getAlerts: () => request('/alerts'),
  getModelMetrics: () => request('/model-metrics'),
  getTimeseries: (hours = 720) => request(`/timeseries?hours=${hours}`),
};
