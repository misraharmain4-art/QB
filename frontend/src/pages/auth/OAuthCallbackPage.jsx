import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

/**
 * Google OAuth sends the user here after the backend issues tokens.
 * The backend redirects to: /auth/callback?token=ACCESS_TOKEN&role=ROLE&name=NAME
 */
export default function OAuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate       = useNavigate();
  const { setAuthFromToken } = useAuth();

  useEffect(() => {
    const token = searchParams.get('token');
    const role  = searchParams.get('role');
    const name  = searchParams.get('name');
    const error = searchParams.get('error');

    if (error) {
      toast.error(error);
      navigate('/login', { replace: true });
      return;
    }

    if (token && role) {
      (async () => {
        await setAuthFromToken(token, { role, name });
        toast.success(`Welcome, ${name?.split(' ')[0] || 'back'}!`);
        const dest = {
          admin:            '/admin',
          shopkeeper:       '/shopkeeper',
          delivery_partner: '/delivery',
          customer:         '/',
        }[role] || '/';
        navigate(dest, { replace: true });
      })();
    } else {
      toast.error('Authentication failed. Please try again.');
      navigate('/login', { replace: true });
    }
  }, [searchParams, navigate, setAuthFromToken]);

  return <LoadingSpinner fullscreen />;
}
