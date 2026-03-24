import { motion } from 'framer-motion';
import clsx from 'clsx';

export function Card({ children, className, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className={clsx('card', className)}
    >
      {children}
    </motion.div>
  );
}

export function StatusBadge({ status }) {
  const cls = status === 'SAFE' ? 'badge-safe' : status === 'WARNING' ? 'badge-warning' : 'badge-critical';
  return <span className={cls}>{status}</span>;
}

export function KpiCard({ title, value, unit, status, delay = 0 }) {
  const borderColor = status === 'SAFE' ? 'border-l-emerald-400' : status === 'WARNING' ? 'border-l-amber-400' : 'border-l-red-400';
  return (
    <Card className={clsx('border-l-4', borderColor)} delay={delay}>
      <p className="text-sm text-gray-500 mb-1">{title}</p>
      <p className="text-2xl font-bold tracking-tight">
        {typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : value}
        <span className="text-sm font-normal text-gray-400 ml-1">{unit}</span>
      </p>
      {status && <StatusBadge status={status} />}
    </Card>
  );
}

export function Skeleton({ className }) {
  return <div className={clsx('animate-pulse bg-gray-200 rounded-xl', className)} />;
}

export function LoadingGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );
}

export function SliderInput({ label, value, onChange, min, max, step = 1, unit = '' }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <label className="text-gray-600">{label}</label>
        <span className="font-medium text-gray-900">{value} {unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-brand-600"
      />
      <div className="flex justify-between text-xs text-gray-400">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

export function AlertBanner({ alert }) {
  const bg = alert.type.includes('CRITICAL') ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200';
  const text = alert.type.includes('CRITICAL') ? 'text-red-700' : 'text-amber-700';
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className={clsx('p-3 rounded-xl border', bg)}
    >
      <p className={clsx('text-sm font-medium', text)}>{alert.message}</p>
    </motion.div>
  );
}
