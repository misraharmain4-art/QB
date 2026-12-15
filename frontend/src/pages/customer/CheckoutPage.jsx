import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { MapPin, Bike, Package2, CreditCard, Banknote, ChevronRight, Lock, Navigation, Tag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useLocation } from '../../context/LocationContext';
import api from '../../services/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const FULFILLMENT = [
  { value: 'home_delivery', label: 'Home Delivery', icon: Bike,
    description: 'Delivered to your door' },
  { value: 'self_pickup',   label: 'Self Pickup',   icon: Package2,
    description: 'Collect from store' },
];

const DELIVERY_MGMT = [
  { value: 'quickbasket', label: 'QuickBasket Delivery', description: 'We assign a delivery partner' },
  { value: 'shopkeeper',  label: 'Store Delivery',       description: 'Store arranges delivery' },
];

const PAYMENT = [
  { value: 'razorpay', label: 'Pay Online',         icon: CreditCard, description: 'Cards, UPI, Netbanking' },
  { value: 'cod',      label: 'Cash on Delivery',  icon: Banknote,   description: 'Pay when order arrives' },
];

export default function CheckoutPage() {
  const { cartItems, cartStore, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { location, detecting, detectGPS } = useLocation();
  const navigate = useNavigate();

  const [fulfillment, setFulfillment]   = useState('home_delivery');
  const [deliveryMgmt, setDeliveryMgmt] = useState('quickbasket');
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [submitting, setSubmitting]     = useState(false);
  const [couponInput, setCouponInput]   = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [coords, setCoords]             = useState(() =>
    location.source === 'gps' ? { latitude: location.lat, longitude: location.lng } : null
  );

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    defaultValues: {
      address_line1: location.address_line1 || '',
      city: location.city && location.city !== 'Current GPS' ? location.city : 'Hyderabad',
      state: location.state || 'Telangana',
      pincode: location.pincode || '',
    },
  });

  const handleUseGPS = async () => {
    const res = await detectGPS({ silent: false });
    if (!res) return;
    setCoords({ latitude: res.lat, longitude: res.lng });
    if (res.address_line1) setValue('address_line1', res.address_line1, { shouldValidate: true });
    if (res.city && res.city !== 'Current GPS') setValue('city', res.city, { shouldValidate: true });
    if (res.state) setValue('state', res.state);
    if (res.pincode && /^\d{6}$/.test(res.pincode)) setValue('pincode', res.pincode, { shouldValidate: true });
  };

  const deliveryFee = fulfillment === 'home_delivery' ? 30 : 0;
  const platformFee = 10;
  const discount    = appliedCoupon?.discount || 0;
  const grandTotal  = Math.max(0, subtotal + deliveryFee + platformFee - discount);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const { data } = await api.post('/orders/validate-coupon', { coupon_code: couponInput.trim(), subtotal });
      setAppliedCoupon({ code: data.data.code, discount: data.data.discount });
      toast.success(`Coupon ${data.data.code} applied (-₹${data.data.discount})`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(err.response?.data?.error?.message || 'Invalid coupon');
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="page-container py-16 text-center">
        <p className="text-text-muted">Your cart is empty.</p>
        <Link to="/stores" className="btn-primary mt-4 inline-flex">Browse stores</Link>
      </div>
    );
  }

  const onSubmit = async (formData) => {
    setSubmitting(true);
    try {
      // Build order payload
      const payload = {
        fulfillment_type:         fulfillment,
        delivery_management_type: fulfillment === 'self_pickup' ? 'self_pickup' : deliveryMgmt,
        payment_method:           paymentMethod,
        ...(appliedCoupon?.code ? { coupon_code: appliedCoupon.code } : {}),
        ...(fulfillment === 'home_delivery' && {
          delivery_address: {
            address_line1: formData.address_line1,
            city:          formData.city,
            state:         formData.state,
            pincode:       formData.pincode,
            latitude:      coords?.latitude ?? location.lat ?? null,
            longitude:     coords?.longitude ?? location.lng ?? null,
          },
        }),
        notes: formData.notes || '',
      };

      const { data } = await api.post('/orders', payload);
      const order = data.data;

      if (paymentMethod === 'razorpay') {
        // Create Razorpay order
        const { data: payData } = await api.post('/payments/create-order', { order_id: order.order_id });
        if (payData.data.demo_mode || !window.Razorpay) {
          await api.post('/payments/verify', {
            order_id: order.order_id,
            razorpay_order_id: payData.data.razorpay_order_id,
            demo_mode: true,
          });
          await clearCart();
          toast.success('Order placed & payment confirmed! 🎉');
          navigate(`/orders/${order.order_id}`);
          return;
        }
        const rzp = new window.Razorpay({
          key:         import.meta.env.VITE_RAZORPAY_KEY_ID,
          amount:      payData.data.amount,
          currency:    'INR',
          name:        'QuickBasket',
          description: `Order #${order.order_id}`,
          order_id:    payData.data.razorpay_order_id,
          handler: async (response) => {
            await api.post('/payments/verify', { ...response, order_id: order.order_id });
            await clearCart();
            toast.success('Order placed & payment confirmed! 🎉');
            navigate(`/orders/${order.order_id}`);
          },
          prefill: { name: user.name, email: user.email },
          theme: { color: '#168A50' },
        });
        rzp.open();
      } else {
        // COD
        await clearCart();
        toast.success('Order placed successfully!');
        navigate(`/orders/${order.order_id}`);
      }
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Failed to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container py-8">
      {/* Breadcrumb */}
      <nav className="text-xs text-text-muted flex items-center gap-1 mb-6">
        <Link to="/cart" className="hover:text-primary">Cart</Link>
        <ChevronRight className="w-3 h-3" />
        <span className="text-text font-medium">Checkout</span>
      </nav>
      <h1 className="section-title mb-6">Checkout</h1>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Left: options */}
          <div className="lg:col-span-2 space-y-6">

            {/* 1 – Fulfillment */}
            <div className="card p-5">
              <h2 className="font-semibold text-text mb-4">Delivery Method</h2>
              <div className="grid grid-cols-2 gap-3">
                {FULFILLMENT.map(({ value, label, icon: Icon, description }) => (
                  <label key={value}
                         className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all
                           ${fulfillment === value ? 'border-primary bg-mint' : 'border-border hover:border-primary/50'}`}>
                    <input type="radio" className="sr-only" value={value}
                           checked={fulfillment === value} onChange={() => setFulfillment(value)} />
                    <Icon className={`w-5 h-5 ${fulfillment === value ? 'text-primary' : 'text-text-muted'}`} />
                    <div>
                      <p className={`text-sm font-semibold ${fulfillment === value ? 'text-primary' : 'text-text'}`}>
                        {label}
                      </p>
                      <p className="text-xs text-text-muted">{description}</p>
                    </div>
                  </label>
                ))}
              </div>

              {/* Delivery management (only for home delivery) */}
              {fulfillment === 'home_delivery' && (
                <div className="mt-4 space-y-2">
                  <p className="text-sm font-medium text-text-muted">Delivery by</p>
                  {DELIVERY_MGMT.map(({ value, label, description }) => (
                    <label key={value}
                           className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all
                             ${deliveryMgmt === value ? 'border-primary bg-mint' : 'border-border hover:border-primary/50'}`}>
                      <input type="radio" className="sr-only" value={value}
                             checked={deliveryMgmt === value} onChange={() => setDeliveryMgmt(value)} />
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0
                        ${deliveryMgmt === value ? 'border-primary' : 'border-border'}`}>
                        {deliveryMgmt === value && <div className="w-2 h-2 rounded-full bg-primary" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text">{label}</p>
                        <p className="text-xs text-text-muted">{description}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* 2 – Address (home delivery only) */}
            {fulfillment === 'home_delivery' && (
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="font-semibold text-text flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-primary" />
                    Delivery Address
                  </h2>
                  <button
                    type="button"
                    onClick={handleUseGPS}
                    disabled={detecting}
                    className="btn-outline text-xs py-1.5 px-3 gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5 text-primary" />
                    {detecting ? 'Detecting GPS…' : 'Use Current GPS Location'}
                  </button>
                </div>
                {coords && (
                  <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-1.5 mb-3">
                    GPS pinned: {Number(coords.latitude).toFixed(5)}, {Number(coords.longitude).toFixed(5)}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="label">Address Line 1 *</label>
                    <input {...register('address_line1', { required: 'Address is required' })}
                           placeholder="Flat / House no., Building, Street"
                           className={`input ${errors.address_line1 ? 'input-error' : ''}`} />
                    {errors.address_line1 && <p className="error-message">{errors.address_line1.message}</p>}
                  </div>
                  <div>
                    <label className="label">City *</label>
                    <input {...register('city', { required: 'City is required' })}
                           defaultValue="Hyderabad"
                           className={`input ${errors.city ? 'input-error' : ''}`} />
                    {errors.city && <p className="error-message">{errors.city.message}</p>}
                  </div>
                  <div>
                    <label className="label">PIN Code *</label>
                    <input {...register('pincode', { required: 'PIN code is required', pattern: { value: /^\d{6}$/, message: 'Enter a valid 6-digit PIN' } })}
                           placeholder="500034"
                           className={`input ${errors.pincode ? 'input-error' : ''}`} />
                    {errors.pincode && <p className="error-message">{errors.pincode.message}</p>}
                  </div>
                  <div>
                    <label className="label">State</label>
                    <input {...register('state')} defaultValue="Telangana" className="input" />
                  </div>
                </div>
              </div>
            )}

            {/* 3 – Payment */}
            <div className="card p-5">
              <h2 className="font-semibold text-text mb-4">Payment Method</h2>
              <div className="space-y-3">
                {PAYMENT.map(({ value, label, icon: Icon, description }) => (
                  <label key={value}
                         className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all
                           ${paymentMethod === value ? 'border-primary bg-mint' : 'border-border hover:border-primary/50'}`}>
                    <input type="radio" className="sr-only" value={value}
                           checked={paymentMethod === value} onChange={() => setPaymentMethod(value)} />
                    <Icon className={`w-5 h-5 ${paymentMethod === value ? 'text-primary' : 'text-text-muted'}`} />
                    <div className="flex-1">
                      <p className={`text-sm font-semibold ${paymentMethod === value ? 'text-primary' : 'text-text'}`}>
                        {label}
                      </p>
                      <p className="text-xs text-text-muted">{description}</p>
                    </div>
                    {paymentMethod === value && (
                      <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <div className="w-2 h-2 rounded-full bg-white" />
                      </div>
                    )}
                  </label>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div className="card p-5">
              <label className="label">Order Notes (optional)</label>
              <textarea {...register('notes')} rows={2}
                        placeholder="Any special instructions for the store…"
                        className="input resize-none" />
            </div>
          </div>

          {/* Right: summary */}
          <div className="lg:col-span-1">
            <div className="card p-5 sticky top-24 space-y-4">
              <h2 className="font-semibold text-text">Order Summary</h2>

              {/* Store */}
              {cartStore && (
                <div className="text-xs text-text-muted border-b border-border pb-3">
                  Ordering from <span className="font-semibold text-text">{cartStore.store_name}</span>
                </div>
              )}

              {/* Items */}
              <div className="space-y-2 text-sm max-h-48 overflow-y-auto">
                {cartItems.map((item) => (
                  <div key={item.cart_item_id} className="flex justify-between text-text-muted">
                    <span className="truncate flex-1 mr-2">{item.name} × {item.quantity}</span>
                    <span>₹{(item.unit_price_snapshot * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div className="space-y-2 border-t border-border pt-3">
                <label className="text-xs font-medium text-text-muted flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-primary" /> Promo / Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="e.g. WELCOME50"
                    className="input py-1.5 text-xs flex-1"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => { setAppliedCoupon(null); setCouponInput(''); }}
                      className="btn-outline text-xs py-1.5 px-3 text-red-500 border-red-200"
                    >
                      Remove
                    </button>
                  ) : (
                    <button type="button" onClick={handleApplyCoupon} className="btn-outline text-xs py-1.5 px-3">
                      Apply
                    </button>
                  )}
                </div>
              </div>

              {/* Totals */}
              <div className="space-y-2 text-sm border-t border-border pt-3">
                <div className="flex justify-between text-text-muted">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-green-600 font-medium">
                    <span>Coupon ({appliedCoupon.code})</span>
                    <span>-₹{discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-text-muted">
                  <span>Delivery</span>
                  <span>{deliveryFee === 0 ? <span className="text-green-600">Free</span> : `₹${deliveryFee}`}</span>
                </div>
                <div className="flex justify-between text-text-muted">
                  <span>Platform fee</span>
                  <span>₹{platformFee}</span>
                </div>
                <div className="flex justify-between font-bold text-text text-base border-t border-border pt-2">
                  <span>Total</span>
                  <span>₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              <button type="submit" disabled={submitting}
                      className="btn-primary w-full justify-center gap-2 py-3">
                {submitting ? <LoadingSpinner size="sm" /> : <Lock className="w-4 h-4" />}
                {paymentMethod === 'razorpay' ? 'Pay Now' : 'Place Order'}
              </button>

              <p className="text-xs text-text-muted text-center flex items-center justify-center gap-1">
                <Lock className="w-3 h-3" /> Secure checkout
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
