import { api } from '../api';
import { useApi } from '../hooks';
import { Card, PageHeader, LoadingGrid } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const COLORS_MAP = {
  SO2_emission: { primary: '#ef4444', gradient: ['#fca5a5', '#ef4444', '#b91c1c'] },
  CO2_emission: { primary: '#3b82f6', gradient: ['#93c5fd', '#3b82f6', '#1d4ed8'] },
  NOx_emission: { primary: '#f59e0b', gradient: ['#fcd34d', '#f59e0b', '#b45309'] },
};

const LABELS = { SO2_emission: 'SO₂', CO2_emission: 'CO₂', NOx_emission: 'NOx' };

export default function Drivers() {
  const { data, loading, error } = useApi(() => api.getDrivers());

  if (loading) return <div className="space-y-6"><PageHeader title="Emission Drivers" /><LoadingGrid count={3} /></div>;
  if (error) return <div className="text-red-500 p-6">Error: {error}</div>;

  return (
    <div className="space-y-6">
      <PageHeader title="Emission Driver Analysis" subtitle="SHAP-based feature importance showing what drives each emission type" />

      <div className="grid grid-cols-1 gap-6">
        {Object.entries(data).map(([key, features], idx) => {
          const top10 = features.slice(0, 10);
          const maxVal = top10[0]?.importance || 1;
          const chartData = top10.map((f) => ({
            name: f.label,
            importance: f.importance,
            pct: ((f.importance / maxVal) * 100).toFixed(1),
          })).reverse();

          return (
            <Card key={key} delay={idx * 0.1}>
              <h3 className="text-lg font-semibold mb-4">
                Top Drivers for {LABELS[key]} Emissions
              </h3>
              <ResponsiveContainer width="100%" height={380}>
                <BarChart data={chartData} layout="vertical" margin={{ left: 140 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={130} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb' }}
                    formatter={(v) => [v.toFixed(4), 'SHAP Importance']}
                  />
                  <Bar dataKey="importance" radius={[0, 6, 6, 0]} barSize={22}>
                    {chartData.map((_, i) => {
                      const ratio = i / (chartData.length - 1 || 1);
                      const colors = COLORS_MAP[key].gradient;
                      const color = ratio < 0.5 ? colors[0] : ratio < 0.8 ? colors[1] : colors[2];
                      return <Cell key={i} fill={color} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
