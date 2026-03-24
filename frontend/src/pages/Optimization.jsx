import { useState } from 'react';
import { api } from '../api';
import { Card, PageHeader, SliderInput } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts';
import { motion } from 'framer-motion';

const LABELS = { SO2_emission: 'SO₂', CO2_emission: 'CO₂', NOx_emission: 'NOx' };

export default function Optimization() {
  const [params, setParams] = useState({
    current_fuel_rate: 800,
    current_oxygen_enrichment: 25,
    current_scrubber_efficiency: 92,
    production_target_tph: 100,
    so2_weight: 0.4,
    co2_weight: 0.3,
    nox_weight: 0.3,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const optimize = async () => {
    setLoading(true);
    try {
      const res = await api.optimize(params);
      setResult(res);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const reductionChart = result
    ? Object.entries(result.emission_reduction).map(([key, r]) => ({
        name: LABELS[key],
        current: r.current,
        optimized: r.optimized,
        reduction: r.reduction_pct,
      }))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Optimization Engine" subtitle="Find optimal operating parameters to minimize emissions while controlling cost" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <h3 className="font-semibold mb-4">Current Settings</h3>
          <div className="space-y-4">
            <SliderInput label="Current Fuel Rate" value={params.current_fuel_rate} onChange={(v) => setParams(p => ({ ...p, current_fuel_rate: v }))} min={500} max={1200} step={10} unit="Nm³/h" />
            <SliderInput label="Current O₂ Enrichment" value={params.current_oxygen_enrichment} onChange={(v) => setParams(p => ({ ...p, current_oxygen_enrichment: v }))} min={21} max={38} step={0.5} unit="%" />
            <SliderInput label="Current Scrubber Eff." value={params.current_scrubber_efficiency} onChange={(v) => setParams(p => ({ ...p, current_scrubber_efficiency: v }))} min={75} max={98} step={0.5} unit="%" />
            <SliderInput label="Production Target" value={params.production_target_tph} onChange={(v) => setParams(p => ({ ...p, production_target_tph: v }))} min={50} max={200} step={5} unit="tph" />

            <div className="pt-2 border-t border-gray-100">
              <p className="text-sm font-medium text-gray-600 mb-2">Emission Weights</p>
              <SliderInput label="SO₂ Weight" value={params.so2_weight} onChange={(v) => setParams(p => ({ ...p, so2_weight: v }))} min={0} max={1} step={0.05} />
              <SliderInput label="CO₂ Weight" value={params.co2_weight} onChange={(v) => setParams(p => ({ ...p, co2_weight: v }))} min={0} max={1} step={0.05} />
              <SliderInput label="NOx Weight" value={params.nox_weight} onChange={(v) => setParams(p => ({ ...p, nox_weight: v }))} min={0} max={1} step={0.05} />
            </div>

            <button onClick={optimize} disabled={loading} className="btn-primary w-full mt-2">
              {loading ? 'Optimizing...' : 'Find Optimal Setting'}
            </button>
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-4">
          {!result && !loading && (
            <Card>
              <div className="text-center py-16 text-gray-400">
                <p className="text-lg font-medium">Click "Find Optimal Setting" to run optimizer</p>
                <p className="text-sm mt-1">Uses differential evolution to minimize emissions under constraints</p>
              </div>
            </Card>
          )}

          {loading && (
            <Card>
              <div className="flex items-center justify-center py-16">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600" />
                <span className="ml-3 text-gray-500">Running optimization...</span>
              </div>
            </Card>
          )}

          {result && (
            <>
              <Card>
                <h3 className="font-semibold mb-4">Recommended Parameters</h3>
                <div className="grid grid-cols-3 gap-4">
                  {Object.entries(result.recommendations).map(([key, rec]) => (
                    <motion.div
                      key={key}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-brand-50 border border-brand-100 rounded-xl p-4"
                    >
                      <p className="text-sm text-gray-600 capitalize">{key.replace(/_/g, ' ')}</p>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-lg font-bold text-brand-700">{rec.optimal}</span>
                        <span className="text-xs text-gray-400">{rec.unit}</span>
                      </div>
                      <p className={`text-xs mt-1 ${rec.change > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                        {rec.change > 0 ? '+' : ''}{rec.change} from current ({rec.current})
                      </p>
                    </motion.div>
                  ))}
                </div>
              </Card>

              <Card>
                <h3 className="font-semibold mb-4">Emission Reduction</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={reductionChart} barGap={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 13 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb' }} />
                    <Legend />
                    <Bar dataKey="current" fill="#94a3b8" name="Current" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="optimized" fill="#10b981" name="Optimized" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-3 gap-4 mt-3">
                  {reductionChart.map((r) => (
                    <div key={r.name} className="text-center bg-emerald-50 rounded-lg p-2">
                      <p className="text-sm text-gray-600">{r.name}</p>
                      <p className="text-lg font-bold text-emerald-600">-{r.reduction}%</p>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <h3 className="font-semibold mb-3">Cost Analysis</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Current Cost/hour</span>
                      <span className="font-semibold">{result.cost_analysis.current_cost_per_hour}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Optimal Cost/hour</span>
                      <span className="font-semibold text-brand-700">{result.cost_analysis.optimal_cost_per_hour}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2">
                      <span className="text-gray-500">Difference</span>
                      <span className="font-semibold">{result.cost_analysis.cost_difference}</span>
                    </div>
                  </div>
                </Card>

                <Card>
                  <h3 className="font-semibold mb-3">Compliance Status</h3>
                  <div className="space-y-2">
                    {Object.entries(result.compliance).map(([key, c]) => (
                      <div key={key} className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">{LABELS[key]}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{c.optimized_value}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${c.compliant ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                            {c.compliant ? 'OK' : 'OVER'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
