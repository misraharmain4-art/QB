import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Mail, ShoppingCart, ArrowLeft, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function ForgotPasswordPage() {
  const [sent, setSent]     = useState(false);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async ({ email }) => {
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Failed to send. Please try again.');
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
          {sent ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7 text-green-600" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-text">Check your email</h2>
                <p className="text-sm text-text-muted mt-2">
                  We've sent a password reset link. It expires in 15 minutes.
                </p>
              </div>
              <Link to="/login" className="btn-primary w-full justify-center block text-center py-3">
                Back to sign in
              </Link>
            </div>
          ) : (
            <>
              <div>
                <h1 className="font-display text-2xl font-bold text-text">Forgot password?</h1>
                <p className="text-text-muted text-sm mt-1">
                  Enter your email and we'll send a reset link.
                </p>
              </div>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="label">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
                    <input type="email"
                           {...register('email', { required: 'Email is required',
                             pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })}
                           placeholder="you@example.com"
                           className={`input pl-9 ${errors.email ? 'input-error' : ''}`} />
                  </div>
                  {errors.email && <p className="error-message">{errors.email.message}</p>}
                </div>
                <button type="submit" disabled={loading}
                        className="btn-primary w-full justify-center py-3">
                  {loading ? <LoadingSpinner size="sm" /> : 'Send Reset Link'}
                </button>
              </form>
              <Link to="/login"
                    className="flex items-center gap-1 text-sm text-text-muted hover:text-primary justify-center transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
