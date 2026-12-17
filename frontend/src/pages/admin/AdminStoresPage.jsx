import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, CheckCircle2, XCircle, Ban, Store } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

const STATUS_BADGE = {
  pending:   'badge-yellow',
  approved:  'badge-green',
  rejected:  'badge-red',
  suspended: 'badge-red',
};

export default function AdminStoresPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-stores', search, status],
    queryFn: () => {
      const p = new URLSearchParams({ limit: 50 });
      if (search) p.set('q', search);
      if (status) p.set('approval_status', status);
      return api.get(`/admin/stores?${p}`).then(r => r.data.data);
    },
    keepPreviousData: true,
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, action }) => api.patch(`/admin/stores/${id}/${action}`),
    onSuccess: () => { qc.invalidateQueries(['admin-stores']); toast.success('Store updated'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  const columns = [
    { key: 'store_id',    label: 'ID',    render: v => <span className="text-xs text-text-muted">#{v}</span> },
    { key: 'store_name',  label: 'Store', render: (v, row) => (
      <div className="flex items-center gap-2.5">
        {row.store_logo_url ? (
          <img src={row.store_logo_url} alt={v} className="w-9 h-9 rounded-lg object-cover shrink-0" />
        ) : (
          <div className="w-9 h-9 rounded-lg bg-mint flex items-center justify-center shrink-0">
            <Store className="w-4 h-4 text-primary" />
          </div>
        )}
        <div>
          <p className="font-medium text-text">{v}</p>
          <p className="text-xs text-text-muted">{row.pincode} · {row.city_name}</p>
        </div>
      </div>
    )},
    { key: 'owner_name',  label: 'Owner', render: (v, row) => (
      <div>
        <p className="text-sm text-text">{v}</p>
        <p className="text-xs text-text-muted">{row.owner_email}</p>
      </div>
    )},
    { key: 'approval_status', label: 'Status', render: v => (
      <span className={`badge text-xs capitalize ${STATUS_BADGE[v] || 'badge-gray'}`}>{v}</span>
    )},
    { key: 'avg_rating', label: 'Rating', render: v => v > 0 ? `⭐ ${Number(v).toFixed(1)}` : '—' },
    { key: 'created_at', label: 'Registered', render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'store_id', label: 'Actions', render: (id, row) => (
      <div className="flex gap-2">
        {row.approval_status !== 'approved' && (
          <button onClick={() => approveMutation.mutate({ id, action: 'approve' })}
                  title="Approve / Activate" className="w-7 h-7 rounded-lg hover:bg-green-50 flex items-center justify-center">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
          </button>
        )}
        {row.approval_status === 'pending' && (
          <button onClick={() => approveMutation.mutate({ id, action: 'reject' })}
                  title="Reject" className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center">
            <XCircle className="w-3.5 h-3.5 text-red-400" />
          </button>
        )}
        {row.approval_status === 'approved' && (
          <button onClick={() => approveMutation.mutate({ id, action: 'suspend' })}
                  title="Suspend" className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center">
            <Ban className="w-3.5 h-3.5 text-red-400" />
          </button>
        )}
      </div>
    )},
  ];

  const stores = (data?.stores || data || []).map(s => ({ ...s, id: s.store_id }));

  return (
    <div className="space-y-5">
      <PageHeader title="Stores" subtitle={`${stores.length} stores`} />

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                 placeholder="Search stores…" className="input pl-9 py-2.5 text-sm" />
        </div>
        <select value={status} onChange={e => setStatus(e.target.value)} className="input text-sm py-2.5 max-w-[160px]">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <DataTable columns={columns} rows={stores} loading={isLoading} emptyMessage="No stores found." />
    </div>
  );
}
