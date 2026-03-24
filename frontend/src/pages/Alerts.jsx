import { api } from '../api';
import { useApi } from '../hooks';
import { Card, PageHeader, LoadingGrid, StatusBadge } from '../components/ui';
import { motion } from 'framer-motion';

const LABELS = { SO2_emission: 'SO₂', CO2_emission: 'CO₂', NOx_emission: 'NOx' };

export default function Alerts() {
  const { data, loading, error, refetch } = useApi(() => api.getAlerts());

  if (loading) return <div className="space-y-6"><PageHeader title="Alerts" /><LoadingGrid count={3} /></div>;
  if (error) return <div className="text-red-500 p-6">Error: {error}</div>;

  const { current_alerts, forecast_alerts, compliance } = data;
  const allAlerts = [...current_alerts, ...forecast_alerts];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <PageHeader title="Alerts & Compliance" subtitle="Regulatory threshold monitoring and violation risk assessment" />
        <button onClick={refetch} className="btn-secondary mb-6">Refresh</button>
      </div>

      <Card>
        <h3 className="font-semibold mb-4">Compliance Overview</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Object.entries(compliance).map(([key, c]) => (
            <div key={key} className="border rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium">{LABELS[key] || key}</h4>
                <StatusBadge status={c.status} />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Current</span>
                  <span className="font-semibold">{c.current_value} {c.unit}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Warning</span>
                  <span className="text-amber-600">{c.warning_threshold} {c.unit}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Critical</span>
                  <span className="text-red-600">{c.critical_threshold} {c.unit}</span>
                </div>
                <div className="relative h-4 bg-gray-100 rounded-full overflow-hidden mt-2">
                  <div className="absolute h-full bg-amber-200" style={{ left: `${(c.warning_threshold / c.critical_threshold) * 100}%`, width: `${((c.critical_threshold - c.warning_threshold) / c.critical_threshold) * 100}%` }} />
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min((c.current_value / c.critical_threshold) * 100, 100)}%` }}
                    transition={{ duration: 0.8 }}
                    className={`absolute h-full rounded-full ${c.status === 'SAFE' ? 'bg-emerald-400' : c.status === 'WARNING' ? 'bg-amber-400' : 'bg-red-400'}`}
                  />
                </div>
                <p className="text-xs text-gray-400 text-right">Margin: {c.margin_pct}%</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h3 className="font-semibold mb-4">
          Active Alerts
          {allAlerts.length > 0 && (
            <span className="ml-2 text-sm font-normal text-gray-400">({allAlerts.length} alert{allAlerts.length !== 1 ? 's' : ''})</span>
          )}
        </h3>
        {allAlerts.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-lg font-medium">All Clear</p>
            <p className="text-sm mt-1">No active alerts at this time</p>
          </div>
        ) : (
          <div className="space-y-3">
            {allAlerts.map((alert, i) => {
              const isCrit = alert.type.includes('CRITICAL');
              const isForecast = alert.type.includes('FORECAST');
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`p-4 rounded-xl border ${isCrit ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded ${isCrit ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                          {alert.type}
                        </span>
                        {isForecast && <span className="text-xs text-gray-400">Predictive</span>}
                      </div>
                      <p className={`text-sm font-medium ${isCrit ? 'text-red-700' : 'text-amber-700'}`}>
                        {alert.message}
                      </p>
                    </div>
                    {alert.hours_ahead && (
                      <span className="text-xs bg-white px-2 py-1 rounded-lg border whitespace-nowrap">
                        in {alert.hours_ahead}h
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
