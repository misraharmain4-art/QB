import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Lock, Eye, EyeOff, ShoppingCart } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token    = searchParams.get('token');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const password = watch('password');

  const onSubmit = async ({ password: newPassword }) => {
    if (!token) { toast.error('Invalid or expired reset link.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password: newPassword });
      toast.success('Password reset successfully!');
      navigate('/login');
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Reset failed. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="flex items-center gap-2 justify-center mb-8">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
            <ShoppingCart className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-2xl font-bold text-primary">
            Quick<span className="text-accent-yellow">Basket</span>
          </span>
        </Link>

        <div className="card p-7 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-text">Set new password</h1>
            <p className="text-text-muted text-sm mt-1">Choose a strong password for your account.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
                <input type={showPw ? 'text' : 'password'}
                       {...register('password', { required: 'Password is required',
                         minLength: { value: 8, message: 'At least 8 characters' },
                         pattern: { value: /^(?=.*[A-Z])(?=.*\d)/, message: 'Include a capital letter and number' } })}
                       placeholder="New password"
                       className={`input pl-9 pr-10 ${errors.password ? 'input-error' : ''}`} />
                <button type="button" onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="error-message">{errors.password.message}</p>}
            </div>

            <div>
              <label className="label">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
                <input type="password"
                       {...register('confirm', { required: 'Please confirm your password',
                         validate: (v) => v === password || 'Passwords do not match' })}
                       placeholder="Confirm new password"
                       className={`input pl-9 ${errors.confirm ? 'input-error' : ''}`} />
              </div>
              {errors.confirm && <p className="error-message">{errors.confirm.message}</p>}
            </div>

            <button type="submit" disabled={loading}
                    className="btn-primary w-full justify-center py-3">
              {loading ? <LoadingSpinner size="sm" /> : 'Reset Password'}
            </button>
          </form>
          <Link to="/login" className="block text-center text-sm text-primary hover:underline">
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
