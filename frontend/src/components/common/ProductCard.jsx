import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Minus, ShoppingCart, Star, Package } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import toast from 'react-hot-toast';

const statusConfig = {
  in_stock:     { label: 'In Stock',    cls: 'tag-in-stock' },
  low_stock:    { label: 'Low Stock',   cls: 'tag-low-stock' },
  out_of_stock: { label: 'Out of Stock', cls: 'tag-out-of-stock' },
};

export default function ProductCard({ item, storeId }) {
  // item = store_inventory row joined with product info
  const {
    inventory_id, product_id, name, brand, unit_label, unit,
    price, quantity_available, availability_status, image_url, avg_rating,
  } = item;

  const { cartItems, addItem, updateItem, removeItem } = useCart();
  const inCart = cartItems.find((c) => c.inventory_id === inventory_id);
  const qty    = inCart?.quantity ?? 0;

  const [loading, setLoading] = useState(false);
  const outOfStock = availability_status === 'out_of_stock';

  const handleAdd = async () => {
    if (outOfStock) return;
    setLoading(true);
    try {
      await addItem({ inventory_id, storeId, quantity: 1 });
      toast.success('Added to cart');
    } catch (e) {
      if (e.response?.status === 401) {
        toast.error('Please sign in as a customer to add items');
      } else {
        toast.error(e.response?.data?.error?.message || e.message || 'Could not add to cart');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleIncrease = async () => {
    if (qty >= quantity_available) {
      toast.error(`Only ${quantity_available} available`);
      return;
    }
    try {
      await updateItem(inventory_id, qty + 1);
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Could not update cart');
    }
  };

  const handleDecrease = async () => {
    try {
      if (qty <= 1) await removeItem(inventory_id);
      else await updateItem(inventory_id, qty - 1);
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Could not update cart');
    }
  };

  const { label: statusLabel, cls: statusCls } = statusConfig[availability_status] || statusConfig.in_stock;

  return (
    <div className="card flex flex-col overflow-hidden group">

      {/* Image */}
      <Link to={`/products/${product_id}?store=${storeId}`} className="relative h-40 overflow-hidden bg-mint/50">
        {image_url ? (
          <img
            src={image_url}
            alt={name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-10 h-10 text-primary/20" />
          </div>
        )}
        <div className="absolute top-2 left-2">
          <span className={`badge text-[11px] ${statusCls}`}>{statusLabel}</span>
        </div>
        {availability_status === 'low_stock' && (
          <div className="absolute bottom-2 left-2">
            <span className="badge badge-yellow text-[10px]">
              Only {quantity_available} left
            </span>
          </div>
        )}
      </Link>

      {/* Info */}
      <div className="p-3 flex flex-col flex-1 gap-2">
        <div className="flex-1">
          {brand && (
            <p className="text-[11px] text-text-light font-medium uppercase tracking-wide">{brand}</p>
          )}
          <Link to={`/products/${product_id}?store=${storeId}`}
                className="text-sm font-semibold text-text leading-snug hover:text-primary transition-colors line-clamp-2 mt-0.5">
            {name}
          </Link>
          <p className="text-xs text-text-muted mt-0.5">{unit_label || unit}</p>
        </div>

        {/* Rating */}
        {avg_rating > 0 && (
          <div className="flex items-center gap-1">
            <Star className="w-3 h-3 text-accent-yellow fill-accent-yellow" />
            <span className="text-xs font-medium text-text">{Number(avg_rating).toFixed(1)}</span>
          </div>
        )}

        {/* Price + cart control */}
        <div className="flex items-center justify-between mt-auto pt-2 border-t border-border">
          <div>
            <span className="text-base font-bold text-text">₹{Number(price).toFixed(2)}</span>
          </div>

          {outOfStock ? (
            <span className="text-xs text-text-muted italic">Unavailable</span>
          ) : qty === 0 ? (
            <button
              onClick={handleAdd}
              disabled={loading}
              className="flex items-center gap-1.5 bg-primary hover:bg-primary-dark text-white
                         text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleDecrease}
                className="w-7 h-7 rounded-lg bg-mint hover:bg-mint-dark flex items-center justify-center transition-colors"
              >
                <Minus className="w-3 h-3 text-primary" />
              </button>
              <span className="text-sm font-bold text-text w-5 text-center">{qty}</span>
              <button
                onClick={handleIncrease}
                className="w-7 h-7 rounded-lg bg-primary hover:bg-primary-dark flex items-center justify-center transition-colors"
              >
                <Plus className="w-3 h-3 text-white" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
