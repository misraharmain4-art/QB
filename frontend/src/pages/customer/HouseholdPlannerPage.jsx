import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, ShoppingCart, Trash2, CheckSquare, Square, UserPlus } from 'lucide-react';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function HouseholdPlannerPage() {
  const qc = useQueryClient();
  const { fetchCart } = useCart();
  const [groupName, setGroupName] = useState('');
  const [budget, setBudget] = useState(5000);
  const [inviteCode, setInviteCode] = useState('');
  const [selectedProd, setSelectedProd] = useState('');
  const [qty, setQty] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['household-planner'],
    queryFn: () => api.get('/household').then((r) => r.data.data),
  });

  const { data: prodData } = useQuery({
    queryKey: ['planner-products'],
    queryFn: () => api.get('/products?limit=100').then((r) => r.data.data),
  });

  const createGroup = useMutation({
    mutationFn: (payload) => api.post('/household/groups', payload),
    onSuccess: () => {
      qc.invalidateQueries(['household-planner']);
      setGroupName('');
      toast.success('Household group created!');
    },
  });

  const joinGroup = useMutation({
    mutationFn: (invite_code) => api.post('/household/join', { invite_code }),
    onSuccess: () => {
      qc.invalidateQueries(['household-planner']);
      setInviteCode('');
      toast.success('Joined household group!');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Invalid code'),
  });

  const addItemMutation = useMutation({
    mutationFn: ({ listId, product_id, quantity }) => api.post(`/household/lists/${listId}/items`, { product_id, quantity }),
    onSuccess: () => {
      qc.invalidateQueries(['household-planner']);
      setSelectedProd('');
      toast.success('Added to shared list');
    },
  });

  const toggleItem = useMutation({
    mutationFn: ({ itemId, is_checked }) => api.patch(`/household/items/${itemId}`, { is_checked }),
    onSuccess: () => qc.invalidateQueries(['household-planner']),
  });

  const removeItem = useMutation({
    mutationFn: (itemId) => api.delete(`/household/items/${itemId}`),
    onSuccess: () => qc.invalidateQueries(['household-planner']),
  });

  const addListToCart = useMutation({
    mutationFn: (listId) => api.post(`/household/lists/${listId}/to-cart`),
    onSuccess: async (res) => {
      await fetchCart();
      toast.success(res.data.message);
    },
  });

  if (isLoading) return <LoadingSpinner fullscreen />;

  const groups = data?.groups || [];
  const monthlySpend = Number(data?.monthly_spend || 0);
  const products = prodData?.products || [];

  return (
    <div className="page-container py-8 space-y-6">
      <div>
        <h1 className="section-title">Family Grocery Planner</h1>
        <p className="text-sm text-text-muted mt-1">Shared household shopping lists, recurring baskets & monthly grocery budget</p>
      </div>

      {/* Create or Join Household */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form
          onSubmit={(e) => { e.preventDefault(); createGroup.mutate({ name: groupName, monthly_budget: budget }); }}
          className="card p-5 space-y-3"
        >
          <h2 className="font-semibold text-sm flex items-center gap-2"><Users className="w-4 h-4 text-primary" /> Create Household Group</h2>
          <div className="grid grid-cols-3 gap-2">
            <input required placeholder="e.g. Sharma Family" value={groupName} onChange={(e) => setGroupName(e.target.value)} className="input col-span-2 text-sm" />
            <input required type="number" min="500" placeholder="Budget ₹" value={budget} onChange={(e) => setBudget(e.target.value)} className="input text-sm" />
          </div>
          <button type="submit" className="btn-primary text-xs gap-1.5"><Plus className="w-3.5 h-3.5" /> Create Group</button>
        </form>

        <form
          onSubmit={(e) => { e.preventDefault(); joinGroup.mutate(inviteCode); }}
          className="card p-5 space-y-3"
        >
          <h2 className="font-semibold text-sm flex items-center gap-2"><UserPlus className="w-4 h-4 text-primary" /> Join Family Group by Code</h2>
          <div className="flex gap-2">
            <input required placeholder="Enter Invite Code (e.g. FAM-A1B2C3)" value={inviteCode} onChange={(e) => setInviteCode(e.target.value.toUpperCase())} className="input text-sm flex-1" />
            <button type="submit" className="btn-outline text-xs px-4">Join</button>
          </div>
        </form>
      </div>

      {/* Groups & Lists */}
      {groups.map((g) => {
        const pct = Math.min(100, Math.round((monthlySpend / Math.max(1, Number(g.monthly_budget))) * 100));
        return (
          <div key={g.group_id} className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-text">{g.name}</h2>
                <p className="text-xs text-text-muted">
                  Invite Code: <strong className="text-primary">{g.invite_code}</strong> · {g.members?.length || 1} member(s)
                </p>
              </div>
              <div className="min-w-[220px]">
                <div className="flex justify-between text-xs mb-1">
                  <span>Monthly Spend: ₹{monthlySpend.toFixed(0)}</span>
                  <span>Budget: ₹{Number(g.monthly_budget).toFixed(0)}</span>
                </div>
                <div className="w-full h-2 bg-mint rounded-full overflow-hidden">
                  <div className={`h-full ${pct >= 90 ? 'bg-red-500' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>

            {(g.lists || []).map((list) => (
              <div key={list.list_id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-text text-sm">{list.name}</h3>
                    <p className="text-xs text-text-muted capitalize">Recurrence: {list.recurrence} {list.reminder_day ? `· Every ${list.reminder_day}` : ''}</p>
                  </div>
                  <button onClick={() => addListToCart.mutate(list.list_id)} className="btn-primary text-xs py-1.5 px-3 gap-1.5">
                    <ShoppingCart className="w-3.5 h-3.5" /> Add List to Cart
                  </button>
                </div>

                {/* Add Item */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (selectedProd) addItemMutation.mutate({ listId: list.list_id, product_id: Number(selectedProd), quantity: Number(qty) });
                  }}
                  className="flex gap-2"
                >
                  <select required value={selectedProd} onChange={(e) => setSelectedProd(e.target.value)} className="input text-sm flex-1">
                    <option value="">Select grocery item to add…</option>
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>{p.name} ({p.unit})</option>
                    ))}
                  </select>
                  <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className="input text-sm w-20" />
                  <button type="submit" className="btn-outline text-xs px-3">Add</button>
                </form>

                {/* List Items */}
                <div className="space-y-2">
                  {(list.items || []).map((it) => (
                    <div key={it.list_item_id} className="flex items-center justify-between p-2.5 rounded-xl bg-background">
                      <button onClick={() => toggleItem.mutate({ itemId: it.list_item_id, is_checked: !it.is_checked })} className="flex items-center gap-2.5 text-left">
                        {it.is_checked ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4 text-text-muted" />}
                        <span className={`text-sm ${it.is_checked ? 'line-through text-text-muted' : 'text-text font-medium'}`}>
                          {it.product_name} × {it.quantity} ({it.unit})
                        </span>
                      </button>
                      <button onClick={() => removeItem.mutate(it.list_item_id)} className="text-red-400 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {(!list.items || list.items.length === 0) && (
                    <p className="text-xs text-text-muted py-2">No items yet in this list.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
