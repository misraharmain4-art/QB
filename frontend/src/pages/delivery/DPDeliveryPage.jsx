import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, MapPin, Phone, Package, CheckCircle2, Navigation, AlertTriangle } from 'lucide-react';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function DPDeliveryPage() {
  const { id: assignmentId } = useParams();
  const qc = useQueryClient();
  const watchRef = useRef(null);
  const [locationActive, setLocationActive] = useState(false);
  const [liveCoords, setLiveCoords] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [otpCode, setOtpCode] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['dp-assignment', assignmentId],
    queryFn: () => api.get(`/delivery/assignments/${assignmentId}`).then(r => r.data.data),
    refetchInterval: 15000,
  });

  const mutation = useMutation({
    mutationFn: (action) => {
      if (action === 'accept')  return api.patch(`/delivery/assignments/${assignmentId}/accept`);
      if (action === 'reject')  return api.patch(`/delivery/assignments/${assignmentId}/reject`);
      if (action === 'pickup')  return api.patch(`/delivery/assignments/${assignmentId}/pickup`);
      if (action === 'deliver') {
        return api.patch(`/delivery/assignments/${assignmentId}/deliver`, {
          otp_code: otpCode || undefined,
          lat: liveCoords?.lat,
          lng: liveCoords?.lng,
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries(['dp-assignment', assignmentId]);
      toast.success('Status updated!');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Action failed'),
  });

  const sendGpsOnce = () => {
    if (!('geolocation' in navigator)) {
      toast.error('Geolocation not supported by this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLiveCoords(coords);
        setGpsError(null);
        try {
          await api.post('/delivery/location', { assignment_id: Number(assignmentId), ...coords });
          toast.success('GPS location updated');
        } catch {
          toast.error('Failed to send location');
        }
      },
      (err) => {
        setGpsError(err.code === 1 ? 'GPS permission denied in browser settings.' : 'Could not fetch GPS position.');
        toast.error('Unable to read GPS location');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Start GPS tracking when assignment is accepted
  useEffect(() => {
    const a = data?.assignment || data;
    if (!a) return;
    const shouldTrack = ['accepted', 'picked_up'].includes(a.assignment_status);

    if (shouldTrack && !locationActive && 'geolocation' in navigator) {
      setLocationActive(true);
      watchRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLiveCoords(coords);
          setGpsError(null);
          try {
            await api.post('/delivery/location', {
              assignment_id: Number(assignmentId),
              ...coords,
            });
          } catch { /* silent */ }
        },
        (err) => {
          setGpsError(err.code === 1 ? 'GPS permission denied. Allow location access in browser settings.' : 'GPS signal unavailable.');
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    }

    if (!shouldTrack && watchRef.current != null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
      setLocationActive(false);
    }

    return () => {
      if (watchRef.current != null) {
        navigator.geolocation.clearWatch(watchRef.current);
      }
    };
  }, [data, assignmentId]);

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <p className="text-text-muted py-16 text-center">Assignment not found.</p>;

  const a = data.assignment || data;
  const order = data.order || {};
  const items = data.items || [];

  return (
    <div className="max-w-lg space-y-5">
      <Link to="/delivery/assignments"
            className="flex items-center gap-1 text-sm text-text-muted hover:text-primary transition-colors">
        <ChevronLeft className="w-4 h-4" /> Back
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-text">Delivery #{assignmentId}</h1>
          <p className="text-sm text-text-muted mt-1">Order #{a.order_id}</p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-primary">₹{Number(a.earning_amount).toFixed(0)}</p>
          <p className="text-xs text-text-muted mt-0.5">your earning</p>
        </div>
      </div>

      {/* GPS active badge */}
      {locationActive && !gpsError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm font-medium">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 animate-pulse" />
            <span>
              Live GPS sharing active
              {liveCoords ? ` (${liveCoords.lat.toFixed(4)}, ${liveCoords.lng.toFixed(4)})` : ''}
            </span>
          </div>
          <button type="button" onClick={sendGpsOnce} className="text-xs underline font-semibold">
            Update now
          </button>
        </div>
      )}

      {gpsError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-yellow-50 border border-yellow-200 rounded-xl text-yellow-800 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{gpsError}</span>
          </div>
          <button type="button" onClick={sendGpsOnce} className="underline font-semibold">
            Retry GPS
          </button>
        </div>
      )}

      {/* Status + action */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-text-muted">Status</span>
          <span className={`badge text-xs ${
            a.assignment_status === 'pending'   ? 'badge-yellow' :
            a.assignment_status === 'accepted'  ? 'badge-blue' :
            a.assignment_status === 'picked_up' ? 'badge-blue' :
            a.assignment_status === 'delivered' ? 'badge-green' : 'badge-gray'}`}>
            {a.assignment_status?.replace(/_/g, ' ')}
          </span>
        </div>

        {a.assignment_status === 'pending' && (
          <div className="flex gap-3">
            <button onClick={() => mutation.mutate('accept')} disabled={mutation.isLoading}
                    className="btn-primary flex-1 justify-center">Accept</button>
            <button onClick={() => mutation.mutate('reject')} disabled={mutation.isLoading}
                    className="btn-outline flex-1 border-red-200 text-red-500 hover:bg-red-50">Reject</button>
          </div>
        )}
        {a.assignment_status === 'accepted' && (
          <button onClick={() => mutation.mutate('pickup')} disabled={mutation.isLoading}
                  className="btn-primary w-full justify-center gap-2">
            <Package className="w-4 h-4" /> Confirm Pickup from Store
          </button>
        )}
        {a.assignment_status === 'picked_up' && (
          <div className="space-y-2.5">
            <input
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="Customer Delivery OTP / Proof code (optional)"
              className="input text-sm"
            />
            <button onClick={() => mutation.mutate('deliver')} disabled={mutation.isLoading}
                    className="btn-primary w-full justify-center gap-2 bg-green-600 hover:bg-green-700">
              <CheckCircle2 className="w-4 h-4" /> Confirm Delivery
            </button>
          </div>
        )}
      </div>

      {/* Store */}
      <div className="card p-5">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Pickup from</p>
        <p className="font-semibold text-text">{a.store_name}</p>
        <p className="text-sm text-text-muted mt-1 flex items-start gap-1">
          <MapPin className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" /> {a.store_address}
        </p>
        {a.store_phone && (
          <a href={`tel:${a.store_phone}`}
             className="text-sm text-primary flex items-center gap-1 mt-2 hover:underline">
            <Phone className="w-3.5 h-3.5" /> {a.store_phone}
          </a>
        )}
        <a
          href={`https://maps.google.com/?q=${a.store_latitude},${a.store_longitude}`}
          target="_blank" rel="noreferrer"
          className="btn-secondary text-xs mt-3 inline-flex gap-1 py-2 px-3">
          <Navigation className="w-3.5 h-3.5" /> Navigate to Store
        </a>
      </div>

      {/* Customer */}
      <div className="card p-5">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Deliver to</p>
        <p className="font-semibold text-text">{order.customer_name}</p>
        <p className="text-sm text-text-muted mt-1 flex items-start gap-1">
          <MapPin className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" /> {order.delivery_address}
        </p>
        {order.customer_phone && (
          <a href={`tel:${order.customer_phone}`}
             className="text-sm text-primary flex items-center gap-1 mt-2 hover:underline">
            <Phone className="w-3.5 h-3.5" /> {order.customer_phone}
          </a>
        )}
        {(order.delivery_lat && order.delivery_lng || order.delivery_address) && (
          <a
            href={
              order.delivery_lat && order.delivery_lng
                ? `https://maps.google.com/?q=${order.delivery_lat},${order.delivery_lng}`
                : `https://maps.google.com/?q=${encodeURIComponent(order.delivery_address)}`
            }
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-xs mt-3 inline-flex gap-1 py-2 px-3"
          >
            <Navigation className="w-3.5 h-3.5" /> Navigate to Customer
          </a>
        )}
      </div>

      {/* Items */}
      <div className="card p-5">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-3">Order Items</p>
        <div className="space-y-2">
          {items.map(item => (
            <div key={item.order_item_id} className="flex justify-between text-sm">
              <span className="text-text">{item.product_name_snapshot} × {item.quantity}</span>
              <span className="text-text-muted">₹{Number(item.line_total).toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-border mt-3 pt-3 flex justify-between font-bold text-text">
          <span>Total</span>
          <span>₹{Number(order.grand_total).toFixed(2)}</span>
        </div>
        {order.payment_status === 'pending_cod' && (
          <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-sm text-yellow-700 font-medium">
            💵 Cash on Delivery – collect ₹{Number(order.grand_total).toFixed(2)} from customer
          </div>
        )}
      </div>
    </div>
  );
}
