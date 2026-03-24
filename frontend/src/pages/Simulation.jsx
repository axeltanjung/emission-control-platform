import { useState } from 'react';
import { api } from '../api';
import { Card, PageHeader, SliderInput, LoadingGrid } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { motion } from 'framer-motion';

const LIMITS = { SO2_emission: 500, CO2_emission: 15, NOx_emission: 200 };
const LABELS = { SO2_emission: 'SO₂ (ppm)', CO2_emission: 'CO₂ (ton/h)', NOx_emission: 'NOx (ppm)' };
const COLORS = { SO2_emission: '#ef4444', CO2_emission: '#3b82f6', NOx_emission: '#f59e0b' };

export default function Simulation() {
  const [params, setParams] = useState({
    n_simulations: 1000,
    fuel_rate_mean: 800,
    fuel_rate_std: 60,
    sulfur_content_mean: 3.5,
    sulfur_content_std: 0.5,
  });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const res = await api.simulate(params);
      setResults(res);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Monte Carlo Simulation" subtitle="Simulate emission distributions under operational uncertainty (1000+ scenarios)" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <h3 className="font-semibold mb-4">Simulation Parameters</h3>
          <div className="space-y-4">
            <SliderInput label="Simulations" value={params.n_simulations} onChange={(v) => setParams(p => ({ ...p, n_simulations: v }))} min={100} max={5000} step={100} />
            <SliderInput label="Fuel Rate Mean" value={params.fuel_rate_mean} onChange={(v) => setParams(p => ({ ...p, fuel_rate_mean: v }))} min={500} max={1200} step={10} unit="Nm³/h" />
            <SliderInput label="Fuel Rate Std" value={params.fuel_rate_std} onChange={(v) => setParams(p => ({ ...p, fuel_rate_std: v }))} min={10} max={150} step={5} />
            <SliderInput label="Sulfur Mean" value={params.sulfur_content_mean} onChange={(v) => setParams(p => ({ ...p, sulfur_content_mean: v }))} min={1} max={7} step={0.1} unit="%" />
            <SliderInput label="Sulfur Std" value={params.sulfur_content_std} onChange={(v) => setParams(p => ({ ...p, sulfur_content_std: v }))} min={0.1} max={2} step={0.1} />
            <button onClick={run} disabled={loading} className="btn-primary w-full mt-2">
              {loading ? 'Running...' : 'Run Simulation'}
            </button>
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          {!results && !loading && (
            <Card>
              <div className="text-center py-16 text-gray-400">
                <p className="text-lg font-medium">Configure parameters and run simulation</p>
                <p className="text-sm mt-1">Results will appear here</p>
              </div>
            </Card>
          )}

          {loading && <LoadingGrid count={3} />}

          {results && Object.entries(results).map(([key, r], idx) => {
            const histData = r.histogram.counts.map((c, i) => ({
              bin: ((r.histogram.bin_edges[i] + r.histogram.bin_edges[i + 1]) / 2).toFixed(1),
              count: c,
            }));

            return (
              <Card key={key} delay={idx * 0.1}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">{LABELS[key]} Distribution</h3>
                  <div className="flex gap-4 text-sm">
                    <span className="text-gray-500">P50: <span className="font-bold text-gray-800">{r.p50}</span></span>
                    <span className="text-gray-500">P90: <span className="font-bold text-amber-600">{r.p90}</span></span>
                    <span className="text-gray-500">P95: <span className="font-bold text-red-600">{r.p95}</span></span>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={histData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="bin" tick={{ fontSize: 10 }} interval={Math.floor(histData.length / 8)} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb' }} />
                    <ReferenceLine x={r.p50.toString()} stroke="#10b981" strokeWidth={2} label={{ value: 'P50', fill: '#10b981', fontSize: 11 }} />
                    <ReferenceLine x={r.p95.toString()} stroke="#ef4444" strokeWidth={2} label={{ value: 'P95', fill: '#ef4444', fontSize: 11 }} />
                    <Bar dataKey="count" fill={COLORS[key]} radius={[2, 2, 0, 0]} opacity={0.8} />
                  </BarChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-4 gap-2 mt-3 text-center">
                  {[['Mean', r.mean], ['Std', r.std], ['Min', r.min], ['Max', r.max]].map(([l, v]) => (
                    <div key={l} className="bg-gray-50 rounded-lg p-2">
                      <p className="text-xs text-gray-400">{l}</p>
                      <p className="font-semibold text-sm">{v}</p>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
