import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart, Search, MapPin, ChevronDown, User, LogOut,
  Package, Store, Truck, Bell, Menu, X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLocation } from '../../context/LocationContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { location, detecting, openPicker } = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery]   = useState('');
  const [menuOpen, setMenuOpen]         = useState(false);
  const [userDropdown, setUserDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) navigate(`/stores?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const dashboardLink = {
    admin:            '/admin',
    shopkeeper:       '/shopkeeper',
    delivery_partner: '/delivery',
    customer:         '/orders',
  }[user?.role] ?? '/';

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-border shadow-sm">
      <div className="page-container">
        <div className="flex items-center gap-4 h-16">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-xl text-primary hidden sm:block">
              Quick<span className="text-accent-yellow">Basket</span>
            </span>
          </Link>

          {/* Location pill */}
          <button
            onClick={openPicker}
            className="hidden md:flex items-center gap-1.5 text-sm text-text-muted
                       hover:text-primary transition-colors px-3 py-1.5 rounded-lg
                       border border-border hover:border-primary bg-background shrink-0"
            title="Change or detect GPS location"
          >
            <MapPin className={`w-3.5 h-3.5 ${location.source === 'gps' ? 'text-green-600' : 'text-primary'}`} />
            <span className="max-w-[140px] truncate font-medium">
              {detecting ? 'Locating…' : (location.label || location.city || 'Select Location')}
            </span>
            <ChevronDown className="w-3 h-3" />
          </button>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="flex-1 max-w-lg hidden sm:block">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, stores…"
                className="input pl-10 py-2 text-sm bg-background border-border"
              />
            </div>
          </form>

          {/* Right actions */}
          <div className="flex items-center gap-1 ml-auto">

            {/* Cart (customers only or non-logged-in) */}
            {(!user || user.role === 'customer') && (
              <Link
                to="/cart"
                className="relative btn-ghost p-2"
                aria-label="Cart"
              >
                <ShoppingCart className="w-5 h-5" />
                {itemCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary text-white
                                   text-[10px] font-bold rounded-full flex items-center justify-center">
                    {itemCount > 9 ? '9+' : itemCount}
                  </span>
                )}
              </Link>
            )}

            {/* Authenticated user menu */}
            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setUserDropdown((v) => !v)}
                  className="flex items-center gap-2 btn-ghost px-2 py-1.5"
                >
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.name}
                         className="w-7 h-7 rounded-full object-cover" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-mint flex items-center justify-center">
                      <span className="text-primary font-semibold text-xs">
                        {user.name?.[0]?.toUpperCase()}
                      </span>
                    </div>
                  )}
                  <span className="hidden md:block text-sm font-medium max-w-[90px] truncate">
                    {user.name?.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 hidden md:block" />
                </button>

                {userDropdown && (
                  <div className="absolute right-0 top-full mt-2 w-52 card py-1 z-50 animate-fade-in">
                    <div className="px-4 py-2.5 border-b border-border">
                      <p className="text-sm font-semibold text-text truncate">{user.name}</p>
                      <p className="text-xs text-text-muted truncate">{user.email}</p>
                    </div>
                    <Link to={dashboardLink}
                          onClick={() => setUserDropdown(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm
                                     hover:bg-mint text-text-muted hover:text-primary transition-colors">
                      {user.role === 'shopkeeper'       && <Store className="w-4 h-4" />}
                      {user.role === 'delivery_partner' && <Truck className="w-4 h-4" />}
                      {user.role === 'admin'            && <Package className="w-4 h-4" />}
                      {user.role === 'customer'         && <Package className="w-4 h-4" />}
                      Dashboard
                    </Link>
                    {user.role === 'customer' && (
                      <>
                        <Link to="/orders"
                              onClick={() => setUserDropdown(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm
                                         hover:bg-mint text-text-muted hover:text-primary transition-colors">
                          <Package className="w-4 h-4" />
                          My Orders
                        </Link>
                        <Link to="/deals"
                              onClick={() => setUserDropdown(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm
                                         hover:bg-mint text-text-muted hover:text-primary transition-colors">
                          <Store className="w-4 h-4" />
                          Zero-Waste Deals
                        </Link>
                        <Link to="/planner"
                              onClick={() => setUserDropdown(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm
                                         hover:bg-mint text-text-muted hover:text-primary transition-colors">
                          <Package className="w-4 h-4" />
                          Family Planner
                        </Link>
                        <Link to="/rewards"
                              onClick={() => setUserDropdown(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm
                                         hover:bg-mint text-text-muted hover:text-primary transition-colors">
                          <Package className="w-4 h-4" />
                          Rewards
                        </Link>
                        <Link to="/returns"
                              onClick={() => setUserDropdown(false)}
                              className="flex items-center gap-3 px-4 py-2.5 text-sm
                                         hover:bg-mint text-text-muted hover:text-primary transition-colors">
                          <Package className="w-4 h-4" />
                          Returns & Quality
                        </Link>
                      </>
                    )}
                    <Link to="/profile"
                          onClick={() => setUserDropdown(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm
                                     hover:bg-mint text-text-muted hover:text-primary transition-colors">
                      <User className="w-4 h-4" />
                      Profile
                    </Link>
                    <div className="border-t border-border mt-1">
                      <button onClick={handleLogout}
                              className="flex items-center gap-3 w-full px-4 py-2.5 text-sm
                                         hover:bg-red-50 text-text-muted hover:text-red-600 transition-colors">
                        <LogOut className="w-4 h-4" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login"
                      className="btn-ghost text-sm px-3 py-2 hidden sm:flex">
                  Sign in
                </Link>
                <Link to="/register"
                      className="btn-primary text-sm px-4 py-2">
                  Get started
                </Link>
              </div>
            )}

            {/* Mobile hamburger */}
            <button
              className="btn-ghost p-2 sm:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile search + nav */}
        {menuOpen && (
          <div className="sm:hidden pb-4 border-t border-border mt-1 pt-3 space-y-3 animate-slide-up">
            <form onSubmit={handleSearch}>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, stores…"
                  className="input pl-10 py-2.5 text-sm"
                />
              </div>
            </form>
            {!user && (
              <div className="flex gap-2">
                <Link to="/login" className="btn-outline flex-1 text-center text-sm py-2"
                      onClick={() => setMenuOpen(false)}>Sign in</Link>
                <Link to="/register" className="btn-primary flex-1 text-center text-sm py-2"
                      onClick={() => setMenuOpen(false)}>Register</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
