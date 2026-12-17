import { useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Plus, Minus, ShoppingCart, Store,
  Package, ChevronRight, CheckCircle2, AlertTriangle, XCircle, ShieldCheck, Heart
} from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLocation } from '../../context/LocationContext';
import StarRating from '../../components/common/StarRating';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

const statusMap = {
  in_stock:     { label: 'Available',      Icon: CheckCircle2,  cls: 'text-green-600' },
  low_stock:    { label: 'Low Stock',      Icon: AlertTriangle, cls: 'text-yellow-600' },
  out_of_stock: { label: 'Out of Stock',   Icon: XCircle,       cls: 'text-red-500'   },
};

export default function ProductDetailPage() {
  const { productId } = useParams();
  const [searchParams] = useSearchParams();
  const storeId        = searchParams.get('store');
  const { user } = useAuth();
  const { cartItems, addItem, updateItem } = useCart();
  const { location } = useLocation();
  const [qty, setQty] = useState(1);

  // Product detail + store-specific inventory
  const { data, isLoading } = useQuery({
    queryKey: ['product', productId, storeId, location.lat, location.lng],
    queryFn: () => {
      const params = new URLSearchParams({ lat: String(location.lat), lng: String(location.lng) });
      if (storeId) params.set('store', storeId);
      return api.get(`/products/${productId}?${params}`).then((r) => r.data.data);
    },
  });

  // Reviews
  const { data: reviewsData } = useQuery({
    queryKey: ['product-reviews', productId],
    queryFn: () => api.get(`/reviews/product/${productId}?limit=5`).then((r) => r.data.data),
  });

  const wishlistMutation = useMutation({
    mutationFn: () => api.post('/users/wishlist', { product_id: Number(productId), store_id: storeId ? Number(storeId) : null }),
    onSuccess: () => toast.success('Saved to wishlist'),
    onError: () => toast.error('Sign in to save to wishlist'),
  });

  if (isLoading) return <LoadingSpinner fullscreen />;
  if (!data)     return <p className="page-container py-16 text-center text-text-muted">Product not found.</p>;

  const product   = data.product || data;
  const inventory = data.inventory; // store-specific, if storeId was provided
  const stores    = data.stores    || []; // all stores carrying this product

  const inCart    = cartItems.find((c) => c.inventory_id === inventory?.inventory_id);
  const cartQty   = inCart?.quantity ?? 0;

  const { label: statusLabel, Icon: StatusIcon, cls: statusCls } =
    statusMap[inventory?.availability_status] || statusMap.in_stock;

  const handleAddToCart = async () => {
    if (!inventory) return;
    try {
      if (cartQty === 0) {
        await addItem({ inventory_id: inventory.inventory_id, storeId: inventory.store_id, quantity: qty });
        toast.success('Added to cart');
      } else {
        await updateItem(inventory.inventory_id, cartQty + qty);
        toast.success('Cart updated');
      }
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Could not add to cart');
    }
  };

  return (
    <div className="page-container py-8">

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-xs text-text-muted mb-6">
        <Link to="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="w-3 h-3" />
        {storeId && (
          <>
            <Link to={`/stores/${storeId}`} className="hover:text-primary">Store</Link>
            <ChevronRight className="w-3 h-3" />
          </>
        )}
        <span className="text-text font-medium truncate">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">

        {/* Image */}
        <div className="aspect-square rounded-2xl overflow-hidden bg-mint/50 flex items-center justify-center">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name}
                 className="w-full h-full object-cover" />
          ) : (
            <Package className="w-24 h-24 text-primary/20" />
          )}
        </div>

        {/* Details */}
        <div className="space-y-5">
          {product.brand && (
            <p className="text-xs font-semibold uppercase tracking-widest text-text-muted">
              {product.brand}
            </p>
          )}
          <h1 className="font-display text-2xl font-bold text-text">{product.name}</h1>
          <p className="text-text-muted text-sm">{product.unit_label || product.unit}</p>

          {/* Rating */}
          <div className="flex items-center gap-2">
            <StarRating rating={product.avg_rating} size="md" />
            <span className="font-semibold text-text">{Number(product.avg_rating).toFixed(1)}</span>
            <span className="text-sm text-text-muted">({product.review_count} reviews)</span>
          </div>

          {/* Store-specific price & availability */}
          {inventory ? (
            <div className="card-flat p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-3xl font-bold text-text">
                  ₹{Number(inventory.price).toFixed(2)}
                </span>
                <div className={`flex items-center gap-1.5 text-sm font-semibold ${statusCls}`}>
                  <StatusIcon className="w-4 h-4" />
                  {statusLabel}
                </div>
              </div>
              {inventory.availability_status === 'low_stock' && (
                <p className="text-xs text-yellow-600 font-medium">
                  Only {inventory.quantity_available} left in stock
                </p>
              )}
              {data.freshness?.earliest_expiry && (
                <p className="text-xs text-primary bg-mint/60 rounded-lg px-2.5 py-1.5 font-medium">
                  Freshness verified · Best before {new Date(data.freshness.earliest_expiry).toLocaleDateString('en-IN')}
                </p>
              )}

              {/* Qty picker + add to cart */}
              {inventory.availability_status !== 'out_of_stock' && (
                <div className="flex items-center gap-4 pt-1">
                  <div className="flex items-center gap-2 border border-border rounded-xl p-1">
                    <button onClick={() => setQty((q) => Math.max(1, q - 1))}
                            className="w-8 h-8 rounded-lg bg-mint flex items-center justify-center hover:bg-mint-dark transition-colors">
                      <Minus className="w-3.5 h-3.5 text-primary" />
                    </button>
                    <span className="font-bold text-text w-8 text-center">{qty}</span>
                    <button
                      onClick={() => setQty((q) => Math.min(q + 1, inventory.quantity_available - cartQty))}
                      className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center hover:bg-primary-dark transition-colors">
                      <Plus className="w-3.5 h-3.5 text-white" />
                    </button>
                  </div>

                  <button onClick={handleAddToCart}
                          className="btn-primary flex-1 justify-center gap-2">
                    <ShoppingCart className="w-4 h-4" />
                    {cartQty > 0 ? 'Update Cart' : 'Add to Cart'}
                  </button>
                </div>
              )}

              {cartQty > 0 && (
                <p className="text-xs text-primary font-medium text-center">
                  {cartQty} in your cart
                </p>
              )}
            </div>
          ) : (
            <div className="card-flat p-4 text-center text-sm text-text-muted">
              Select a store below to see price and availability.
            </div>
          )}

          {/* Description */}
          {product.description && (
            <div>
              <h3 className="font-semibold text-sm mb-2">About this product</h3>
              <p className="text-sm text-text-muted leading-relaxed">{product.description}</p>
            </div>
          )}

          {/* Freshness Passport */}
          {data.freshness_passport && (
            <div className="card p-4 bg-mint/40 border-primary/20 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-sm text-primary flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Freshness Passport
                </h3>
                <span className={`badge text-xs ${
                  data.freshness_passport.freshness_status === 'Fresh'
                    ? 'badge-green'
                    : data.freshness_passport.freshness_status === 'Near Expiry'
                      ? 'badge-red'
                      : 'badge-yellow'
                }`}>
                  {data.freshness_passport.freshness_status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-text-muted">
                <p><strong>Store:</strong> {data.freshness_passport.store_name}</p>
                <p><strong>Batch #:</strong> {data.freshness_passport.batch_number}</p>
                {data.freshness_passport.mfg_date && (
                  <p><strong>Packed:</strong> {new Date(data.freshness_passport.mfg_date).toLocaleDateString('en-IN')}</p>
                )}
                <p><strong>Best Before:</strong> {new Date(data.freshness_passport.expiry_date).toLocaleDateString('en-IN')}</p>
                {data.freshness_passport.supplier_name && (
                  <p><strong>Supplier:</strong> {data.freshness_passport.supplier_name}</p>
                )}
                {data.freshness_passport.last_verified_at && (
                  <p><strong>Verified:</strong> {new Date(data.freshness_passport.last_verified_at).toLocaleDateString('en-IN')}</p>
                )}
              </div>
              {data.freshness_passport.storage_instructions && (
                <p className="text-xs text-text-muted pt-1 border-t border-border/60">
                  <strong>Storage:</strong> {data.freshness_passport.storage_instructions}
                </p>
              )}
              {data.freshness_passport.ingredients && (
                <p className="text-xs text-text-muted">
                  <strong>Ingredients:</strong> {data.freshness_passport.ingredients}
                </p>
              )}
            </div>
          )}

          {/* Category Return Policy + Wishlist */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {data.return_policy && (
              <p className="text-xs text-text-muted flex-1">
                <strong>Return Policy:</strong> {data.return_policy.policy_name} ({data.return_policy.return_window_hours}h window).
              </p>
            )}
            {user && (
              <button
                type="button"
                onClick={() => wishlistMutation.mutate()}
                className="btn-outline text-xs py-1.5 px-3 gap-1.5 shrink-0"
              >
                <Heart className="w-3.5 h-3.5 text-red-500" /> Save to Wishlist
              </button>
            )}
          </div>

          {/* Available at stores */}
          {stores.length > 0 && (
            <div>
              <h3 className="font-semibold text-sm mb-3">Available at</h3>
              <div className="space-y-2.5">
                {stores.map((s) => (
                  <Link key={s.store_id}
                        to={`/stores/${s.store_id}`}
                        className="card-flat flex items-center justify-between p-3 hover:border-primary transition-colors">
                    <div className="flex items-center gap-3">
                      {s.store_logo_url ? (
                        <img src={s.store_logo_url} alt={s.store_name} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                      ) : (
                        <Store className="w-5 h-5 text-primary" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-text">{s.store_name}</p>
                        <p className="text-xs text-text-muted">{s.distance_km?.toFixed(1)} km away</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-text">₹{Number(s.price).toFixed(2)}</p>
                      <span className={`text-[11px] font-semibold
                        ${s.availability_status === 'in_stock'  ? 'text-green-600' :
                          s.availability_status === 'low_stock' ? 'text-yellow-600' : 'text-red-500'}`}>
                        {statusMap[s.availability_status]?.label}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reviews */}
      {reviewsData?.reviews?.length > 0 && (
        <div className="mt-12">
          <h2 className="section-title mb-5">Customer Reviews</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {reviewsData.reviews.map((r) => (
              <div key={r.review_id} className="card-flat p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-mint flex items-center justify-center text-xs font-bold text-primary">
                      {r.customer_name?.[0]?.toUpperCase()}
                    </div>
                    <span className="text-sm font-semibold text-text">{r.customer_name}</span>
                  </div>
                  <StarRating rating={r.rating} size="sm" />
                </div>
                {r.comment && <p className="text-sm text-text-muted">{r.comment}</p>}
                <p className="text-xs text-text-light">
                  {new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
