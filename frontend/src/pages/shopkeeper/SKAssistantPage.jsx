import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles, AlertTriangle, TrendingUp, Package, Percent, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function SKAssistantPage() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['sk-assistant'],
    queryFn: () => api.get('/expiry/shopkeeper/assistant').then((r) => r.data.data),
  });

  const discountMutation = useMutation({
    mutationFn: ({ batch_id, discount_pct }) => api.post(`/expiry/shopkeeper/batches/${batch_id}/discount`, { discount_pct }),
    onSuccess: () => {
      qc.invalidateQueries(['sk-assistant']);
      toast.success('Near-expiry Zero-Waste discount approved!');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  if (isLoading) return <LoadingSpinner />;

  if (!data?.has_store) {
    return (
      <div className="card p-8 text-center space-y-3">
        <p className="font-semibold text-text">Register your store first to unlock Smart Store Assistant.</p>
        <Link to="/shopkeeper/store" className="btn-primary inline-flex text-sm">Register Store</Link>
      </div>
    );
  }

  const nearExpiry = data.near_expiry_recommendations || [];
  const fastMovers = data.fast_moving_products || [];
  const restock = data.restock_suggestions || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Store Assistant"
        subtitle="Real-time inventory intelligence, near-expiry Zero-Waste discount recommendations & restock alerts"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Confirmed Inventory Value" value={`₹${Number(data.confirmed_inventory_value || 0).toFixed(0)}`} icon={Package} color="primary" />
        <StatCard label="Low-Stock SKUs" value={data.low_stock_skus ?? 0} icon={AlertTriangle} color="yellow" />
        <StatCard label="Estimated Wastage" value={`₹${Number(data.estimated_wastage_value || 0).toFixed(0)}`} icon={AlertTriangle} color="red" />
        <StatCard label="Pending Returns" value={data.pending_returns ?? 0} icon={RotateCcw} color="blue" />
      </div>

      {/* Near-Expiry Discount Recommendations */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-text flex items-center gap-2">
            <Percent className="w-4 h-4 text-primary" /> Near-Expiry Zero-Waste Discount Recommendations
          </h2>
          <Link to="/shopkeeper/expiry" className="text-xs text-primary hover:underline">Manage all batches</Link>
        </div>
        {nearExpiry.length === 0 ? (
          <p className="text-sm text-text-muted">No near-expiry batches requiring discount action.</p>
        ) : (
          <div className="space-y-2.5">
            {nearExpiry.map((b) => (
              <div key={b.batch_id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-yellow-50/50 border border-yellow-200">
                <div>
                  <p className="font-semibold text-sm text-text">{b.product_name} · Batch {b.batch_number}</p>
                  <p className="text-xs text-text-muted">
                    {b.available_qty} units left · Expires in <strong>{b.days_left}d</strong> ({new Date(b.expiry_date).toLocaleDateString('en-IN')})
                    {Number(b.near_expiry_discount_pct) > 0 && ` · Active: ${b.near_expiry_discount_pct}% OFF`}
                  </p>
                </div>
                <button
                  onClick={() => discountMutation.mutate({ batch_id: b.batch_id, discount_pct: b.suggested_discount_pct })}
                  disabled={discountMutation.isLoading}
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  Approve {b.suggested_discount_pct}% Zero-Waste Deal
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fast Moving */}
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-text flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-green-600" /> Fast-Moving Products
          </h2>
          {fastMovers.length === 0 ? (
            <p className="text-sm text-text-muted">No sales data yet.</p>
          ) : (
            <div className="space-y-2">
              {fastMovers.map((p) => (
                <div key={p.name} className="flex items-center justify-between p-2.5 rounded-xl bg-background text-sm">
                  <span className="font-medium text-text">{p.name}</span>
                  <span className="text-xs text-text-muted">{p.units_sold} units · ₹{Number(p.sales).toFixed(0)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Restock Suggestions */}
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-text flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" /> Suggested Restocking (≤ 10 left)
          </h2>
          {restock.length === 0 ? (
            <p className="text-sm text-text-muted">All items have healthy stock.</p>
          ) : (
            <div className="space-y-2">
              {restock.map((r) => (
                <div key={r.inventory_id} className="flex items-center justify-between p-2.5 rounded-xl bg-background text-sm">
                  <span className="font-medium text-text">{r.name}</span>
                  <span className="badge badge-yellow text-xs">{r.quantity_available} left</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
