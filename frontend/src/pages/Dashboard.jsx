import { api } from '../api';
import { useApi } from '../hooks';
import { Card, KpiCard, LoadingGrid, PageHeader, AlertBanner } from '../components/ui';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { motion } from 'framer-motion';

export default function Dashboard() {
  const { data, loading, error } = useApi(() => api.getDashboard());

  if (loading) return <div className="space-y-6"><PageHeader title="Dashboard" /><LoadingGrid count={4} /><LoadingGrid count={2} /></div>;
  if (error) return <div className="text-red-500 p-6">Error: {error}</div>;

  const { kpis, compliance, alerts, trend } = data;

  const trendData = trend.timestamps.map((t, i) => ({
    time: t.slice(5, 16).replace('T', ' '),
    SO2: trend.SO2[i],
    CO2: trend.CO2[i],
    NOx: trend.NOx[i],
  }));

  const displayTrend = trendData.filter((_, i) => i % 4 === 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Emission Dashboard" subtitle="Real-time monitoring of smelter emissions and compliance" />

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((a, i) => <AlertBanner key={i} alert={a} />)}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="SO₂ Emission" value={kpis.SO2_current} unit="ppm" status={compliance.SO2_emission?.status} delay={0} />
        <KpiCard title="CO₂ Emission" value={kpis.CO2_current} unit="ton/h" status={compliance.CO2_emission?.status} delay={0.05} />
        <KpiCard title="NOx Emission" value={kpis.NOx_current} unit="ppm" status={compliance.NOx_emission?.status} delay={0.1} />
        <KpiCard title="Furnace Temp" value={kpis.furnace_temperature} unit="°C" delay={0.15} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard title="24h Avg SO₂" value={kpis.SO2_24h_avg} unit="ppm" delay={0.2} />
        <KpiCard title="Fuel Rate" value={kpis.fuel_rate} unit="Nm³/h" delay={0.25} />
        <KpiCard title="Scrubber Eff." value={kpis.scrubber_efficiency} unit="%" delay={0.3} />
      </div>

      <Card delay={0.35}>
        <h3 className="text-lg font-semibold mb-4">Emission Trends (7 days)</h3>
        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={displayTrend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} interval={Math.floor(displayTrend.length / 8)} />
            <YAxis yAxisId="ppm" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="tph" orientation="right" tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb' }} />
            <Legend />
            <Line yAxisId="ppm" type="monotone" dataKey="SO2" stroke="#ef4444" strokeWidth={2} dot={false} name="SO₂ (ppm)" />
            <Line yAxisId="tph" type="monotone" dataKey="CO2" stroke="#3b82f6" strokeWidth={2} dot={false} name="CO₂ (t/h)" />
            <Line yAxisId="ppm" type="monotone" dataKey="NOx" stroke="#f59e0b" strokeWidth={2} dot={false} name="NOx (ppm)" />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Object.entries(compliance).map(([key, c], i) => (
          <Card key={key} delay={0.4 + i * 0.05}>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-medium text-sm text-gray-600">{key.replace('_emission', '').replace('_', ' ')}</h4>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.status === 'SAFE' ? 'bg-emerald-50 text-emerald-600' : c.status === 'WARNING' ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'}`}>
                {c.status}
              </span>
            </div>
            <div className="relative h-3 bg-gray-100 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min((c.current_value / c.critical_threshold) * 100, 100)}%` }}
                transition={{ duration: 0.8 }}
                className={`h-full rounded-full ${c.status === 'SAFE' ? 'bg-emerald-400' : c.status === 'WARNING' ? 'bg-amber-400' : 'bg-red-400'}`}
              />
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>{c.current_value} {c.unit}</span>
              <span>Limit: {c.critical_threshold} {c.unit}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
