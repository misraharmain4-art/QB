import { Link } from 'react-router-dom';
import { ShoppingCart, Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
      <div className="w-20 h-20 bg-mint rounded-3xl flex items-center justify-center mb-6">
        <ShoppingCart className="w-10 h-10 text-primary/40" />
      </div>
      <h1 className="font-display text-6xl font-bold text-primary mb-2">404</h1>
      <h2 className="font-display text-2xl font-bold text-text mb-3">Page not found</h2>
      <p className="text-text-muted max-w-xs mb-8">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link to="/" className="btn-primary gap-2">
        <Home className="w-4 h-4" /> Back to Home
      </Link>
    </div>
  );
}
