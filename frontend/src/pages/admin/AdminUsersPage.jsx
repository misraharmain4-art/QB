import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, UserX, UserCheck, Shield } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

const ROLE_BADGE = {
  customer:         'badge-blue',
  shopkeeper:       'badge-green',
  delivery_partner: 'badge-yellow',
  admin:            'badge-red',
};

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [role,   setRole]   = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', search, role],
    queryFn: () => {
      const p = new URLSearchParams({ limit: 50 });
      if (search) p.set('q', search);
      if (role)   p.set('role', role);
      return api.get(`/admin/users?${p}`).then(r => r.data.data);
    },
    keepPreviousData: true,
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, action }) =>
      api.patch(`/admin/users/${id}/${action}`),
    onSuccess: () => { qc.invalidateQueries(['admin-users']); toast.success('User updated'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  const columns = [
    { key: 'user_id',  label: 'ID',    render: v => <span className="text-xs text-text-muted">#{v}</span> },
    { key: 'name',     label: 'Name',  render: (v, row) => (
      <div>
        <p className="font-medium text-text">{v}</p>
        <p className="text-xs text-text-muted">{row.email}</p>
      </div>
    )},
    { key: 'role',     label: 'Role',  render: v => <span className={`badge text-xs capitalize ${ROLE_BADGE[v] || 'badge-gray'}`}>{v?.replace('_',' ')}</span> },
    { key: 'auth_provider', label: 'Auth', render: v => <span className="text-xs text-text-muted capitalize">{v}</span> },
    { key: 'status',   label: 'Status', render: v => (
      <span className={`badge text-xs ${v === 'active' ? 'badge-green' : 'badge-red'}`}>{v}</span>
    )},
    { key: 'created_at', label: 'Joined', render: v => new Date(v).toLocaleDateString('en-IN') },
    { key: 'user_id', label: 'Actions', render: (id, row) => (
      <div className="flex gap-2">
        {row.role === 'delivery_partner' && row.dp_approval_status === 'pending' && (
          <button onClick={() => toggleStatus.mutate({ id, action: 'activate' })}
                  className="w-7 h-7 rounded-lg hover:bg-green-50 flex items-center justify-center transition-colors"
                  title="Approve Delivery Partner">
            <Shield className="w-3.5 h-3.5 text-primary" />
          </button>
        )}
        {row.status === 'active' && row.role !== 'admin' && (
          <button onClick={() => toggleStatus.mutate({ id, action: 'suspend' })}
                  className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center transition-colors"
                  title="Suspend">
            <UserX className="w-3.5 h-3.5 text-red-400" />
          </button>
        )}
        {row.status !== 'active' && (
          <button onClick={() => toggleStatus.mutate({ id, action: 'activate' })}
                  className="w-7 h-7 rounded-lg hover:bg-green-50 flex items-center justify-center transition-colors"
                  title="Activate">
            <UserCheck className="w-3.5 h-3.5 text-green-500" />
          </button>
        )}
      </div>
    )},
  ];

  const users = (data?.users || data || []).map(u => ({ ...u, id: u.user_id }));

  return (
    <div className="space-y-5">
      <PageHeader title="Users" subtitle={`${users.length} users`} />

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                 placeholder="Search by name or email…" className="input pl-9 py-2.5 text-sm" />
        </div>
        <select value={role} onChange={e => setRole(e.target.value)} className="input text-sm py-2.5 max-w-[160px]">
          <option value="">All roles</option>
          <option value="customer">Customer</option>
          <option value="shopkeeper">Shopkeeper</option>
          <option value="delivery_partner">Delivery Partner</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <DataTable columns={columns} rows={users} loading={isLoading} emptyMessage="No users found." />
    </div>
  );
}
