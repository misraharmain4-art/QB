import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Package, MapPin, Phone, Clock, ChevronLeft,
  CheckCircle2, XCircle, Truck, QrCode
} from 'lucide-react';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

const ORDER_ACTIONS = {
  placed:    [{ label: 'Accept Order',  action: 'accept', cls: 'btn-primary'  },
              { label: 'Reject Order',  action: 'reject', cls: 'btn-outline border-red-200 text-red-500 hover:bg-red-50' }],
  confirmed: [{ label: 'Start Preparing', action: 'preparing', cls: 'btn-primary' }],
  preparing: [{ label: 'Mark as Ready',   action: 'ready',     cls: 'btn-primary' }],
  ready:     [],
};

export default function SKOrderDetailPage() {
  const { orderId } = useParams();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['sk-order', orderId],
    queryFn: () => api.get(`/shopkeeper/orders/${orderId}`).then(r => r.data.data),
    refetchInterval: 15000,
  });

  const statusMutation = useMutation({
    mutationFn: (action) => {
      if (action === 'accept')    return api.patch(`/shopkeeper/orders/${orderId}/accept`);
      if (action === 'reject')    return api.patch(`/shopkeeper/orders/${orderId}/reject`);
      if (action === 'collected') return api.patch(`/shopkeeper/orders/${orderId}/collected`);
      return api.patch(`/shopkeeper/orders/${orderId}/status`, { status: action });
    },
    onSuccess: () => { qc.invalidateQueries(['sk-order', orderId]); qc.invalidateQueries(['sk-orders']); toast.success('Order updated!'); },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Action failed'),
  });

  if (isLoading) return <LoadingSpinner />;
  if (!data)     return <p className="text-text-muted py-16 text-center">Order not found.</p>;

  const order = data.order || data;
  const items = data.items || order.items || [];
  const actions = ORDER_ACTIONS[order.order_status] || [];

  return (
    <div className="max-w-2xl space-y-5">
      {/* Back */}
      <Link to="/shopkeeper/orders" className="flex items-center gap-1 text-sm text-text-muted hover:text-primary transition-colors">
        <ChevronLeft className="w-4 h-4" /> Back to Orders
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-text">Order #{orderId}</h1>
          <p className="text-sm text-text-muted mt-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {new Date(order.created_at).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {actions.map(a => (
            <button key={a.action} onClick={() => statusMutation.mutate(a.action)}
                    disabled={statusMutation.isLoading}
                    className={`${a.cls} text-sm px-4 py-2`}>
              {a.label}
            </button>
          ))}
          {order.order_status === 'ready' && order.fulfillment_type === 'self_pickup' && (
            <button onClick={() => statusMutation.mutate('collected')}
                    disabled={statusMutation.isLoading}
                    className="btn-primary text-sm px-4 py-2 gap-2">
              <CheckCircle2 className="w-4 h-4" /> Mark Collected
            </button>
          )}
        </div>
      </div>

      {/* Customer info */}
      <div className="card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Customer</p>
          <p className="text-sm font-semibold text-text">{order.customer_name}</p>
          {order.customer_phone && (
            <a href={`tel:${order.customer_phone}`}
               className="text-sm text-primary flex items-center gap-1 mt-1 hover:underline">
              <Phone className="w-3.5 h-3.5" /> {order.customer_phone}
            </a>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Fulfillment</p>
          <span className="badge badge-blue capitalize">{order.fulfillment_type?.replace('_', ' ')}</span>
          {order.delivery_management_type && (
            <span className="badge badge-gray capitalize ml-2">{order.delivery_management_type?.replace('_', ' ')} delivery</span>
          )}
        </div>
        {order.delivery_address && (
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Delivery Address</p>
            <p className="text-sm text-text flex items-start gap-1">
              <MapPin className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" />
              {order.delivery_address}
            </p>
          </div>
        )}
        {order.fulfillment_type === 'self_pickup' && order.pickup_code && (
          <div className="sm:col-span-2 bg-mint rounded-xl p-4 text-center">
            <QrCode className="w-6 h-6 text-primary mx-auto mb-1" />
            <p className="text-xs text-text-muted">Pickup Code</p>
            <p className="font-display text-2xl font-bold text-primary tracking-widest mt-1">{order.pickup_code}</p>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="card p-5">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-4">Items</p>
        <div className="space-y-3">
          {items.map(item => (
            <div key={item.order_item_id} className="flex justify-between text-sm border-b border-border pb-3 last:border-0 last:pb-0">
              <div>
                <p className="font-medium text-text">{item.product_name_snapshot}</p>
                <p className="text-xs text-text-muted">× {item.quantity} @ ₹{Number(item.unit_price_snapshot).toFixed(2)}</p>
              </div>
              <p className="font-semibold text-text">₹{Number(item.line_total).toFixed(2)}</p>
            </div>
          ))}
        </div>
        {/* Totals */}
        <div className="border-t border-border mt-4 pt-3 space-y-1.5 text-sm">
          <div className="flex justify-between text-text-muted"><span>Subtotal</span><span>₹{Number(order.subtotal).toFixed(2)}</span></div>
          <div className="flex justify-between text-text-muted"><span>Delivery fee</span><span>₹{Number(order.delivery_fee).toFixed(2)}</span></div>
          <div className="flex justify-between font-bold text-text text-base border-t border-border pt-2">
            <span>Total</span><span>₹{Number(order.grand_total).toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Payment */}
      <div className="card p-5">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Payment</p>
        <div className="flex items-center justify-between text-sm">
          <span className="text-text-muted capitalize">{order.payment_method || 'Online'}</span>
          <span className={`badge ${order.payment_status === 'paid' ? 'badge-green' : order.payment_status === 'pending_cod' ? 'badge-yellow' : 'badge-gray'}`}>
            {order.payment_status?.replace('_', ' ')}
          </span>
        </div>
      </div>

      {order.notes && (
        <div className="card p-5">
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Customer Notes</p>
          <p className="text-sm text-text italic">"{order.notes}"</p>
        </div>
      )}
    </div>
  );
}
