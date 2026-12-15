import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Clock, Bike, Package2, Upload, Save, Navigation } from 'lucide-react';
import api from '../../services/api';
import { useLocation } from '../../context/LocationContext';
import PageHeader from '../../components/common/PageHeader';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function SKStorePage() {
  const qc = useQueryClient();
  const { location, detecting, detectGPS } = useLocation();
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['sk-store'],
    queryFn: () => api.get('/shopkeeper/store').then(r => r.data.data),
  });

  const store = data?.store || data;

  const { register, handleSubmit, setValue, watch, formState: { errors, isDirty } } = useForm({
    values: store ? {
      store_name:         store.store_name,
      description:        store.description,
      address_line:       store.address_line,
      pincode:            store.pincode,
      phone:              store.phone,
      latitude:           store.latitude,
      longitude:          store.longitude,
      store_logo_url:     store.store_logo_url || '',
      opens_at:           store.opens_at?.slice(0, 5),
      closes_at:          store.closes_at?.slice(0, 5),
      delivery_radius_km: store.delivery_radius_km,
      delivery_enabled:   Boolean(store.delivery_enabled),
      pickup_enabled:     Boolean(store.pickup_enabled),
    } : undefined,
    defaultValues: {
      latitude:           location.lat,
      longitude:          location.lng,
      delivery_radius_km: 5,
      delivery_enabled:   true,
      pickup_enabled:     true,
      opens_at:           '08:00',
      closes_at:          '22:00',
    },
  });

  useEffect(() => {
    if (!store && !isDirty && location.source === 'gps') {
      setValue('latitude', Number(location.lat.toFixed(7)));
      setValue('longitude', Number(location.lng.toFixed(7)));
    }
  }, [store, isDirty, location.lat, location.lng, location.source, setValue]);

  const latVal = watch('latitude');
  const lngVal = watch('longitude');
  const logoVal = watch('store_logo_url');

  const handleDetectStoreGPS = async () => {
    const res = await detectGPS({ silent: false });
    if (!res) return;
    setValue('latitude', Number(res.lat.toFixed(7)), { shouldDirty: true });
    setValue('longitude', Number(res.lng.toFixed(7)), { shouldDirty: true });
    if (!watch('address_line') && res.address_line1) {
      setValue('address_line', res.address_line1, { shouldDirty: true });
    }
    if (!watch('pincode') && res.pincode && /^\d{6}$/.test(res.pincode)) {
      setValue('pincode', res.pincode, { shouldDirty: true });
    }
  };

  const onSubmit = async (formData) => {
    setSaving(true);
    try {
      if (store?.store_id) {
        await api.put(`/stores/${store.store_id}`, formData);
      } else {
        await api.post('/stores', { ...formData, city_id: 1 });
      }
      qc.invalidateQueries(['sk-store']);
      toast.success('Store updated successfully!');
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Failed to save store');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="My Store"
        subtitle={store ? 'Manage your store details' : 'Register your grocery store'}
      />

      {/* Approval badge */}
      {store && (
        <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium
          ${store.approval_status === 'approved'  ? 'bg-green-50 text-green-700 border border-green-200' :
            store.approval_status === 'pending'   ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' :
                                                    'bg-red-50 text-red-600 border border-red-200'}`}>
          <span className={`w-2 h-2 rounded-full ${
            store.approval_status === 'approved' ? 'bg-green-500' :
            store.approval_status === 'pending'  ? 'bg-yellow-400' : 'bg-red-400'}`} />
          Store is <strong>{store.approval_status}</strong>
          {store.approval_status === 'pending' && ' – admin review in progress'}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-5">

        {/* Basic info */}
        <div>
          <label className="label">Store Name *</label>
          <input {...register('store_name', { required: 'Store name is required' })}
                 className={`input ${errors.store_name ? 'input-error' : ''}`}
                 placeholder="e.g. Ravi Fresh Groceries" />
          {errors.store_name && <p className="error-message">{errors.store_name.message}</p>}
        </div>

        <div>
          <label className="label">Store Banner / Logo URL</label>
          <div className="flex flex-wrap items-center gap-3">
            {logoVal && (
              <img src={logoVal} alt="Store preview" className="w-12 h-10 rounded-lg object-cover border border-border shrink-0" />
            )}
            <input {...register('store_logo_url')} className="input flex-1 min-w-[200px]"
                   placeholder="/images/stores/fresh-mart.jpg or https://..." />
            <label className="btn-outline text-xs py-2 px-3 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5 mr-1.5 inline" /> Upload
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fd = new FormData();
                  fd.append('image', file);
                  fd.append('folder', 'quickbasket/stores');
                  try {
                    const { data: up } = await api.post('/upload/image', fd, {
                      headers: { 'Content-Type': 'multipart/form-data' },
                    });
                    setValue('store_logo_url', up.data.url, { shouldDirty: true });
                    toast.success('Image uploaded!');
                  } catch (err) {
                    toast.error(err.response?.data?.error?.message || 'Upload failed');
                  }
                }}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="label">Description</label>
          <textarea {...register('description')} rows={3} className="input resize-none"
                    placeholder="Tell customers what makes your store special…" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Phone</label>
            <input {...register('phone')} className="input" placeholder="040-23456789" />
          </div>
          <div>
            <label className="label">PIN Code *</label>
            <input {...register('pincode', { required: 'Required', pattern: { value: /^\d{6}$/, message: '6 digits' } })}
                   className={`input ${errors.pincode ? 'input-error' : ''}`} placeholder="500034" />
            {errors.pincode && <p className="error-message">{errors.pincode.message}</p>}
          </div>
        </div>

        <div>
          <label className="label">Address *</label>
          <input {...register('address_line', { required: 'Address is required' })}
                 className={`input ${errors.address_line ? 'input-error' : ''}`}
                 placeholder="Plot no., Street, Area" />
          {errors.address_line && <p className="error-message">{errors.address_line.message}</p>}
        </div>

        {/* Store GPS Coordinates */}
        <div className="p-4 rounded-xl bg-mint/40 border border-primary/20 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-text flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" /> Store GPS Coordinates
              </p>
              <p className="text-xs text-text-muted">Used to show accurate distance to nearby customers</p>
            </div>
            <button
              type="button"
              onClick={handleDetectStoreGPS}
              disabled={detecting}
              className="btn-outline text-xs py-1.5 px-3 gap-1.5 bg-white"
            >
              <Navigation className="w-3.5 h-3.5 text-primary" />
              {detecting ? 'Detecting GPS…' : 'Use Current GPS Location'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Latitude</label>
              <input type="number" step="any" {...register('latitude')} className="input bg-white text-sm" />
            </div>
            <div>
              <label className="label">Longitude</label>
              <input type="number" step="any" {...register('longitude')} className="input bg-white text-sm" />
            </div>
          </div>
          {latVal && lngVal && (
            <a
              href={`https://maps.google.com/?q=${latVal},${lngVal}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Verify store pin on Google Maps
            </a>
          )}
        </div>

        {/* Hours */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Opens At</label>
            <input type="time" {...register('opens_at')} className="input" />
          </div>
          <div>
            <label className="label flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Closes At</label>
            <input type="time" {...register('closes_at')} className="input" />
          </div>
        </div>

        {/* Fulfillment options */}
        <div className="space-y-3">
          <label className="label">Fulfillment Options</label>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-background cursor-pointer select-none">
              <input type="checkbox" {...register('delivery_enabled')}
                     className="w-4 h-4 accent-primary rounded" />
              <Bike className="w-4 h-4 text-primary" />
              <div>
                <p className="text-sm font-medium text-text">Home Delivery</p>
                <p className="text-xs text-text-muted">Offer delivery to customers in your area</p>
              </div>
            </label>
            <label className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-background cursor-pointer select-none">
              <input type="checkbox" {...register('pickup_enabled')}
                     className="w-4 h-4 accent-primary rounded" />
              <Package2 className="w-4 h-4 text-primary" />
              <div>
                <p className="text-sm font-medium text-text">Self-Pickup</p>
                <p className="text-xs text-text-muted">Allow customers to collect orders from your store</p>
              </div>
            </label>
          </div>
        </div>

        <div>
          <label className="label">Delivery Radius (km)</label>
          <input type="number" step="0.5" min="0.5" max="20"
                 {...register('delivery_radius_km')} className="input" placeholder="5" />
        </div>

        <button type="submit" disabled={saving}
                className="btn-primary w-full justify-center gap-2 py-3">
          {saving ? <LoadingSpinner size="sm" /> : <Save className="w-4 h-4" />}
          {store ? 'Save Changes' : 'Register Store'}
        </button>
      </form>
    </div>
  );
}
