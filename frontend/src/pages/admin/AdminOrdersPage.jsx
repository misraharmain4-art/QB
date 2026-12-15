import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, XCircle, RotateCcw } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

const STATUS_BADGE = {
  placed:           'badge-blue',
  confirmed:        'badge-blue',
  preparing:        'badge-yellow',
  ready:            'badge-yellow',
  out_for_delivery: 'badge-yellow',
  delivered:        'badge-green',
  cancelled:        'badge-red',
};

export default function AdminOrdersPage() {
  const qc = useQueryClient();
  const [search, setSearch]   = useState('');
  const [status, setStatus]   = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', search, status],
    queryFn: () => {
      const p = new URLSearchParams({ limit: 50 });
      if (search) p.set('q', search);
      if (status) p.set('status', status);
      return api.get(`/admin/orders?${p}`).then(r => r.data.data);
    },
    keepPreviousData: true,
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => api.patch(`/admin/orders/${id}/cancel`),
    onSuccess: () => { qc.invalidateQueries(['admin-orders']); toast.success('Order cancelled'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  const refundMutation = useMutation({
    mutationFn: (order_id) => api.post('/payments/refund', { order_id, reason: 'Admin initiated refund' }),
    onSuccess: () => { qc.invalidateQueries(['admin-orders']); toast.success('Refund processed'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Refund failed'),
  });

  const columns = [
    { key: 'order_id',    label: 'Order',   render: v => <span className="font-semibold">#{v}</span> },
    { key: 'customer_name', label: 'Customer', render: (v, row) => (
      <div><p className="font-medium">{v}</p><p className="text-xs text-text-muted">{row.store_name}</p></div>
    )},
    { key: 'fulfillment_type', label: 'Type', render: v => <span className="text-xs text-text-muted capitalize">{v?.replace('_',' ')}</span> },
    { key: 'order_status', label: 'Status', render: v => (
      <span className={`badge text-xs capitalize ${STATUS_BADGE[v] || 'badge-gray'}`}>{v?.replace(/_/g,' ')}</span>
    )},
    { key: 'payment_status', label: 'Payment', render: v => (
      <span className={`badge text-xs capitalize ${v === 'paid' ? 'badge-green' : v === 'pending_cod' ? 'badge-yellow' : 'badge-gray'}`}>
        {v?.replace('_',' ')}
      </span>
    )},
    { key: 'grand_total', label: 'Total', render: v => <span className="font-semibold">₹{Number(v).toFixed(0)}</span> },
    { key: 'created_at',  label: 'Date',  render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'order_id', label: 'Actions', render: (id, row) => (
      <div className="flex items-center gap-1">
        {!['cancelled','delivered','refunded'].includes(row.order_status) && (
          <button onClick={() => { if (window.confirm('Cancel this order?')) cancelMutation.mutate(id); }}
                  className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center" title="Cancel order">
            <XCircle className="w-3.5 h-3.5 text-red-400" />
          </button>
        )}
        {row.payment_status === 'paid' && row.order_status !== 'refunded' && (
          <button onClick={() => { if (window.confirm(`Refund Order #${id}?`)) refundMutation.mutate(id); }}
                  className="w-7 h-7 rounded-lg hover:bg-blue-50 flex items-center justify-center" title="Refund payment">
            <RotateCcw className="w-3.5 h-3.5 text-blue-500" />
          </button>
        )}
      </div>
    )},
  ];

  const orders = (data?.orders || data || []).map(o => ({ ...o, id: o.order_id }));

  return (
    <div className="space-y-5">
      <PageHeader title="Orders" subtitle={`${orders.length} orders`} />

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                 placeholder="Search orders…" className="input pl-9 py-2.5 text-sm" />
        </div>
        <select value={status} onChange={e => setStatus(e.target.value)} className="input text-sm py-2.5 max-w-[180px]">
          <option value="">All statuses</option>
          {['placed','confirmed','preparing','ready','out_for_delivery','delivered','cancelled'].map(s => (
            <option key={s} value={s}>{s.replace(/_/g,' ')}</option>
          ))}
        </select>
      </div>

      <DataTable columns={columns} rows={orders} loading={isLoading} emptyMessage="No orders found." />
    </div>
  );
}
