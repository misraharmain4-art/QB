import { Link, useNavigate } from 'react-router-dom';
import { Plus, Minus, Trash2, ShoppingCart, ArrowRight, Store } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import EmptyState from '../../components/common/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';

function CartItem({ item }) {
  const { updateItem, removeItem } = useCart();
  return (
    <div className="flex gap-4 py-4 border-b border-border last:border-b-0">
      {/* Image */}
      <div className="w-16 h-16 rounded-xl bg-mint/50 overflow-hidden shrink-0 flex items-center justify-center">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
        ) : (
          <ShoppingCart className="w-6 h-6 text-primary/30" />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm text-text leading-snug">{item.name}</p>
        <p className="text-xs text-text-muted mt-0.5">{item.unit_label}</p>
        <p className="text-primary font-bold text-sm mt-1">₹{Number(item.unit_price_snapshot).toFixed(2)}</p>
      </div>

      {/* Qty controls */}
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2 border border-border rounded-lg">
          <button onClick={() => { if (item.quantity <= 1) removeItem(item.inventory_id); else updateItem(item.inventory_id, item.quantity - 1); }}
                  className="w-7 h-7 flex items-center justify-center hover:bg-mint rounded-l-lg transition-colors">
            {item.quantity <= 1 ? <Trash2 className="w-3 h-3 text-red-400" /> : <Minus className="w-3 h-3 text-primary" />}
          </button>
          <span className="text-sm font-bold w-6 text-center">{item.quantity}</span>
          <button onClick={() => updateItem(item.inventory_id, item.quantity + 1)}
                  className="w-7 h-7 flex items-center justify-center hover:bg-mint rounded-r-lg transition-colors">
            <Plus className="w-3 h-3 text-primary" />
          </button>
        </div>
        <p className="text-sm font-semibold text-text">
          ₹{(item.unit_price_snapshot * item.quantity).toFixed(2)}
        </p>
      </div>
    </div>
  );
}

export default function CartPage() {
  const { cartItems, cartStore, loading, clearCart, subtotal } = useCart();
  const navigate = useNavigate();

  if (loading) return <LoadingSpinner fullscreen />;

  const deliveryFee  = subtotal > 0 ? 30 : 0;
  const platformFee  = subtotal > 0 ? 10 : 0;
  const grandTotal   = subtotal + deliveryFee + platformFee;

  return (
    <div className="page-container py-8">
      <h1 className="section-title mb-6">Your Cart</h1>

      {cartItems.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Browse nearby stores and add items to get started."
          action={<Link to="/stores" className="btn-primary">Browse stores</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Items list */}
          <div className="lg:col-span-2">
            {/* Store header */}
            {cartStore && (
              <div className="card-flat p-3 mb-4 flex items-center gap-3">
                <Store className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-xs text-text-muted">Ordering from</p>
                  <p className="text-sm font-semibold text-text">{cartStore.store_name}</p>
                </div>
                <Link to={`/stores/${cartStore.store_id}`}
                      className="ml-auto text-xs text-primary hover:underline">
                  View store
                </Link>
              </div>
            )}

            <div className="card p-5">
              {cartItems.map((item) => <CartItem key={item.cart_item_id} item={item} />)}

              <button onClick={clearCart}
                      className="mt-4 text-xs text-text-muted hover:text-red-500 transition-colors flex items-center gap-1">
                <Trash2 className="w-3 h-3" />
                Clear cart
              </button>
            </div>
          </div>

          {/* Summary */}
          <div className="lg:col-span-1">
            <div className="card p-5 sticky top-24 space-y-4">
              <h2 className="font-semibold text-text text-base">Order Summary</h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-text-muted">
                  <span>Subtotal ({cartItems.length} items)</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-text-muted">
                  <span>Delivery fee</span>
                  <span>₹{deliveryFee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-text-muted">
                  <span>Platform fee</span>
                  <span>₹{platformFee.toFixed(2)}</span>
                </div>
                <div className="border-t border-border pt-2.5 flex justify-between font-bold text-text text-base">
                  <span>Total</span>
                  <span>₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              <button
                onClick={() => navigate('/checkout')}
                className="btn-primary w-full justify-center gap-2 py-3">
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </button>

              <Link to="/stores" className="block text-center text-sm text-primary hover:underline">
                Continue shopping
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
