/**
 * StatCard – reusable KPI tile for all dashboards.
 */
export default function StatCard({ label, value, sub, icon: Icon, color = 'primary', trend }) {
  const colorMap = {
    primary: { bg: 'bg-primary/10',  text: 'text-primary',  icon: 'text-primary'  },
    yellow:  { bg: 'bg-yellow-50',   text: 'text-yellow-700',icon: 'text-yellow-600'},
    red:     { bg: 'bg-red-50',      text: 'text-red-600',   icon: 'text-red-500'  },
    blue:    { bg: 'bg-blue-50',     text: 'text-blue-700',  icon: 'text-blue-600' },
    green:   { bg: 'bg-green-50',    text: 'text-green-700', icon: 'text-green-600'},
    purple:  { bg: 'bg-purple-50',   text: 'text-purple-700',icon: 'text-purple-600'},
  };
  const c = colorMap[color] || colorMap.primary;

  return (
    <div className="card p-5 flex items-start gap-4">
      {Icon && (
        <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center shrink-0`}>
          <Icon className={`w-5 h-5 ${c.icon}`} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-text-muted font-medium uppercase tracking-wide">{label}</p>
        <p className={`text-2xl font-bold font-display mt-0.5 ${c.text}`}>{value ?? '—'}</p>
        {sub && <p className="text-xs text-text-muted mt-0.5">{sub}</p>}
        {trend != null && (
          <p className={`text-xs font-semibold mt-1 ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
            {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}% vs last month
          </p>
        )}
      </div>
    </div>
  );
}
