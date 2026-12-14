import { useQuery } from '@tanstack/react-query';
import { TrendingUp, DollarSign, Clock, CheckCircle2, Download } from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function SKEarningsPage() {
  const { data: summary, isLoading: sLoading } = useQuery({
    queryKey: ['sk-finance-summary'],
    queryFn: () => api.get('/shopkeeper/finance/summary').then(r => r.data.data),
  });

  const { data: txData, isLoading: txLoading } = useQuery({
    queryKey: ['sk-transactions'],
    queryFn: () => api.get('/shopkeeper/finance/transactions?limit=20').then(r => r.data.data),
  });

  const { data: settlements } = useQuery({
    queryKey: ['sk-settlements'],
    queryFn: () => api.get('/shopkeeper/finance/settlements?limit=10').then(r => r.data.data),
  });

  if (sLoading) return <LoadingSpinner />;

  const s = summary || {};

  const txColumns = [
    { key: 'created_at', label: 'Date', render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'transaction_type', label: 'Type', render: v => <span className="badge badge-blue capitalize">{v}</span> },
    { key: 'amount', label: 'Amount', render: v => <span className="font-semibold">₹{Number(v).toFixed(2)}</span> },
    { key: 'status', label: 'Status', render: v => (
      <span className={`badge ${v === 'completed' ? 'badge-green' : 'badge-yellow'}`}>{v}</span>
    )},
    { key: 'reference_id', label: 'Reference', render: v => <span className="text-xs text-text-muted">{v || '—'}</span> },
  ];

  const settlementColumns = [
    { key: 'created_at', label: 'Date', render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'amount', label: 'Amount', render: v => <span className="font-semibold text-primary">₹{Number(v).toFixed(2)}</span> },
    { key: 'settlement_status', label: 'Status', render: v => (
      <span className={`badge ${v === 'completed' ? 'badge-green' : v === 'pending' ? 'badge-yellow' : 'badge-gray'}`}>
        {v}
      </span>
    )},
    { key: 'settlement_reference', label: 'Reference', render: v => <span className="text-xs text-text-muted">{v || 'Pending'}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Earnings"
        subtitle="Your revenue, commissions and settlements"
        action={
          <button
            type="button"
            onClick={async () => {
              const res = await api.get('/shopkeeper/finance/report?format=csv', { responseType: 'blob' });
              const url = URL.createObjectURL(res.data);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'shopkeeper-finance-report.csv';
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="btn-outline text-sm gap-2"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Earnings"       value={`₹${Number(s.total_earnings || 0).toFixed(0)}`}    icon={TrendingUp}   color="primary" />
        <StatCard label="This Month"           value={`₹${Number(s.month_earnings || 0).toFixed(0)}`}   icon={DollarSign}   color="green"   />
        <StatCard label="Pending Settlement"   value={`₹${Number(s.pending_settlement || 0).toFixed(0)}`} icon={Clock}       color="yellow"  />
        <StatCard label="Settled"              value={`₹${Number(s.settled_amount || 0).toFixed(0)}`}   icon={CheckCircle2} color="blue"    />
      </div>

      {/* Commission info */}
      <div className="card p-5">
        <h2 className="font-semibold text-text mb-3">Commission Breakdown</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="bg-background rounded-xl p-4">
            <p className="text-text-muted">Platform Commission</p>
            <p className="text-xl font-bold text-text mt-1">{s.commission_rate || 5}%</p>
            <p className="text-xs text-text-muted mt-0.5">of product subtotal</p>
          </div>
          <div className="bg-background rounded-xl p-4">
            <p className="text-text-muted">Total Commission Paid</p>
            <p className="text-xl font-bold text-text mt-1">₹{Number(s.total_commission || 0).toFixed(0)}</p>
          </div>
          <div className="bg-background rounded-xl p-4">
            <p className="text-text-muted">Net Payout</p>
            <p className="text-xl font-bold text-primary mt-1">₹{Number(s.net_payout || 0).toFixed(0)}</p>
            <p className="text-xs text-text-muted mt-0.5">after all deductions</p>
          </div>
        </div>
      </div>

      {/* Transactions */}
      <div>
        <h2 className="font-semibold text-text mb-3">Recent Transactions</h2>
        <DataTable
          columns={txColumns}
          rows={(txData?.transactions || txData || []).map(t => ({ ...t, id: t.transaction_id }))}
          loading={txLoading}
          emptyMessage="No transactions yet."
        />
      </div>

      {/* Settlements */}
      <div>
        <h2 className="font-semibold text-text mb-3">Settlements</h2>
        <DataTable
          columns={settlementColumns}
          rows={(settlements?.settlements || settlements || []).map(s => ({ ...s, id: s.settlement_id }))}
          emptyMessage="No settlements yet."
        />
      </div>
    </div>
  );
}
