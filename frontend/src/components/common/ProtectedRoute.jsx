/**
 * QuickBasket – ProtectedRoute
 * Guards routes by authentication status and optional role.
 */

import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingSpinner fullscreen />;

  if (!user) return <Navigate to="/login" replace />;

  if (role && user.role !== role) {
    // Redirect to the correct dashboard for the user's actual role
    const redirectMap = {
      admin:            '/admin',
      shopkeeper:       '/shopkeeper',
      delivery_partner: '/delivery',
      customer:         '/',
    };
    return <Navigate to={redirectMap[user.role] || '/'} replace />;
  }

  return <Outlet />;
}
