import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', display_order: 0 });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => api.get('/admin/categories').then((r) => r.data.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/categories', payload),
    onSuccess: () => {
      qc.invalidateQueries(['admin-categories']);
      toast.success('Category created');
      setOpen(false);
      setForm({ name: '', slug: '', display_order: 0 });
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries(['admin-categories']);
      toast.success('Category deactivated');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Cannot delete category'),
  });

  const categories = (data?.categories || []).map((c) => ({ ...c, id: c.category_id }));

  const columns = [
    {
      key: 'name',
      label: 'Category',
      render: (v, row) => (
        <div className="flex items-center gap-2.5">
          {row.icon_url && <img src={row.icon_url} alt={v} className="w-8 h-8 rounded-lg object-cover" />}
          <span className="font-medium text-text">{v}</span>
        </div>
      ),
    },
    { key: 'slug', label: 'Slug', render: (v) => <span className="text-xs text-text-muted">{v}</span> },
    { key: 'display_order', label: 'Order' },
    {
      key: 'is_active',
      label: 'Status',
      render: (v) => <span className={`badge text-xs ${v ? 'badge-green' : 'badge-gray'}`}>{v ? 'Active' : 'Inactive'}</span>,
    },
    {
      key: 'category_id',
      label: 'Actions',
      render: (id, row) =>
        row.is_active ? (
          <button onClick={() => deleteMutation.mutate(id)} className="w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center">
            <Trash2 className="w-3.5 h-3.5 text-red-400" />
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        subtitle={`${categories.length} categories`}
        action={
          <button onClick={() => setOpen(true)} className="btn-primary text-sm gap-2">
            <Plus className="w-4 h-4" /> Add Category
          </button>
        }
      />

      <DataTable columns={columns} rows={categories} loading={isLoading} emptyMessage="No categories found." />

      <Modal open={open} onClose={() => setOpen(false)} title="Add Category">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(form);
          }}
          className="space-y-3"
        >
          <input
            required
            placeholder="Category name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') })}
            className="input"
          />
          <input required placeholder="Slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" />
          <input type="number" placeholder="Display order" value={form.display_order} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} className="input" />
          <button type="submit" disabled={createMutation.isLoading} className="btn-primary w-full justify-center">
            Create Category
          </button>
        </form>
      </Modal>
    </div>
  );
}
