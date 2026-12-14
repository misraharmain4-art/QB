import { useQuery } from '@tanstack/react-query';
import { TrendingUp, DollarSign, CheckCircle2, Truck } from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function DPEarningsPage() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ['dp-earnings'],
    queryFn: () => api.get('/delivery/earnings').then(r => r.data.data),
  });

  const { data: history } = useQuery({
    queryKey: ['dp-history'],
    queryFn: () => api.get('/delivery/history?limit=20').then(r => r.data.data),
  });

  if (isLoading) return <LoadingSpinner />;
  const e = summary || {};

  const cols = [
    { key: 'delivered_at', label: 'Date', render: v => v ? new Date(v).toLocaleDateString('en-IN') : '—' },
    { key: 'order_id', label: 'Order #', render: v => `#${v}` },
    { key: 'store_name', label: 'Store' },
    { key: 'customer_area', label: 'Area', render: v => v || '—' },
    { key: 'earning_amount', label: 'Earning', render: v => <span className="font-semibold text-primary">₹{Number(v).toFixed(2)}</span> },
    { key: 'assignment_status', label: 'Status', render: v => <span className="badge badge-green capitalize">{v}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="My Earnings" subtitle="Your delivery income summary" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Today"           value={`₹${Number(e.today_earnings || 0).toFixed(0)}`}  icon={TrendingUp}   color="primary" />
        <StatCard label="This Month"      value={`₹${Number(e.month_earnings || 0).toFixed(0)}`}  icon={DollarSign}   color="green"   />
        <StatCard label="Total Lifetime"  value={`₹${Number(e.total_earnings || 0).toFixed(0)}`}  icon={TrendingUp}   color="blue"    />
        <StatCard label="Total Deliveries"value={e.total_deliveries ?? 0}                          icon={CheckCircle2} color="purple"  />
      </div>

      <div>
        <h2 className="font-semibold text-text mb-3">Delivery History</h2>
        <DataTable
          columns={cols}
          rows={(history?.assignments || history || []).map(a => ({ ...a, id: a.assignment_id }))}
          emptyMessage="No completed deliveries yet."
        />
      </div>
    </div>
  );
}
