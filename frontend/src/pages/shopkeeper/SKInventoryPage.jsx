import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Plus, Pencil, Trash2, AlertTriangle, Package, Search, Upload } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

const STATUS_BADGE = {
  in_stock:     'badge-green',
  low_stock:    'badge-yellow',
  out_of_stock: 'badge-red',
};

function InventoryForm({ item, storeId, onClose }) {
  const qc = useQueryClient();
  const isEdit = !!item;
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: item ? {
      price:              item.price,
      quantity_available: item.quantity_available,
      unit_label:         item.unit_label,
      is_listed:          Boolean(item.is_listed),
    } : { is_listed: true },
  });

  const { data: products } = useQuery({
    queryKey: ['product-search'],
    queryFn: () => api.get('/products?limit=100').then(r => r.data.data),
    enabled: !isEdit,
  });

  const mutation = useMutation({
    mutationFn: (data) =>
      isEdit
        ? api.put(`/stores/${storeId}/inventory/${item.inventory_id}`, data)
        : api.post(`/stores/${storeId}/inventory`, data),
    onSuccess: () => {
      qc.invalidateQueries(['sk-inventory']);
      qc.invalidateQueries(['sk-low-stock']);
      toast.success(isEdit ? 'Inventory updated!' : 'Product added!');
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed to save'),
  });

  return (
    <form onSubmit={handleSubmit(d => mutation.mutate(d))} className="space-y-4">
      {!isEdit && (
        <div>
          <label className="label">Product *</label>
          <select {...register('product_id', { required: 'Select a product' })}
                  className={`input ${errors.product_id ? 'input-error' : ''}`}>
            <option value="">— Select product —</option>
            {(products?.products || products || []).map(p => (
              <option key={p.product_id} value={p.product_id}>
                {p.name} {p.brand ? `(${p.brand})` : ''} · {p.unit}
              </option>
            ))}
          </select>
          {errors.product_id && <p className="error-message">{errors.product_id.message}</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Selling Price (₹) *</label>
          <input type="number" step="0.01" min="0"
                 {...register('price', { required: 'Price is required', min: { value: 0.01, message: 'Must be > 0' } })}
                 className={`input ${errors.price ? 'input-error' : ''}`} placeholder="0.00" />
          {errors.price && <p className="error-message">{errors.price.message}</p>}
        </div>
        <div>
          <label className="label">Quantity *</label>
          <input type="number" min="0"
                 {...register('quantity_available', { required: 'Required', min: { value: 0, message: 'Cannot be negative' } })}
                 className={`input ${errors.quantity_available ? 'input-error' : ''}`} placeholder="0" />
          {errors.quantity_available && <p className="error-message">{errors.quantity_available.message}</p>}
        </div>
      </div>

      <div>
        <label className="label">Unit Label</label>
        <input {...register('unit_label')} className="input" placeholder="e.g. 500g packet, 1 kg bag" />
      </div>

      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input type="checkbox" {...register('is_listed')} className="w-4 h-4 accent-primary rounded" />
        <span className="text-sm font-medium text-text">List this product (visible to customers)</span>
      </label>

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onClose} className="btn-outline flex-1">Cancel</button>
        <button type="submit" disabled={mutation.isLoading} className="btn-primary flex-1 justify-center">
          {mutation.isLoading ? <LoadingSpinner size="sm" /> : (isEdit ? 'Save Changes' : 'Add Product')}
        </button>
      </div>
    </form>
  );
}

function SubmitNewProductForm({ onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    category_id: '',
    name: '',
    brand: '',
    sku: '',
    unit: '500g',
    price: '',
    quantity_available: 10,
    image_url: '',
    batch_number: '',
    expiry_date: '',
  });

  const { data: cats } = useQuery({
    queryKey: ['public-categories'],
    queryFn: () => api.get('/categories').then((r) => r.data.data?.categories || []),
  });

  const submitMutation = useMutation({
    mutationFn: (payload) => api.post('/shopkeeper/products', payload),
    onSuccess: () => {
      qc.invalidateQueries(['sk-inventory']);
      qc.invalidateQueries(['sk-expiry-batches']);
      toast.success('Product submitted (pending admin approval) & added to store!');
      onClose();
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Submission failed'),
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); submitMutation.mutate(form); }} className="space-y-3">
      <input required placeholder="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
      <div className="grid grid-cols-2 gap-3">
        <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input">
          <option value="">Category *</option>
          {(cats || []).map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
        </select>
        <input required placeholder="Unit (e.g. 500g) *" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <input placeholder="Brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="input" />
        <input placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <input required type="number" step="0.01" placeholder="Selling Price (₹) *" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="input" />
        <input required type="number" min="1" placeholder="Initial Qty *" value={form.quantity_available} onChange={(e) => setForm({ ...form, quantity_available: Number(e.target.value) })} className="input" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <input placeholder="Batch # (optional)" value={form.batch_number} onChange={(e) => setForm({ ...form, batch_number: e.target.value })} className="input" />
        <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="input" title="Expiry Date" />
      </div>
      <div className="flex items-center gap-2">
        <input placeholder="Image URL" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="input flex-1" />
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
                setForm((p) => ({ ...p, image_url: up.data.url }));
                toast.success('Image uploaded');
              } catch (err) {
                toast.error(err.response?.data?.error?.message || 'Upload failed');
              }
            }}
          />
        </label>
      </div>
      <button type="submit" disabled={submitMutation.isLoading} className="btn-primary w-full justify-center">
        Submit Product
      </button>
    </form>
  );
}

export default function SKInventoryPage() {
  const qc = useQueryClient();
  const [search, setSearch]     = useState('');
  const [modal, setModal]       = useState(null); // null | 'add' | item object

  const { data: storeData, isLoading: storeLoading } = useQuery({
    queryKey: ['sk-store'],
    queryFn: () => api.get('/shopkeeper/store').then(r => r.data.data),
  });
  const storeId = storeData?.store?.store_id || storeData?.store_id;

  const { data, isLoading } = useQuery({
    queryKey: ['sk-inventory', storeId, search],
    queryFn: () => api.get(`/stores/${storeId}/products?limit=100&include_unlisted=1${search ? `&q=${encodeURIComponent(search)}` : ''}`).then(r => r.data.data),
    enabled: !!storeId,
  });

  const deleteMutation = useMutation({
    mutationFn: (invId) => api.delete(`/stores/${storeId}/inventory/${invId}`),
    onSuccess: () => { qc.invalidateQueries(['sk-inventory']); toast.success('Product removed'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed to delete'),
  });

  const items = data?.items || data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        subtitle="Manage your products, prices and stock"
        action={
          storeId ? (
            <div className="flex gap-2">
              <button onClick={() => setModal('new_product')} className="btn-outline text-sm gap-1.5">
                <Plus className="w-4 h-4" /> New Product
              </button>
              <button onClick={() => setModal('add')} className="btn-primary text-sm gap-2">
                <Plus className="w-4 h-4" /> Add from Catalog
              </button>
            </div>
          ) : (
            <Link to="/shopkeeper/store" className="btn-primary text-sm gap-2">
              Register Store First
            </Link>
          )
        }
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
        <input type="search" value={search} onChange={e => setSearch(e.target.value)}
               placeholder="Search inventory…" className="input pl-9 py-2.5 text-sm" />
      </div>

      {storeLoading || isLoading ? <LoadingSpinner /> : !storeId ? (
        <div className="card flex flex-col items-center py-16 text-center gap-3">
          <Package className="w-10 h-10 text-primary/20" />
          <p className="font-semibold text-text">No store registered yet</p>
          <p className="text-sm text-text-muted">Register your store first before adding products.</p>
          <Link to="/shopkeeper/store" className="btn-primary mt-2 text-sm">Register Store</Link>
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center py-16 text-center gap-3">
          <Package className="w-10 h-10 text-primary/20" />
          <p className="font-semibold text-text">No products listed yet</p>
          <p className="text-sm text-text-muted">Add products to start selling</p>
          <button onClick={() => setModal('add')} className="btn-primary mt-2 text-sm gap-2">
            <Plus className="w-4 h-4" /> Add First Product
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-background border-b border-border">
                {['Product', 'Price', 'Stock', 'Unit', 'Status', 'Listed', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.inventory_id} className="border-b border-border last:border-0 hover:bg-background/60 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-mint/60 flex items-center justify-center shrink-0 overflow-hidden">
                        {item.image_url
                          ? <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                          : <Package className="w-4 h-4 text-primary/30" />}
                      </div>
                      <div>
                        <p className="font-medium text-text">{item.name}</p>
                        {item.brand && <p className="text-xs text-text-muted">{item.brand}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-text">₹{Number(item.price).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold ${item.quantity_available <= 5 ? 'text-red-500' : 'text-text'}`}>
                      {item.quantity_available}
                    </span>
                    {item.quantity_available <= 5 && (
                      <AlertTriangle className="inline w-3.5 h-3.5 text-yellow-500 ml-1" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-text-muted">{item.unit_label || item.unit}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${STATUS_BADGE[item.availability_status] || 'badge-gray'}`}>
                      {item.availability_status?.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${item.is_listed ? 'badge-green' : 'badge-gray'}`}>
                      {item.is_listed ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setModal(item)}
                              className="w-8 h-8 rounded-lg hover:bg-mint flex items-center justify-center transition-colors">
                        <Pencil className="w-3.5 h-3.5 text-primary" />
                      </button>
                      <button onClick={() => { if (window.confirm('Remove this product?')) deleteMutation.mutate(item.inventory_id); }}
                              className="w-8 h-8 rounded-lg hover:bg-red-50 flex items-center justify-center transition-colors">
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={
          modal === 'add'
            ? 'Add Product to Inventory'
            : modal === 'new_product'
              ? 'Submit New Catalog Product'
              : 'Edit Inventory Item'
        }
        size="md"
      >
        {modal === 'new_product' ? (
          <SubmitNewProductForm onClose={() => setModal(null)} />
        ) : modal !== null && (
          <InventoryForm
            item={modal === 'add' ? null : modal}
            storeId={storeId}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
    </div>
  );
}
