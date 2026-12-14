import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { User, Mail, Phone, Camera, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [saving, setSaving] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ['user-profile'],
    queryFn: () => api.get('/users/profile').then((r) => r.data.data),
  });

  const { register, handleSubmit, formState: { errors, isDirty } } = useForm({
    values: { name: profile?.name || user?.name || '', phone: profile?.phone || '' },
  });

  const onSubmit = async (formData) => {
    setSaving(true);
    try {
      const { data } = await api.put('/users/profile', formData);
      updateUser(data.data);
      toast.success('Profile updated!');
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container py-8 max-w-lg">
      <h1 className="section-title mb-6">My Profile</h1>

      <div className="card p-6 space-y-6">
        {/* Avatar */}
        <div className="flex items-center gap-4">
          <div className="relative">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={user.name}
                   className="w-16 h-16 rounded-2xl object-cover" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-mint flex items-center justify-center">
                <span className="text-primary font-bold text-2xl">
                  {user?.name?.[0]?.toUpperCase()}
                </span>
              </div>
            )}
          </div>
          <div>
            <p className="font-semibold text-text">{user?.name}</p>
            <p className="text-sm text-text-muted capitalize">{user?.role?.replace('_', ' ')}</p>
            <span className="badge badge-green mt-1 text-[11px]">
              {user?.auth_provider === 'google' ? '🔵 Google' : '✉️ Email'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
              <input {...register('name', { required: 'Name is required' })}
                     className={`input pl-9 ${errors.name ? 'input-error' : ''}`} />
            </div>
            {errors.name && <p className="error-message">{errors.name.message}</p>}
          </div>

          <div>
            <label className="label">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
              <input value={user?.email} disabled
                     className="input pl-9 opacity-60 cursor-not-allowed bg-background" />
            </div>
            <p className="text-xs text-text-muted mt-1">Email cannot be changed</p>
          </div>

          <div>
            <label className="label">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
              <input {...register('phone', { pattern: { value: /^\d{10}$/, message: 'Enter a valid 10-digit number' } })}
                     placeholder="9100000000"
                     className={`input pl-9 ${errors.phone ? 'input-error' : ''}`} />
            </div>
            {errors.phone && <p className="error-message">{errors.phone.message}</p>}
          </div>

          <button type="submit" disabled={!isDirty || saving}
                  className="btn-primary w-full justify-center gap-2">
            {saving ? <LoadingSpinner size="sm" /> : <Save className="w-4 h-4" />}
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}
