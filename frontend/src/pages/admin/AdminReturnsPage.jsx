import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, RotateCcw, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

export default function AdminReturnsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('requests');

  const { data: returnsData, isLoading } = useQuery({
    queryKey: ['admin-returns'],
    queryFn: () => api.get('/returns/admin').then((r) => r.data.data),
  });

  const { data: policiesData } = useQuery({
    queryKey: ['return-policies'],
    queryFn: () => api.get('/returns/policies').then((r) => r.data.data),
    enabled: tab === 'policies',
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, action }) => api.patch(`/returns/admin/${id}/resolve`, { action }),
    onSuccess: () => {
      qc.invalidateQueries(['admin-returns']);
      toast.success('Return request resolved');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Action failed'),
  });

  const returns = (returnsData?.returns || []).map((r) => ({ ...r, id: r.return_id }));
  const policies = (policiesData?.policies || []).map((p) => ({ ...p, id: p.policy_id }));

  const reqColumns = [
    { key: 'return_id', label: 'Req #', render: (v) => `#${v}` },
    { key: 'order_id', label: 'Order', render: (v) => `#${v}` },
    { key: 'store_name', label: 'Store' },
    { key: 'customer_name', label: 'Customer' },
    { key: 'request_type', label: 'Type', render: (v) => <span className="badge badge-blue text-xs capitalize">{v}</span> },
    { key: 'refund_amount', label: 'Amount', render: (v) => `₹${Number(v || 0).toFixed(0)}` },
    { key: 'status', label: 'Status', render: (v) => <span className="badge badge-yellow text-xs capitalize">{v?.replace(/_/g, ' ')}</span> },
    {
      key: 'return_id',
      label: 'Resolve',
      render: (id, r) =>
        !['refund_completed', 'replacement_dispatched', 'exchange_completed', 'rejected', 'cancelled'].includes(r.status) ? (
          <div className="flex gap-1.5 flex-wrap">
            <button onClick={() => resolveMutation.mutate({ id, action: 'approve_refund' })} className="btn-primary py-1 px-2 text-xs">
              Refund
            </button>
            <button onClick={() => resolveMutation.mutate({ id, action: 'create_exchange' })} className="btn-outline py-1 px-2 text-xs gap-1">
              <RefreshCw className="w-3 h-3" /> Exchange
            </button>
            <button onClick={() => resolveMutation.mutate({ id, action: 'reject' })} className="btn-outline py-1 px-2 text-xs text-red-500 border-red-200">
              Reject
            </button>
          </div>
        ) : (
          <span className="text-xs text-text-muted">Closed</span>
        ),
    },
  ];

  const policyColumns = [
    { key: 'category_slug', label: 'Category', render: (v) => <span className="font-mono text-xs">{v}</span> },
    { key: 'policy_name', label: 'Policy Name' },
    { key: 'return_window_hours', label: 'Window', render: (v) => `${v}h` },
    { key: 'food_safety_quarantine', label: 'Safety Quarantine', render: (v) => (v ? 'Yes (Never Resell)' : 'Standard') },
    { key: 'description', label: 'Rules' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Returns, Exchanges & Safety Policies"
        subtitle="Process refunds/exchanges, audit store inspections, and review category return policies"
      />

      <div className="flex gap-2">
        <button
          onClick={() => setTab('requests')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold border flex items-center gap-1.5 ${
            tab === 'requests' ? 'bg-primary text-white border-primary' : 'border-border text-text-muted'
          }`}
        >
          <RotateCcw className="w-4 h-4" /> Return Requests ({returns.length})
        </button>
        <button
          onClick={() => setTab('policies')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold border flex items-center gap-1.5 ${
            tab === 'policies' ? 'bg-primary text-white border-primary' : 'border-border text-text-muted'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Category Return Policies
        </button>
      </div>

      {tab === 'requests' ? (
        <DataTable columns={reqColumns} rows={returns} loading={isLoading} emptyMessage="No return requests found." />
      ) : (
        <DataTable columns={policyColumns} rows={policies} emptyMessage="No return policies configured." />
      )}
    </div>
  );
}
