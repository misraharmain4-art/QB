import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Leaf, Sparkles, RotateCcw, Heart, ShoppingCart, Store, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function NeighborhoodDealsPage() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const qc = useQueryClient();

  const { data: dealsData, isLoading } = useQuery({
    queryKey: ['neighborhood-deals'],
    queryFn: () => api.get('/products/deals/neighborhood').then((r) => r.data.data),
  });

  const { data: suggestData } = useQuery({
    queryKey: ['smart-suggestions'],
    queryFn: () => api.get('/orders/smart/suggestions').then((r) => r.data.data),
    enabled: user?.role === 'customer',
  });

  const { data: wishlistData } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get('/users/wishlist').then((r) => r.data.data),
    enabled: Boolean(user),
  });

  const removeWish = useMutation({
    mutationFn: (productId) => api.delete(`/users/wishlist/${productId}`),
    onSuccess: () => {
      qc.invalidateQueries(['wishlist']);
      toast.success('Removed from wishlist');
    },
  });

  const handleQuickAdd = async (inventoryId, storeId, qty = 1) => {
    if (!user) {
      toast.error('Please sign in as a customer to add items');
      return;
    }
    try {
      await addItem({ inventory_id: inventoryId, storeId, quantity: qty });
      toast.success('Added to cart');
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Could not add to cart');
    }
  };

  if (isLoading) return <LoadingSpinner fullscreen />;

  const zeroWaste = dealsData?.zero_waste_deals || [];
  const freshArrivals = dealsData?.fresh_arrivals || [];
  const suggestions = suggestData?.suggestions || [];
  const wishlist = wishlistData?.items || [];

  return (
    <div className="page-container py-8 space-y-10">
      <div className="card p-6 bg-gradient-to-r from-green-700 to-primary text-white">
        <span className="badge bg-white/20 text-white text-xs mb-2">Freshness · Fairness · Neighborhoods</span>
        <h1 className="font-display text-3xl font-bold">Zero-Waste & Neighborhood Fresh Deals</h1>
        <p className="text-white/80 text-sm mt-1 max-w-2xl">
          Verified non-expired batches approaching best-before dates at shopkeeper-approved discounts, plus fresh neighborhood arrivals. Expired stock is automatically blocked.
        </p>
      </div>

      {/* Zero-Waste Deals */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Leaf className="w-5 h-5 text-green-600" />
          <h2 className="font-display text-xl font-bold text-text">Zero-Waste Near-Expiry Deals</h2>
        </div>
        {zeroWaste.length === 0 ? (
          <div className="card p-6 text-sm text-text-muted">No near-expiry discounted batches right now — all tracked stock is long-dated fresh.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {zeroWaste.map((d) => (
              <div key={d.batch_id} className="card p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="badge badge-yellow text-[11px]">{d.days_left}d left · {Math.round(Number(d.near_expiry_discount_pct) || 15)}% OFF</span>
                    <span className="text-[11px] text-text-muted">Batch {d.batch_number}</span>
                  </div>
                  <Link to={`/products/${d.product_id}?store=${d.store_id}`} className="font-semibold text-text hover:text-primary block">
                    {d.name}
                  </Link>
                  <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                    <Store className="w-3 h-3" /> {d.store_name} · {d.unit}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <div>
                    <span className="font-bold text-primary text-base">₹{Number(d.deal_price).toFixed(0)}</span>
                    <span className="text-xs text-text-muted line-through ml-1.5">₹{Number(d.original_price).toFixed(0)}</span>
                  </div>
                  <button onClick={() => handleQuickAdd(d.inventory_id, d.store_id, 1)} className="btn-primary text-xs py-1.5 px-3 gap-1">
                    <ShoppingCart className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Smart Reorder Suggestions */}
      {user?.role === 'customer' && suggestions.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            <h2 className="font-display text-xl font-bold text-text">Smart Reorder Suggestions</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {suggestions.map((s) => (
              <div key={s.product_id} className="card p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-text truncate">{s.name}</p>
                  <p className="text-xs text-text-muted">Suggested qty: {s.suggested_qty} · Ordered {s.times_ordered}×</p>
                  <p className="text-sm font-bold text-primary mt-1">₹{Number(s.price).toFixed(0)}</p>
                </div>
                <button onClick={() => handleQuickAdd(s.inventory_id, null, Number(s.suggested_qty || 1))} className="btn-outline text-xs py-1.5 px-3 shrink-0">
                  + Reorder
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Fresh Arrivals */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="font-display text-xl font-bold text-text">Neighborhood Fresh Arrivals</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {freshArrivals.map((p) => (
            <div key={p.inventory_id} className="card p-4 flex flex-col justify-between space-y-2">
              <Link to={`/products/${p.product_id}?store=${p.store_id}`} className="block space-y-2">
                {p.image_url && <img src={p.image_url} alt={p.name} className="w-full h-32 object-cover rounded-xl bg-mint/40" />}
                <p className="font-semibold text-sm text-text truncate">{p.name}</p>
                <p className="text-xs text-text-muted truncate">{p.store_name} · {p.unit_label || p.unit}</p>
              </Link>
              <div className="flex items-center justify-between pt-2">
                <span className="font-bold text-text">₹{Number(p.price).toFixed(0)}</span>
                <button onClick={() => handleQuickAdd(p.inventory_id, p.store_id, 1)} className="btn-primary text-xs py-1.5 px-3">Add</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Saved Wishlist */}
      {wishlist.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-red-500" />
            <h2 className="font-display text-xl font-bold text-text">My Wishlist</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {wishlist.map((w) => (
              <div key={w.wishlist_id} className="card p-4 flex items-center justify-between gap-2">
                <Link to={`/products/${w.product_id}${w.store_id ? `?store=${w.store_id}` : ''}`} className="min-w-0">
                  <p className="font-semibold text-sm text-text truncate">{w.name}</p>
                  <p className="text-xs text-text-muted">{w.best_price ? `From ₹${Number(w.best_price).toFixed(0)}` : w.unit}</p>
                </Link>
                <button onClick={() => removeWish.mutate(w.product_id)} className="w-8 h-8 rounded-lg hover:bg-red-50 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-red-400" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
