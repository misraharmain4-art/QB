import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, CheckCircle2, Ban, Search } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

export default function AdminDeliveryPartnersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-delivery-agents'],
    queryFn: () => api.get('/admin/delivery-agents').then((r) => r.data.data),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/admin/delivery-agents/${id}/status`, payload),
    onSuccess: () => {
      qc.invalidateQueries(['admin-delivery-agents']);
      toast.success('Delivery partner updated');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Update failed'),
  });

  const agents = (data?.agents || [])
    .filter((a) => !search || a.name?.toLowerCase().includes(search.toLowerCase()) || a.email?.toLowerCase().includes(search.toLowerCase()))
    .map((a) => ({ ...a, id: a.user_id }));

  const activeCount = agents.filter((a) => a.status === 'active').length;
  const onlineCount = agents.filter((a) => a.availability_status === 'online').length;
  const pendingCount = agents.filter((a) => a.approval_status === 'pending').length;

  const columns = [
    {
      key: 'name',
      label: 'Partner',
      render: (v, r) => (
        <div>
          <p className="font-medium text-text">{v}</p>
          <p className="text-xs text-text-muted">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
        </div>
      ),
    },
    { key: 'vehicle_type', label: 'Vehicle', render: (v) => <span className="capitalize text-xs">{v || 'Two-Wheeler'}</span> },
    {
      key: 'approval_status',
      label: 'Verification',
      render: (v) => (
        <span className={`badge text-xs capitalize ${v === 'approved' ? 'badge-green' : v === 'rejected' ? 'badge-red' : 'badge-yellow'}`}>
          {v || 'pending'}
        </span>
      ),
    },
    {
      key: 'availability_status',
      label: 'Availability',
      render: (v, r) => (
        <button
          onClick={() => updateMutation.mutate({ id: r.user_id, payload: { availability_status: v === 'online' ? 'offline' : 'online' } })}
          className={`badge text-xs capitalize ${v === 'online' ? 'badge-green' : 'badge-gray'}`}
          title="Toggle online/offline"
        >
          {v || 'offline'}
        </button>
      ),
    },
    { key: 'completed_deliveries', label: 'Delivered', render: (v) => v ?? 0 },
    { key: 'active_deliveries', label: 'Active', render: (v) => v ?? 0 },
    { key: 'total_earnings', label: 'Earnings', render: (v) => `₹${Number(v || 0).toFixed(0)}` },
    {
      key: 'user_id',
      label: 'Actions',
      render: (id, r) => (
        <div className="flex items-center gap-1.5">
          {r.approval_status !== 'approved' && (
            <button
              onClick={() => updateMutation.mutate({ id, payload: { approval_status: 'approved', user_status: 'active' } })}
              className="btn-primary py-1 px-2 text-xs gap-1"
            >
              <CheckCircle2 className="w-3 h-3" /> Approve
            </button>
          )}
          {r.status === 'active' ? (
            <button
              onClick={() => updateMutation.mutate({ id, payload: { user_status: 'suspended', availability_status: 'offline' } })}
              className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center"
              title="Suspend"
            >
              <Ban className="w-3.5 h-3.5 text-red-400" />
            </button>
          ) : (
            <button
              onClick={() => updateMutation.mutate({ id, payload: { user_status: 'active', approval_status: 'approved' } })}
              className="btn-outline py-1 px-2 text-xs"
            >
              Activate
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Delivery Partners" subtitle="Verify, manage availability, monitor workload & approve delivery agents" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Partners" value={agents.length} icon={Truck} color="primary" />
        <StatCard label="Active Accounts" value={activeCount} icon={CheckCircle2} color="green" />
        <StatCard label="Currently Online" value={onlineCount} icon={Truck} color="blue" />
        <StatCard label="Pending Verification" value={pendingCount} icon={Ban} color="yellow" />
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search delivery partners…"
          className="input pl-9 py-2.5 text-sm"
        />
      </div>

      <DataTable columns={columns} rows={agents} loading={isLoading} emptyMessage="No delivery partners registered." />
    </div>
  );
}
