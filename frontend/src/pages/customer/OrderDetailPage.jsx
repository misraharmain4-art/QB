import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Package, MapPin, Clock, CheckCircle2,
  XCircle, Store, ChevronRight, Navigation, RotateCcw
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { getStoredUser } from '../../utils/storage';
import GoogleMapView from '../../components/common/GoogleMapView';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';

const STEPS = [
  { status: 'placed',           label: 'Order Placed' },
  { status: 'confirmed',        label: 'Confirmed' },
  { status: 'preparing',        label: 'Preparing' },
  { status: 'ready',            label: 'Ready' },
  { status: 'out_for_delivery', label: 'Out for Delivery' },
  { status: 'delivered',        label: 'Delivered' },
];

const STEP_INDEX = Object.fromEntries(STEPS.map((s, i) => [s.status, i]));
const ACTIVE_IDX = (status) => STEP_INDEX[status] ?? (status === 'assigned' || status === 'picked_up' ? 4 : -1);

function ProgressBar({ status }) {
  const idx = ACTIVE_IDX(status);
  const cancelled = status === 'cancelled' || status === 'refunded';
  return (
    <div className="card p-5 mb-6">
      <h3 className="font-semibold text-text mb-4 text-sm">Order Progress</h3>
      {cancelled ? (
        <div className="flex items-center gap-2 text-red-500">
          <XCircle className="w-5 h-5" />
          <span className="font-semibold">Order Cancelled</span>
        </div>
      ) : (
        <div className="flex items-center">
          {STEPS.map((step, i) => (
            <div key={step.status} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold
                  ${i <= idx ? 'bg-primary text-white' : 'bg-mint text-text-muted'}`}>
                  {i <= idx ? <CheckCircle2 className="w-4 h-4" /> : <span>{i + 1}</span>}
                </div>
                <span className={`text-[10px] mt-1 text-center max-w-[60px] leading-tight
                  ${i <= idx ? 'text-primary font-semibold' : 'text-text-muted'}`}>
                  {step.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-0.5 mx-1 mb-5 ${i < idx ? 'bg-primary' : 'bg-border'}`} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { fetchCart } = useCart();
  const qc = useQueryClient();
  const [liveLoc, setLiveLoc] = useState(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnForm, setReturnForm] = useState({ request_type: 'refund', reason: 'damaged_product', description: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.get(`/orders/${orderId}`).then((r) => r.data.data),
    refetchInterval: 15000, // poll every 15s for status updates
  });

  const assignmentId = data?.assignment_id;
  const orderStatus = data?.order_status;

  useEffect(() => {
    if (!assignmentId || !['assigned', 'picked_up', 'out_for_delivery'].includes(orderStatus)) return;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5001';
    const stored = getStoredUser();
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      auth: stored?.token ? { token: stored.token } : undefined,
    });
    socket.emit('join_order', orderId);
    socket.on(`delivery:location:${assignmentId}`, (coords) => {
      setLiveLoc(coords);
    });
    socket.on('order_status', () => {
      qc.invalidateQueries(['order', orderId]);
    });
    return () => {
      socket.emit('leave_order', orderId);
      socket.disconnect();
    };
  }, [assignmentId, orderStatus, orderId, qc]);

  const cancelMutation = useMutation({
    mutationFn: () => api.post(`/orders/${orderId}/cancel`),
    onSuccess: () => {
      toast.success('Order cancelled');
      qc.invalidateQueries(['order', orderId]);
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Could not cancel'),
  });

  const reorderMutation = useMutation({
    mutationFn: () => api.post(`/orders/${orderId}/reorder`),
    onSuccess: async (res) => {
      await fetchCart();
      toast.success(res.data.message);
      navigate('/cart');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Reorder failed'),
  });

  const returnMutation = useMutation({
    mutationFn: (payload) => api.post('/returns', { order_id: Number(orderId), ...payload }),
    onSuccess: () => {
      toast.success('Return / Exchange request submitted!');
      setReturnOpen(false);
      navigate('/returns');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Request failed'),
  });

  if (isLoading) return <LoadingSpinner fullscreen />;
  if (!data) return <p className="page-container py-16 text-center text-text-muted">Order not found.</p>;

  const order = data.order || data;
  const items = data.items || order.items || [];
  const canCancel = ['placed', 'confirmed'].includes(order.order_status);

  return (
    <div className="page-container py-8 max-w-3xl">

      {/* Breadcrumb */}
      <nav className="text-xs text-text-muted flex items-center gap-1 mb-6">
        <Link to="/orders" className="hover:text-primary">My Orders</Link>
        <ChevronRight className="w-3 h-3" />
        <span className="text-text font-medium">Order #{orderId}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="section-title">Order #{orderId}</h1>
          <p className="text-xs text-text-muted mt-1 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {new Date(order.created_at).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {order.order_status === 'delivered' && (
            <>
              <button onClick={() => reorderMutation.mutate()} className="btn-outline text-xs py-2 px-3 gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-primary" /> Reorder
              </button>
              <button onClick={() => setReturnOpen(true)} className="btn-primary text-xs py-2 px-3">
                Return / Exchange
              </button>
            </>
          )}
          {canCancel && (
            <button onClick={() => cancelMutation.mutate()}
                    disabled={cancelMutation.isLoading}
                    className="text-sm text-red-500 hover:text-red-600 font-semibold border border-red-200 hover:bg-red-50 px-4 py-2 rounded-xl transition-colors">
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <ProgressBar status={order.order_status} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* Order items */}
        <div className="card p-5">
          <h2 className="font-semibold text-text mb-4 text-sm flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" /> Items
          </h2>
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.order_item_id} className="flex justify-between text-sm">
                <div>
                  <p className="font-medium text-text">{item.product_name_snapshot}</p>
                  <p className="text-xs text-text-muted">× {item.quantity}</p>
                </div>
                <p className="font-semibold text-text">₹{Number(item.line_total).toFixed(2)}</p>
              </div>
            ))}
          </div>
          {/* Totals */}
          <div className="border-t border-border mt-4 pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-text-muted">
              <span>Subtotal</span><span>₹{Number(order.subtotal).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-text-muted">
              <span>Delivery</span><span>₹{Number(order.delivery_fee).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-text-muted">
              <span>Platform fee</span><span>₹{Number(order.platform_fee).toFixed(2)}</span>
            </div>
            {Number(order.discount) > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span><span>-₹{Number(order.discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-text text-base border-t border-border pt-2">
              <span>Total</span><span>₹{Number(order.grand_total).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Meta */}
        <div className="space-y-4">

          {/* Store */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Store</h3>
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm font-semibold text-text">{order.store_name}</p>
                <p className="text-xs text-text-muted">{order.store_address}</p>
              </div>
            </div>
          </div>

          {/* Delivery address */}
          {order.fulfillment_type === 'home_delivery' && order.delivery_address && (
            <div className="card p-4">
              <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Delivery Address</h3>
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <p className="text-sm text-text leading-relaxed">{order.delivery_address}</p>
              </div>
            </div>
          )}

          {/* Live Delivery Partner GPS */}
          {(liveLoc || (order.dp_lat && order.dp_lng)) &&
            ['assigned', 'picked_up', 'out_for_delivery'].includes(order.order_status) && (() => {
              const lat = liveLoc?.lat ?? order.dp_lat;
              const lng = liveLoc?.lng ?? order.dp_lng;
              return (
                <div className="card p-4 bg-green-50/70 border-green-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-green-800 uppercase tracking-wide flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 animate-pulse" /> Live Partner GPS
                    </h3>
                    {order.delivery_partner_name && (
                      <span className="text-xs font-medium text-green-800">{order.delivery_partner_name}</span>
                    )}
                  </div>
                  <p className="text-xs text-green-700">
                    Coordinates: {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
                  </p>
                  <a
                    href={`https://maps.google.com/?q=${lat},${lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary text-xs py-1.5 px-3 inline-flex gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5" /> View on Map
                  </a>
                  <GoogleMapView
                    storeLocation={order.store_lat ? { lat: order.store_lat, lng: order.store_lng, label: order.store_name } : null}
                    deliveryLocation={order.delivery_lat ? { lat: order.delivery_lat, lng: order.delivery_lng, label: 'Delivery' } : null}
                    partnerLocation={{ lat, lng }}
                    height="180px"
                  />
                </div>
              );
            })()}

          {/* Self pickup code */}
          {order.fulfillment_type === 'self_pickup' && order.pickup_code && (
            <div className="card p-4 text-center bg-mint">
              <p className="text-xs text-text-muted mb-1">Your pickup code</p>
              <p className="font-display text-3xl font-bold text-primary tracking-widest">
                {order.pickup_code}
              </p>
              <p className="text-xs text-text-muted mt-2">Show this to the store when collecting your order</p>
            </div>
          )}

          {/* Payment */}
          <div className="card p-4">
            <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Payment</h3>
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted capitalize">{order.payment_method || 'Online'}</span>
              <span className={`badge ${
                order.payment_status === 'paid'        ? 'badge-green'  :
                order.payment_status === 'pending_cod' ? 'badge-yellow' :
                order.payment_status === 'refunded'    ? 'badge-blue'   : 'badge-gray'
              }`}>
                {order.payment_status?.replace('_', ' ')}
              </span>
            </div>
          </div>

          {Array.isArray(order.status_history) && order.status_history.length > 0 && (
            <div className="card p-4">
              <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Status Timeline</h3>
              <div className="space-y-2">
                {order.status_history.map((h) => (
                  <div key={h.history_id} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text capitalize">{h.status.replace(/_/g, ' ')}</span>
                    <span className="text-text-muted">{new Date(h.created_at).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={returnOpen} onClose={() => setReturnOpen(false)} title={`Return / Exchange Order #${orderId}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            returnMutation.mutate(returnForm);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <select value={returnForm.request_type} onChange={(e) => setReturnForm({ ...returnForm, request_type: e.target.value })} className="input text-sm">
              <option value="refund">Refund</option>
              <option value="exchange">Exchange</option>
            </select>
            <select value={returnForm.reason} onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })} className="input text-sm">
              <option value="damaged_product">Damaged product</option>
              <option value="wrong_product">Wrong product</option>
              <option value="missing_item">Missing item</option>
              <option value="expired_product">Expired product</option>
              <option value="poor_quality">Poor quality</option>
              <option value="incorrect_quantity">Incorrect quantity</option>
              <option value="not_as_described">Not as described</option>
            </select>
          </div>
          <textarea
            required
            rows={3}
            placeholder="Describe the issue with item(s)..."
            value={returnForm.description}
            onChange={(e) => setReturnForm({ ...returnForm, description: e.target.value })}
            className="input text-sm"
          />
          <button type="submit" disabled={returnMutation.isLoading} className="btn-primary w-full justify-center">
            Submit Request
          </button>
        </form>
      </Modal>
    </div>
  );
}
