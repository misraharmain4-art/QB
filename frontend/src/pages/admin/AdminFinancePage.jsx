import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrendingUp, DollarSign, Clock, Download, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function AdminFinancePage() {
  const qc = useQueryClient();

  const { data: summary, isLoading } = useQuery({
    queryKey: ['admin-finance-summary'],
    queryFn: () => api.get('/admin/finance/summary').then(r => r.data.data),
  });

  const { data: settlements } = useQuery({
    queryKey: ['admin-settlements'],
    queryFn: () => api.get('/admin/finance/settlements?limit=20').then(r => r.data.data),
  });

  const { data: txData } = useQuery({
    queryKey: ['admin-transactions'],
    queryFn: () => api.get('/admin/finance/transactions?limit=20').then(r => r.data.data),
  });

  const settleMutation = useMutation({
    mutationFn: (id) => api.post(`/admin/finance/settlements/${id}/mark-settled`),
    onSuccess: () => { qc.invalidateQueries(['admin-settlements']); toast.success('Settlement marked as completed'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  if (isLoading) return <LoadingSpinner />;
  const s = summary || {};

  const settlementCols = [
    { key: 'settlement_id', label: 'ID',   render: v => `#${v}` },
    { key: 'beneficiary_type', label: 'For', render: v => <span className="badge badge-blue capitalize">{v?.replace('_',' ')}</span> },
    { key: 'beneficiary_name', label: 'Name', render: v => v || '—' },
    { key: 'amount', label: 'Amount', render: v => <span className="font-semibold">₹{Number(v).toFixed(2)}</span> },
    { key: 'settlement_status', label: 'Status', render: v => (
      <span className={`badge text-xs capitalize ${v === 'completed' ? 'badge-green' : 'badge-yellow'}`}>{v}</span>
    )},
    { key: 'created_at', label: 'Date', render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'settlement_id', label: 'Action', render: (id, row) =>
      row.settlement_status === 'pending' && (
        <button onClick={() => settleMutation.mutate(id)}
                className="text-xs btn-primary py-1.5 px-3">Mark Settled</button>
      )
    },
  ];

  const txCols = [
    { key: 'created_at',      label: 'Date',  render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'order_id',        label: 'Order', render: v => `#${v}` },
    { key: 'beneficiary_type',label: 'For',   render: v => <span className="badge badge-gray text-xs capitalize">{v?.replace('_',' ')}</span> },
    { key: 'transaction_type',label: 'Type',  render: v => <span className="badge badge-blue text-xs capitalize">{v}</span> },
    { key: 'amount',          label: 'Amount',render: v => <span className="font-semibold">₹{Number(v).toFixed(2)}</span> },
    { key: 'status',          label: 'Status',render: v => (
      <span className={`badge text-xs capitalize ${v === 'completed' ? 'badge-green' : 'badge-yellow'}`}>{v}</span>
    )},
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Management"
        subtitle="Platform revenue, commissions and settlements"
        action={
          <button
            type="button"
            onClick={async () => {
              const res = await api.get('/admin/finance/report?format=csv', { responseType: 'blob' });
              const url = URL.createObjectURL(res.data);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'admin-finance-report.csv';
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
        <StatCard label="Gross Merchandise"      value={`₹${Number(s.total_gmv || 0).toFixed(0)}`}         icon={TrendingUp}   color="primary" />
        <StatCard label="Platform Revenue"       value={`₹${Number(s.platform_revenue || 0).toFixed(0)}`}  icon={DollarSign}   color="green"   />
        <StatCard label="Pending Settlements"    value={`₹${Number(s.pending_settlements || 0).toFixed(0)}`} icon={Clock}       color="yellow"  />
        <StatCard label="Settled This Month"     value={`₹${Number(s.settled_this_month || 0).toFixed(0)}`} icon={CheckCircle2} color="blue"   />
      </div>

      {/* Commission breakdown */}
      <div className="card p-5">
        <h2 className="font-semibold text-text mb-4">Platform Configuration</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {[
            { label: 'Commission Rate',          value: `${s.commission_rate || 5}%` },
            { label: 'Platform Fee (flat)',       value: `₹${s.platform_fee_flat || 10}` },
            { label: 'Base Delivery Fee',         value: `₹${s.delivery_fee_base || 20}` },
            { label: 'DP Base Earning',           value: `₹${s.dp_earn_base || 20}` },
          ].map(({ label, value }) => (
            <div key={label} className="bg-background rounded-xl p-3">
              <p className="text-xs text-text-muted">{label}</p>
              <p className="text-lg font-bold text-text mt-1">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pending settlements */}
      <div>
        <h2 className="font-semibold text-text mb-3">Settlements</h2>
        <DataTable
          columns={settlementCols}
          rows={(settlements?.settlements || settlements || []).map(s => ({ ...s, id: s.settlement_id }))}
          emptyMessage="No settlements found."
        />
      </div>

      {/* Transactions */}
      <div>
        <h2 className="font-semibold text-text mb-3">Recent Transactions</h2>
        <DataTable
          columns={txCols}
          rows={(txData?.transactions || txData || []).map(t => ({ ...t, id: t.transaction_id }))}
          emptyMessage="No transactions found."
        />
      </div>
    </div>
  );
}
