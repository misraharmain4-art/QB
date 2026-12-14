import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ShoppingBag, TrendingUp, Package, AlertTriangle,
  CheckCircle2, XCircle, Clock, ArrowRight, Store
} from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const ORDER_BADGE = {
  placed:           'badge-blue',
  confirmed:        'badge-blue',
  preparing:        'badge-yellow',
  ready:            'badge-yellow',
  delivered:        'badge-green',
  cancelled:        'badge-red',
};

export default function SKDashboard() {
  const { data: store } = useQuery({
    queryKey: ['sk-store'],
    queryFn: () => api.get('/shopkeeper/store').then(r => r.data.data),
  });

  const { data: summary, isLoading } = useQuery({
    queryKey: ['sk-dashboard-summary'],
    queryFn: () => api.get('/shopkeeper/dashboard/summary').then(r => r.data.data),
  });

  const { data: recentOrders } = useQuery({
    queryKey: ['sk-orders-recent'],
    queryFn: () => api.get('/shopkeeper/orders?limit=5').then(r => r.data.data),
  });

  const { data: lowStock } = useQuery({
    queryKey: ['sk-low-stock'],
    queryFn: () => api.get('/shopkeeper/inventory/low-stock').then(r => r.data.data),
  });

  if (isLoading) return <LoadingSpinner />;

  const s = summary || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Your store performance at a glance"
        action={
          <Link to="/shopkeeper/orders" className="btn-primary text-sm gap-2">
            <ShoppingBag className="w-4 h-4" /> View Orders
          </Link>
        }
      />

      {!store && (
        <div className="card p-5 bg-mint/60 border-primary/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Store className="w-6 h-6 text-primary shrink-0" />
            <div>
              <p className="font-semibold text-text">Register your store to start selling</p>
              <p className="text-xs text-text-muted">Set your store details, hours, and delivery options.</p>
            </div>
          </div>
          <Link to="/shopkeeper/store" className="btn-primary text-sm">Register Store</Link>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Today's Sales"    value={`₹${Number(s.today_sales || 0).toFixed(0)}`} icon={TrendingUp} color="primary" />
        <StatCard label="Monthly Revenue"  value={`₹${Number(s.monthly_revenue || 0).toFixed(0)}`} icon={TrendingUp} color="green" />
        <StatCard label="Pending Orders"   value={s.pending_orders   ?? 0} icon={Clock}        color="yellow" />
        <StatCard label="Completed Orders" value={s.completed_orders ?? 0} icon={CheckCircle2} color="blue"   />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Orders"     value={s.total_orders     ?? 0} icon={ShoppingBag}  color="primary" />
        <StatCard label="Cancelled Orders" value={s.cancelled_orders ?? 0} icon={XCircle}      color="red"    />
        <StatCard label="Total Products"   value={s.total_products   ?? 0} icon={Package}      color="blue"   />
        <StatCard label="Low-Stock Items"  value={s.low_stock_count  ?? 0} icon={AlertTriangle} color="yellow" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Recent Orders */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-text">Recent Orders</h2>
            <Link to="/shopkeeper/orders" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!recentOrders?.orders?.length ? (
            <p className="text-sm text-text-muted text-center py-8">No orders yet.</p>
          ) : (
            <div className="space-y-3">
              {(recentOrders?.orders || []).slice(0, 5).map(order => (
                <Link key={order.order_id} to={`/shopkeeper/orders/${order.order_id}`}
                      className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors">
                  <div>
                    <p className="text-sm font-semibold text-text">Order #{order.order_id}</p>
                    <p className="text-xs text-text-muted mt-0.5">{order.customer_name} · ₹{Number(order.grand_total).toFixed(0)}</p>
                  </div>
                  <div className="text-right">
                    <span className={`badge text-xs ${ORDER_BADGE[order.order_status] || 'badge-gray'}`}>
                      {order.order_status?.replace(/_/g, ' ')}
                    </span>
                    <p className="text-[11px] text-text-muted mt-1">
                      {new Date(order.created_at).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-text">Low-Stock Alerts</h2>
            <Link to="/shopkeeper/inventory" className="text-xs text-primary hover:underline flex items-center gap-1">
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!lowStock?.items?.length ? (
            <div className="flex items-center gap-2 py-8 justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              <p className="text-sm text-text-muted">All products are well-stocked.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(lowStock?.items || []).slice(0, 5).map(item => (
                <div key={item.inventory_id} className="flex items-center justify-between p-3 rounded-xl bg-yellow-50/50">
                  <div>
                    <p className="text-sm font-semibold text-text">{item.product_name}</p>
                    <p className="text-xs text-text-muted">{item.unit_label}</p>
                  </div>
                  <div className="text-right">
                    <span className="badge badge-yellow">{item.quantity_available} left</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
