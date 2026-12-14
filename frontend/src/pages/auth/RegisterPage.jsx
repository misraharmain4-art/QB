import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Mail, Lock, Eye, EyeOff, User, ShoppingCart, Store, Bike } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5001/api/v1';

const ROLES = [
  { value: 'customer',         label: 'Customer',          icon: User,  desc: 'Shop and order groceries' },
  { value: 'shopkeeper',       label: 'Shopkeeper',        icon: Store, desc: 'List and sell from your store' },
  { value: 'delivery_partner', label: 'Delivery Partner',  icon: Bike,  desc: 'Earn by delivering orders' },
];

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPw, setShowPw]       = useState(false);
  const [loading, setLoading]     = useState(false);
  const [role, setRole]           = useState(searchParams.get('role') || 'customer');

  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const password = watch('password');

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await api.post('/auth/register', { ...data, role });
      const user = await login(data.email, data.password);
      toast.success('Account created! Welcome to QuickBasket 🎉');
      navigate(role === 'shopkeeper' ? '/shopkeeper' : role === 'delivery_partner' ? '/delivery' : '/');
    } catch (e) {
      toast.error(e.response?.data?.error?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    window.location.href = `${API_BASE}/auth/google?role=${role}`;
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">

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
            <h1 className="font-display text-2xl font-bold text-text">Create account</h1>
            <p className="text-text-muted text-sm mt-1">Join your neighbourhood marketplace.</p>
          </div>

          {/* Role selector */}
          <div>
            <p className="label">I want to join as</p>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map(({ value, label, icon: Icon }) => (
                <button key={value} type="button"
                        onClick={() => setRole(value)}
                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 text-xs font-semibold
                                    transition-all ${role === value
                          ? 'border-primary bg-mint text-primary'
                          : 'border-border text-text-muted hover:border-primary/40'}`}>
                  <Icon className="w-5 h-5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Google */}
          <button onClick={handleGoogle}
                  className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl
                             border-2 border-border hover:border-primary/50 hover:bg-mint
                             text-sm font-semibold text-text transition-all">
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                 alt="Google" className="w-4 h-4" />
            Sign up with Google
          </button>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-text-muted">or with email</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
                <input {...register('name', { required: 'Name is required', minLength: { value: 2, message: 'At least 2 characters' } })}
                       placeholder="Your full name"
                       className={`input pl-9 ${errors.name ? 'input-error' : ''}`} />
              </div>
              {errors.name && <p className="error-message">{errors.name.message}</p>}
            </div>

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

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
                <input type={showPw ? 'text' : 'password'}
                       {...register('password', { required: 'Password is required',
                         minLength: { value: 8, message: 'At least 8 characters' },
                         pattern: { value: /^(?=.*[A-Z])(?=.*\d)/, message: 'Include a capital letter and a number' } })}
                       placeholder="Min 8 chars, 1 uppercase, 1 number"
                       className={`input pl-9 pr-10 ${errors.password ? 'input-error' : ''}`} />
                <button type="button" onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="error-message">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={loading}
                    className="btn-primary w-full justify-center py-3">
              {loading ? <LoadingSpinner size="sm" /> : 'Create Account'}
            </button>
          </form>

          <p className="text-sm text-center text-text-muted">
            Already have an account?{' '}
            <Link to="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
          </p>

          <p className="text-xs text-center text-text-light">
            By creating an account you agree to our{' '}
            <Link to="/terms" className="underline">Terms</Link> and{' '}
            <Link to="/privacy" className="underline">Privacy Policy</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
