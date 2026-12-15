import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, Archive, Package, Upload, CheckCircle2, Pencil, XCircle } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';

export default function AdminProductsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', brand: '', sku: '', unit: 'kg', category_id: '', description: '', image_url: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', search, approvalFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (search) p.set('q', search);
      if (approvalFilter) p.set('approval_status', approvalFilter);
      const qs = p.toString();
      return api.get(`/admin/products${qs ? `?${qs}` : ''}`).then((r) => r.data.data);
    },
  });

  const { data: catsData } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => api.get('/admin/categories').then((r) => r.data.data),
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editingId ? api.patch(`/admin/products/${editingId}`, payload) : api.post('/admin/products', payload),
    onSuccess: () => {
      qc.invalidateQueries(['admin-products']);
      toast.success(editingId ? 'Product updated' : 'Product created');
      setOpen(false);
      setEditingId(null);
      setForm({ name: '', brand: '', sku: '', unit: 'kg', category_id: '', description: '', image_url: '' });
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed to save product'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, approval_status }) =>
      api.patch(`/admin/products/${id}`, { approval_status, is_active: approval_status === 'approved' ? 1 : 0 }),
    onSuccess: () => {
      qc.invalidateQueries(['admin-products']);
      toast.success('Product status updated');
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/products/${id}`),
    onSuccess: () => {
      qc.invalidateQueries(['admin-products']);
      toast.success('Product archived');
    },
  });

  const products = (data?.products || []).map((p) => ({ ...p, id: p.product_id }));
  const categories = catsData?.categories || [];

  const columns = [
    {
      key: 'name',
      label: 'Product',
      render: (v, row) => (
        <div className="flex items-center gap-2.5">
          {row.image_url ? (
            <img src={row.image_url} alt={v} className="w-9 h-9 rounded-lg object-cover border border-border" />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-mint flex items-center justify-center">
              <Package className="w-4 h-4 text-primary" />
            </div>
          )}
          <div>
            <p className="font-medium text-text">{v}</p>
            <p className="text-xs text-text-muted">{row.brand || 'Generic'} · {row.unit}</p>
          </div>
        </div>
      ),
    },
    { key: 'category_name', label: 'Category', render: (v) => v || '—' },
    { key: 'sku', label: 'SKU', render: (v) => <span className="text-xs text-text-muted">{v || '—'}</span> },
    {
      key: 'approval_status',
      label: 'Status',
      render: (v) => (
        <span className={`badge text-xs capitalize ${v === 'approved' ? 'badge-green' : v === 'archived' ? 'badge-red' : 'badge-yellow'}`}>
          {v}
        </span>
      ),
    },
    {
      key: 'product_id',
      label: 'Actions',
      render: (id, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setEditingId(id);
              setForm({
                name: row.name || '',
                brand: row.brand || '',
                sku: row.sku || '',
                unit: row.unit || 'kg',
                category_id: row.category_id || '',
                description: row.description || '',
                image_url: row.image_url || '',
              });
              setOpen(true);
            }}
            className="w-7 h-7 rounded-lg hover:bg-mint flex items-center justify-center"
            title="Edit"
          >
            <Pencil className="w-3.5 h-3.5 text-primary" />
          </button>
          {row.approval_status !== 'approved' && (
            <button
              onClick={() => statusMutation.mutate({ id, approval_status: 'approved' })}
              className="w-7 h-7 rounded-lg hover:bg-green-50 flex items-center justify-center"
              title="Approve"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
            </button>
          )}
          {row.approval_status === 'pending' && (
            <button
              onClick={() => statusMutation.mutate({ id, approval_status: 'rejected' })}
              className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center"
              title="Reject"
            >
              <XCircle className="w-3.5 h-3.5 text-red-500" />
            </button>
          )}
          {row.approval_status !== 'archived' && (
            <button
              onClick={() => archiveMutation.mutate(id)}
              className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center"
              title="Archive"
            >
              <Archive className="w-3.5 h-3.5 text-red-400" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        subtitle={`${products.length} catalog products`}
        action={
          <button
            onClick={() => {
              setEditingId(null);
              setForm({ name: '', brand: '', sku: '', unit: 'kg', category_id: '', description: '', image_url: '' });
              setOpen(true);
            }}
            className="btn-primary text-sm gap-2"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        }
      />

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products…"
            className="input pl-9 py-2.5 text-sm"
          />
        </div>
        <select value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)} className="input text-sm py-2.5 max-w-[180px]">
          <option value="">All approval statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <DataTable columns={columns} rows={products} loading={isLoading} emptyMessage="No products found." />

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'Edit Catalog Product' : 'Add Catalog Product'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate(form);
          }}
          className="space-y-3"
        >
          <input required placeholder="Product name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input" />
            <input placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input">
              <option value="">Select category</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>{c.name}</option>
              ))}
            </select>
            <input required placeholder="Unit (kg, 500ml)" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input" />
          </div>
          <div className="flex items-center gap-2">
            <input
              placeholder="Image URL (/images/products/... or https://...)"
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              className="input flex-1"
            />
            <label className="btn-outline text-xs py-2 px-3 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5 mr-1 inline" /> Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fd = new FormData();
                  fd.append('image', file);
                  fd.append('folder', 'quickbasket/products');
                  try {
                    const { data: up } = await api.post('/upload/image', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                    setForm((prev) => ({ ...prev, image_url: up.data.url }));
                    toast.success('Image uploaded');
                  } catch (err) {
                    toast.error(err.response?.data?.error?.message || 'Upload failed');
                  }
                }}
              />
            </label>
          </div>
          <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" rows={2} />
          <button type="submit" disabled={saveMutation.isLoading} className="btn-primary w-full justify-center">
            {editingId ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
