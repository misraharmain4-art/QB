import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';

const BADGE = {
  fresh: 'badge-green',
  expiring_soon: 'badge-yellow',
  critical: 'badge-red',
  expiring_today: 'badge-red',
  expired: 'badge-red',
  disposed: 'badge-gray',
};

export default function SKExpiryPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    product_id: '',
    batch_number: '',
    mfg_date: '',
    expiry_date: '',
    received_qty: 10,
    purchase_price: '',
    selling_price: '',
    supplier_name: '',
  });

  const { data: overview } = useQuery({
    queryKey: ['sk-expiry-overview'],
    queryFn: () => api.get('/expiry/shopkeeper/overview').then((r) => r.data.data),
  });

  const { data: batchesData, isLoading } = useQuery({
    queryKey: ['sk-expiry-batches'],
    queryFn: () => api.get('/expiry/shopkeeper/batches').then((r) => r.data.data),
  });

  const { data: prodsData } = useQuery({
    queryKey: ['sk-products-list'],
    queryFn: () => api.get('/products?limit=100').then((r) => r.data.data),
  });

  const addMutation = useMutation({
    mutationFn: (payload) => api.post('/expiry/shopkeeper/batches', payload),
    onSuccess: () => {
      qc.invalidateQueries(['sk-expiry-overview']);
      qc.invalidateQueries(['sk-expiry-batches']);
      toast.success('Batch added!');
      setOpen(false);
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed to add batch'),
  });

  const disposeMutation = useMutation({
    mutationFn: (id) => api.patch(`/expiry/shopkeeper/batches/${id}/dispose`),
    onSuccess: () => {
      qc.invalidateQueries(['sk-expiry-overview']);
      qc.invalidateQueries(['sk-expiry-batches']);
      toast.success('Batch disposed');
    },
  });

  const s = overview || {};
  const batches = (batchesData?.batches || []).map((b) => ({ ...b, id: b.batch_id }));
  const products = prodsData?.products || [];

  const columns = [
    { key: 'product_name', label: 'Product' },
    { key: 'batch_number', label: 'Batch #' },
    { key: 'expiry_date', label: 'Expiry Date', render: (v) => new Date(v).toLocaleDateString('en-IN') },
    { key: 'days_left', label: 'Days Left', render: (v) => <span className={v <= 7 ? 'text-red-500 font-semibold' : ''}>{v}d</span> },
    { key: 'available_qty', label: 'Avail Qty' },
    { key: 'status', label: 'Status', render: (v) => <span className={`badge text-xs capitalize ${BADGE[v] || 'badge-gray'}`}>{v?.replace(/_/g, ' ')}</span> },
    {
      key: 'batch_id',
      label: 'Action',
      render: (id, r) =>
        r.status !== 'disposed' && (
          <button onClick={() => disposeMutation.mutate(id)} className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center" title="Dispose">
            <Trash2 className="w-3.5 h-3.5 text-red-400" />
          </button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch & Expiry"
        subtitle="Track manufacturing dates, expiry dates, and FEFO stock"
        action={
          <button onClick={() => setOpen(true)} className="btn-primary text-sm gap-2">
            <Plus className="w-4 h-4" /> Add Batch
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Batches" value={s.total_batches ?? 0} icon={CheckCircle2} color="primary" />
        <StatCard label="Fresh" value={s.fresh_count ?? 0} icon={CheckCircle2} color="green" />
        <StatCard label="Near Expiry" value={s.near_expiry_count ?? 0} icon={Clock} color="yellow" />
        <StatCard label="Expired" value={s.expired_count ?? 0} icon={AlertTriangle} color="red" />
      </div>

      <DataTable columns={columns} rows={batches} loading={isLoading} emptyMessage="No batches tracked yet." />

      <Modal open={open} onClose={() => setOpen(false)} title="Add Inventory Batch">
        <form onSubmit={(e) => { e.preventDefault(); addMutation.mutate(form); }} className="space-y-3">
          <select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="input">
            <option value="">Select product</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>{p.name} ({p.unit})</option>
            ))}
          </select>
          <input required placeholder="Batch Number (e.g. B-2026-01)" value={form.batch_number} onChange={(e) => setForm({ ...form, batch_number: e.target.value })} className="input" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label text-xs">Mfg Date</label>
              <input type="date" value={form.mfg_date} onChange={(e) => setForm({ ...form, mfg_date: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label text-xs">Expiry Date *</label>
              <input required type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="input" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input required type="number" min="1" placeholder="Qty *" value={form.received_qty} onChange={(e) => setForm({ ...form, received_qty: Number(e.target.value) })} className="input" />
            <input type="number" step="0.01" placeholder="Cost ₹" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} className="input" />
            <input type="number" step="0.01" placeholder="Sell ₹" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} className="input" />
          </div>
          <input placeholder="Supplier Name" value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} className="input" />
          <button type="submit" disabled={addMutation.isLoading} className="btn-primary w-full justify-center">Save Batch</button>
        </form>
      </Modal>
    </div>
  );
}
