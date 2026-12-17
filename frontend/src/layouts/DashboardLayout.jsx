import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Store, Package, ShoppingBag, DollarSign,
  Users, Settings, LogOut, Truck, ClipboardList, ShoppingCart,
  TrendingUp, Menu, Tag, CalendarClock, Layers, ShieldAlert,
  Sparkles, RotateCcw
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const navItems = {
  shopkeeper: [
    { to: '/shopkeeper',           label: 'Dashboard',   Icon: LayoutDashboard },
    { to: '/shopkeeper/assistant', label: 'Smart Assistant', Icon: Sparkles },
    { to: '/shopkeeper/store',     label: 'My Store',    Icon: Store },
    { to: '/shopkeeper/inventory', label: 'Inventory',   Icon: Package },
    { to: '/shopkeeper/expiry',    label: 'Expiry',      Icon: CalendarClock },
    { to: '/shopkeeper/orders',    label: 'Orders',      Icon: ShoppingBag },
    { to: '/shopkeeper/returns',   label: 'Returns',     Icon: RotateCcw },
    { to: '/shopkeeper/earnings',  label: 'Earnings',    Icon: DollarSign },
  ],
  delivery_partner: [
    { to: '/delivery',             label: 'Dashboard',    Icon: LayoutDashboard },
    { to: '/delivery/assignments', label: 'Deliveries',   Icon: Truck },
    { to: '/delivery/returns',     label: 'Return Pickups', Icon: RotateCcw },
    { to: '/delivery/earnings',    label: 'Earnings',     Icon: TrendingUp },
  ],
  admin: [
    { to: '/admin',            label: 'Dashboard',  Icon: LayoutDashboard },
    { to: '/admin/users',      label: 'Users',      Icon: Users },
    { to: '/admin/stores',     label: 'Stores',     Icon: Store },
    { to: '/admin/products',   label: 'Products',   Icon: Package },
    { to: '/admin/categories', label: 'Categories', Icon: Layers },
    { to: '/admin/orders',     label: 'Orders',     Icon: ClipboardList },
    { to: '/admin/returns',    label: 'Returns',    Icon: RotateCcw },
    { to: '/admin/deliveries', label: 'Deliveries', Icon: Truck },
    { to: '/admin/delivery-partners', label: 'Delivery Partners', Icon: Users },
    { to: '/admin/expiry',     label: 'Expiry',     Icon: CalendarClock },
    { to: '/admin/coupons',    label: 'Coupons',    Icon: Tag },
    { to: '/admin/finance',    label: 'Finance',    Icon: DollarSign },
    { to: '/admin/operations', label: 'Operations', Icon: ShieldAlert },
    { to: '/admin/config',     label: 'Settings',   Icon: Settings },
  ],
};

export default function DashboardLayout({ role }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const links = navItems[role] || navItems[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-border">
        <NavLink to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <ShoppingCart className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-lg text-primary">
            Quick<span className="text-accent-yellow">Basket</span>
          </span>
        </NavLink>
        <p className="text-xs text-text-muted mt-1 capitalize font-medium">
          {role?.replace('_', ' ')} Portal
        </p>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {links.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/admin' || to === '/shopkeeper' || to === '/delivery'}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
               ${isActive
                 ? 'bg-primary text-white shadow-sm'
                 : 'text-text-muted hover:bg-mint hover:text-primary'}`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User + logout */}
      <div className="px-3 py-4 border-t border-border space-y-1">
        <div className="flex items-center gap-3 px-3 py-2.5">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt={user.name} className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-mint flex items-center justify-center text-primary font-bold text-sm">
              {user?.name?.[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text truncate">{user?.name}</p>
            <p className="text-xs text-text-muted truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm
                     text-text-muted hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">

      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-60 bg-surface border-r border-border flex-col shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-surface flex flex-col animate-slide-up">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Mobile topbar */}
        <div className="md:hidden flex items-center justify-between px-4 h-14 bg-surface border-b border-border">
          <button onClick={() => setSidebarOpen(true)} className="btn-ghost p-2">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-primary">QuickBasket</span>
          <div className="w-9" />
        </div>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
