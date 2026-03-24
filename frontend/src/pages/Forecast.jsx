import { useState } from 'react';
import { api } from '../api';
import { useApi } from '../hooks';
import { Card, PageHeader, LoadingGrid } from '../components/ui';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine, Area, AreaChart } from 'recharts';

const THRESHOLDS = {
  SO2_emission: { warning: 400, critical: 500, unit: 'ppm', label: 'SO₂', color: '#ef4444' },
  CO2_emission: { warning: 12, critical: 15, unit: 'ton/h', label: 'CO₂', color: '#3b82f6' },
  NOx_emission: { warning: 160, critical: 200, unit: 'ppm', label: 'NOx', color: '#f59e0b' },
};

export default function Forecast() {
  const [horizon, setHorizon] = useState(48);
  const { data, loading, error, refetch } = useApi(() => api.getForecast(horizon), [horizon]);

  if (loading) return <div className="space-y-6"><PageHeader title="Emission Forecast" /><LoadingGrid count={3} /></div>;
  if (error) return <div className="text-red-500 p-6">Error: {error}</div>;

  const { predictions, alerts } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <PageHeader title="Emission Forecast" subtitle={`${horizon}-hour ahead predictions with confidence intervals`} />
        <div className="flex gap-2 mb-6">
          {[24, 48, 72, 168].map((h) => (
            <button
              key={h}
              onClick={() => setHorizon(h)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${horizon === h ? 'bg-brand-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {h}h
            </button>
          ))}
        </div>
      </div>

      {alerts.length > 0 && (
        <Card>
          <h3 className="font-semibold text-red-600 mb-2">Forecast Alerts</h3>
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <div key={i} className={`p-3 rounded-lg text-sm ${a.type.includes('CRITICAL') ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                {a.message}
                {a.exceedance_probability !== undefined && (
                  <span className="ml-2 font-semibold">({(a.exceedance_probability * 100).toFixed(0)}% probability)</span>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6">
        {Object.entries(predictions).map(([key, pred], idx) => {
          const cfg = THRESHOLDS[key];
          const chartData = pred.timestamps.map((t, i) => ({
            time: t.slice(5, 16).replace('T', ' '),
            prediction: Math.round(pred.predictions[i] * 100) / 100,
            lower: Math.round(pred.lower_bound[i] * 100) / 100,
            upper: Math.round(pred.upper_bound[i] * 100) / 100,
          }));

          return (
            <Card key={key} delay={idx * 0.1}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">{cfg.label} Forecast</h3>
                <div className="text-sm text-gray-500">
                  Mean: <span className="font-semibold text-gray-800">{pred.mean.toFixed(2)} {cfg.unit}</span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} interval={Math.floor(chartData.length / 6)} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb' }} />
                  <ReferenceLine y={cfg.critical} stroke="#ef4444" strokeDasharray="5 5" label={{ value: 'Critical', position: 'right', fill: '#ef4444', fontSize: 11 }} />
                  <ReferenceLine y={cfg.warning} stroke="#f59e0b" strokeDasharray="5 5" label={{ value: 'Warning', position: 'right', fill: '#f59e0b', fontSize: 11 }} />
                  <Area type="monotone" dataKey="upper" stroke="none" fill={cfg.color} fillOpacity={0.08} />
                  <Area type="monotone" dataKey="lower" stroke="none" fill="#ffffff" fillOpacity={1} />
                  <Line type="monotone" dataKey="prediction" stroke={cfg.color} strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
