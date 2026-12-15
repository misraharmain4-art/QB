import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';

const EMPTY_FORM = {
  code: '',
  discount_type: 'percentage',
  discount_value: 10,
  min_order_amount: 100,
  max_discount: '',
  usage_limit: '',
  start_date: '',
  expiry_date: '',
};

export default function AdminCouponsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => api.get('/admin/coupons').then((r) => r.data.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/coupons', payload),
    onSuccess: () => {
      qc.invalidateQueries(['admin-coupons']);
      toast.success('Coupon created');
      setOpen(false);
      setForm(EMPTY_FORM);
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }) => api.patch(`/admin/coupons/${id}`, { is_active }),
    onSuccess: () => qc.invalidateQueries(['admin-coupons']),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/coupons/${id}`),
    onSuccess: () => {
      qc.invalidateQueries(['admin-coupons']);
      toast.success('Coupon deleted');
    },
  });

  const coupons = (data?.coupons || []).map((c) => ({ ...c, id: c.coupon_id }));

  const columns = [
    { key: 'code', label: 'Code', render: (v) => <span className="font-mono font-bold text-primary">{v}</span> },
    { key: 'discount_type', label: 'Type', render: (v) => <span className="capitalize">{v}</span> },
    { key: 'discount_value', label: 'Value', render: (v, r) => r.discount_type === 'percentage' ? `${v}%` : `₹${v}` },
    { key: 'min_order_amount', label: 'Min Order', render: (v) => `₹${v}` },
    { key: 'used_count', label: 'Usage', render: (v, r) => `${v || 0}${r.usage_limit ? ` / ${r.usage_limit}` : ''}` },
    { key: 'expiry_date', label: 'Expires', render: (v) => v ? new Date(v).toLocaleDateString('en-IN') : 'No expiry' },
    {
      key: 'is_active',
      label: 'Status',
      render: (v, r) => (
        <div className="flex items-center gap-2">
          <button onClick={() => toggleMutation.mutate({ id: r.coupon_id, is_active: !v })} className={`badge text-xs ${v ? 'badge-green' : 'badge-gray'}`}>
            {v ? 'Active' : 'Inactive'}
          </button>
          <button onClick={() => deleteMutation.mutate(r.coupon_id)} className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center" title="Delete">
            <Trash2 className="w-3.5 h-3.5 text-red-400" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Coupons & Offers"
        subtitle="Manage discount codes, caps, and validity dates"
        action={
          <button onClick={() => setOpen(true)} className="btn-primary text-sm gap-2">
            <Plus className="w-4 h-4" /> Create Coupon
          </button>
        }
      />

      <DataTable columns={columns} rows={coupons} loading={isLoading} emptyMessage="No coupons yet." />

      <Modal open={open} onClose={() => setOpen(false)} title="Create Coupon">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }} className="space-y-3">
          <input required placeholder="Code (e.g. WELCOME50)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="input" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className="input">
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed (₹)</option>
            </select>
            <input required type="number" placeholder="Value" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })} className="input" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input type="number" placeholder="Min Order ₹" value={form.min_order_amount} onChange={(e) => setForm({ ...form, min_order_amount: Number(e.target.value) })} className="input" />
            <input type="number" placeholder="Max Disc ₹" value={form.max_discount} onChange={(e) => setForm({ ...form, max_discount: e.target.value })} className="input" />
            <input type="number" placeholder="Usage Limit" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label text-xs">Start Date</label>
              <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label text-xs">Expiry Date</label>
              <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="input" />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full justify-center">Create Coupon</button>
        </form>
      </Modal>
    </div>
  );
}
