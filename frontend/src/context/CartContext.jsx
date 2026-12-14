/**
 * CartContext – manages cart state.
 * Cart is scoped to one store. If a user adds from a different store,
 * they're prompted to clear the existing cart first.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState([]);    // array of cart_item rows
  const [cartStore, setCartStore] = useState(null);  // { store_id, store_name }
  const [cartId,    setCartId]    = useState(null);
  const [loading,   setLoading]   = useState(false);

  const itemCount = cartItems.reduce((s, i) => s + i.quantity, 0);
  const subtotal  = cartItems.reduce((s, i) => s + i.unit_price_snapshot * i.quantity, 0);

  // ── Load cart from server when user logs in ──────────────────────────────
  const fetchCart = useCallback(async () => {
    if (!user || user.role !== 'customer') return;
    setLoading(true);
    try {
      const { data } = await api.get('/cart');
      if (data.data) {
        setCartId(data.data.cart_id);
        setCartStore({ store_id: data.data.store_id, store_name: data.data.store_name });
        setCartItems(data.data.items || []);
      }
    } catch {
      // No cart yet or network error – start empty
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchCart(); }, [fetchCart]);

  // ── Add item ─────────────────────────────────────────────────────────────
  const addItem = useCallback(async ({ inventory_id, storeId, quantity = 1 }) => {
    const { data } = await api.post('/cart/items', { inventory_id, quantity });
    setCartId(data.data.cart_id);
    setCartStore({ store_id: data.data.store_id, store_name: data.data.store_name });
    setCartItems(data.data.items);
  }, []);

  // ── Update quantity ───────────────────────────────────────────────────────
  const updateItem = useCallback(async (inventory_id, quantity) => {
    const item = cartItems.find((i) => i.inventory_id === inventory_id);
    if (!item) return;
    const { data } = await api.put(`/cart/items/${item.cart_item_id}`, { quantity });
    setCartItems(data.data.items);
  }, [cartItems]);

  // ── Remove item ───────────────────────────────────────────────────────────
  const removeItem = useCallback(async (inventory_id) => {
    const item = cartItems.find((i) => i.inventory_id === inventory_id);
    if (!item) return;
    const { data } = await api.delete(`/cart/items/${item.cart_item_id}`);
    setCartItems(data.data.items);
    if (data.data.items.length === 0) { setCartStore(null); setCartId(null); }
  }, [cartItems]);

  // ── Clear cart ────────────────────────────────────────────────────────────
  const clearCart = useCallback(async () => {
    await api.delete('/cart');
    setCartItems([]);
    setCartStore(null);
    setCartId(null);
  }, []);

  return (
    <CartContext.Provider value={{
      cartItems, cartStore, cartId, loading,
      itemCount, subtotal,
      addItem, updateItem, removeItem, clearCart, fetchCart,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
};
