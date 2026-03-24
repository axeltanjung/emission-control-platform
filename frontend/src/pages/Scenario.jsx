import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { Card, PageHeader, SliderInput, StatusBadge } from '../components/ui';
import { motion } from 'framer-motion';

const LIMITS = { SO2_emission: 500, CO2_emission: 15, NOx_emission: 200 };
const LABELS = { SO2_emission: 'SO₂', CO2_emission: 'CO₂', NOx_emission: 'NOx' };
const UNITS = { SO2_emission: 'ppm', CO2_emission: 'ton/h', NOx_emission: 'ppm' };

export default function Scenario() {
  const [params, setParams] = useState({
    fuel_rate: 800,
    oxygen_enrichment: 25,
    scrubber_efficiency: 92,
    furnace_temperature: 1250,
    ore_feed_tph: 120,
    sulfur_content: 3.5,
    moisture_content: 6,
    esp_efficiency: 95,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const runScenario = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.runScenario(params);
      setResult(res);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [params]);

  useEffect(() => {
    const timer = setTimeout(runScenario, 400);
    return () => clearTimeout(timer);
  }, [runScenario]);

  return (
    <div className="space-y-6">
      <PageHeader title="Scenario Simulator" subtitle="Adjust operating parameters and instantly see emission impact and cost" />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-2">
          <h3 className="font-semibold mb-4">Operating Parameters</h3>
          <div className="space-y-4">
            <SliderInput label="Fuel Rate" value={params.fuel_rate} onChange={(v) => setParams(p => ({ ...p, fuel_rate: v }))} min={400} max={1500} step={10} unit="Nm³/h" />
            <SliderInput label="O₂ Enrichment" value={params.oxygen_enrichment} onChange={(v) => setParams(p => ({ ...p, oxygen_enrichment: v }))} min={21} max={40} step={0.5} unit="%" />
            <SliderInput label="Scrubber Eff." value={params.scrubber_efficiency} onChange={(v) => setParams(p => ({ ...p, scrubber_efficiency: v }))} min={60} max={99} step={0.5} unit="%" />
            <SliderInput label="ESP Eff." value={params.esp_efficiency} onChange={(v) => setParams(p => ({ ...p, esp_efficiency: v }))} min={65} max={99.5} step={0.5} unit="%" />
            <SliderInput label="Furnace Temp" value={params.furnace_temperature} onChange={(v) => setParams(p => ({ ...p, furnace_temperature: v }))} min={1050} max={1500} step={10} unit="°C" />
            <SliderInput label="Ore Feed" value={params.ore_feed_tph} onChange={(v) => setParams(p => ({ ...p, ore_feed_tph: v }))} min={60} max={200} step={5} unit="tph" />
            <SliderInput label="Sulfur Content" value={params.sulfur_content} onChange={(v) => setParams(p => ({ ...p, sulfur_content: v }))} min={0.5} max={8} step={0.1} unit="%" />
            <SliderInput label="Moisture" value={params.moisture_content} onChange={(v) => setParams(p => ({ ...p, moisture_content: v }))} min={1} max={15} step={0.5} unit="%" />
          </div>
        </Card>

        <div className="lg:col-span-3 space-y-4">
          {result && (
            <>
              <Card>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold">Predicted Emissions</h3>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Hourly Cost</p>
                    <p className="text-xl font-bold text-brand-700">{result.cost_per_hour}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {Object.entries(result.predictions).map(([key, pred]) => {
                    const comp = result.compliance[key];
                    return (
                      <motion.div
                        key={key}
                        initial={{ scale: 0.95 }}
                        animate={{ scale: 1 }}
                        className={`p-4 rounded-xl border ${comp.compliant ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}
                      >
                        <p className="text-sm font-medium text-gray-600">{LABELS[key]}</p>
                        <p className="text-2xl font-bold mt-1">
                          {pred.prediction.toFixed(2)}
                          <span className="text-sm font-normal text-gray-400 ml-1">{UNITS[key]}</span>
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <StatusBadge status={comp.compliant ? 'SAFE' : 'CRITICAL'} />
                          <span className="text-xs text-gray-400">Margin: {comp.margin_pct}%</span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          CI: [{pred.lower_bound.toFixed(1)}, {pred.upper_bound.toFixed(1)}]
                        </p>
                      </motion.div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <h3 className="font-semibold mb-3">Top Emission Drivers (this scenario)</h3>
                {Object.entries(result.contributions).map(([key, contribs]) => (
                  <div key={key} className="mb-4">
                    <p className="text-sm font-medium text-gray-600 mb-2">{LABELS[key]}</p>
                    <div className="space-y-1">
                      {contribs.slice(0, 5).map((c, i) => {
                        const maxAbs = Math.abs(contribs[0]?.shap_value || 1);
                        const width = Math.min(Math.abs(c.shap_value) / maxAbs * 100, 100);
                        const positive = c.shap_value > 0;
                        return (
                          <div key={i} className="flex items-center gap-2 text-sm">
                            <span className="w-36 text-xs text-gray-500 truncate text-right">{c.label}</span>
                            <div className="flex-1 h-4 bg-gray-100 rounded relative overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${width}%` }}
                                transition={{ duration: 0.5 }}
                                className={`h-full rounded ${positive ? 'bg-red-400' : 'bg-emerald-400'}`}
                              />
                            </div>
                            <span className={`text-xs font-mono w-16 text-right ${positive ? 'text-red-600' : 'text-emerald-600'}`}>
                              {c.shap_value > 0 ? '+' : ''}{c.shap_value.toFixed(3)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </Card>
            </>
          )}
          {loading && !result && (
            <Card>
              <div className="animate-pulse space-y-4">
                <div className="h-6 bg-gray-200 rounded w-1/3" />
                <div className="h-32 bg-gray-200 rounded" />
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
