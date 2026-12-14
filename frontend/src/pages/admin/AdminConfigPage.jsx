import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Settings, Save, Info } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

const CONFIG_FIELDS = [
  { key: 'platform_commission_rate',   label: 'Platform Commission (%)',          desc: 'Percentage of product subtotal taken as commission', type: 'number', step: '0.01' },
  { key: 'platform_fee_flat',          label: 'Platform Fee (₹)',                 desc: 'Flat fee charged per order',                         type: 'number', step: '0.01' },
  { key: 'delivery_fee_base',          label: 'Base Delivery Fee (₹)',            desc: 'Minimum delivery charge per order',                   type: 'number', step: '0.01' },
  { key: 'delivery_fee_per_km',        label: 'Per-KM Delivery Charge (₹)',       desc: 'Extra charge per kilometre of distance',              type: 'number', step: '0.01' },
  { key: 'delivery_partner_earn_base', label: 'DP Base Earning (₹)',              desc: 'Minimum earning for delivery partner per delivery',   type: 'number', step: '0.01' },
  { key: 'low_stock_threshold',        label: 'Low Stock Threshold (units)',      desc: 'Quantity at or below which low-stock alert fires',    type: 'number', step: '1'    },
  { key: 'assignment_timeout_minutes', label: 'Assignment Timeout (minutes)',     desc: 'Time for DP to accept before reassignment',          type: 'number', step: '1'    },
];

export default function AdminConfigPage() {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-config'],
    queryFn: () => api.get('/admin/config').then(r => r.data.data),
  });

  const { register, handleSubmit } = useForm({
    values: data?.config || {},
  });

  const onSubmit = async (formData) => {
    setSaving(true);
    try {
      await api.put('/admin/config', formData);
      qc.invalidateQueries(['admin-config']);
      toast.success('Configuration saved!');
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Platform Settings"
        subtitle="Configure commissions, fees and system thresholds"
      />

      <div className="card p-4 bg-blue-50 border-blue-200 text-sm text-blue-700 flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        Changes take effect for new orders placed after saving. Existing orders are unaffected.
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-5">
        {CONFIG_FIELDS.map(field => (
          <div key={field.key}>
            <label className="label">{field.label}</label>
            <input
              type={field.type}
              step={field.step}
              min="0"
              {...register(field.key)}
              className="input"
            />
            <p className="text-xs text-text-muted mt-1">{field.desc}</p>
          </div>
        ))}

        <button type="submit" disabled={saving}
                className="btn-primary w-full justify-center gap-2 py-3">
          {saving ? <LoadingSpinner size="sm" /> : <Save className="w-4 h-4" />}
          Save Configuration
        </button>
      </form>

      {/* City management */}
      <div className="card p-5">
        <h2 className="font-semibold text-text mb-4">Active Cities</h2>
        <CityManager />
      </div>
    </div>
  );
}

function CityManager() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['cities'],
    queryFn: () => api.get('/cities').then(r => r.data.data),
  });

  const toggle = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/cities/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries(['cities']); toast.success('City updated'); },
  });

  const cities = data || [];

  return (
    <div className="space-y-2">
      {cities.map(city => (
        <div key={city.city_id}
             className="flex items-center justify-between p-3 rounded-xl bg-background">
          <div>
            <p className="text-sm font-semibold text-text">{city.city_name}</p>
            <p className="text-xs text-text-muted">{city.state}</p>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <span className={`text-xs font-medium ${city.status === 'active' ? 'text-green-600' : 'text-text-muted'}`}>
              {city.status === 'active' ? 'Active' : 'Inactive'}
            </span>
            <div
              onClick={() => toggle.mutate({ id: city.city_id, status: city.status === 'active' ? 'inactive' : 'active' })}
              className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors
                ${city.status === 'active' ? 'bg-primary' : 'bg-gray-200'}`}
            >
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform
                ${city.status === 'active' ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </div>
          </label>
        </div>
      ))}
    </div>
  );
}
