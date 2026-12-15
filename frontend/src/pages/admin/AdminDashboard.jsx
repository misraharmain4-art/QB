import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Users, Store, ShoppingBag, TrendingUp, DollarSign,
  AlertCircle, Package, Truck, ArrowRight, CheckCircle2, CalendarClock
} from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function AdminDashboard() {
  const [range, setRange] = useState('all');

  const { data: kpis, isLoading } = useQuery({
    queryKey: ['admin-kpis', range],
    queryFn: () => api.get(`/admin/dashboard/kpis?range=${range}`).then(r => r.data.data),
  });

  const { data: pendingStores } = useQuery({
    queryKey: ['admin-pending-stores'],
    queryFn: () => api.get('/admin/stores?approval_status=pending&limit=5').then(r => r.data.data),
  });

  const { data: recentOrders } = useQuery({
    queryKey: ['admin-recent-orders'],
    queryFn: () => api.get('/admin/orders?limit=5').then(r => r.data.data),
  });

  if (isLoading) return <LoadingSpinner />;
  const k = kpis || {};
  const trend = k.daily_revenue || [];
  const maxRev = Math.max(1, ...trend.map((d) => Number(d.revenue || 0)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Platform overview & real-time analytics"
        action={
          <div className="flex items-center gap-2">
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="input text-xs py-2 px-3"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
            <Link to="/admin/expiry" className="btn-outline text-xs py-2 px-3 gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-primary" /> Expiry Monitor
            </Link>
          </div>
        }
      />

      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Customers"     value={k.total_customers     ?? 0} icon={Users}       color="primary" />
        <StatCard label="Shopkeepers"         value={k.total_shopkeepers   ?? 0} icon={Store}       color="blue"    />
        <StatCard label="Delivery Partners"   value={k.total_dp            ?? 0} icon={Truck}       color="purple"  />
        <StatCard label="Total Stores"        value={k.total_stores        ?? 0} icon={Package}     color="green"   />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Orders"        value={k.total_orders        ?? 0}  icon={ShoppingBag} color="primary" />
        <StatCard label="Active Orders"       value={k.active_orders       ?? 0}  icon={ShoppingBag} color="yellow"  />
        <StatCard label="Gross Merchandise"   value={`₹${Number(k.total_gmv || 0).toFixed(0)}`}    icon={TrendingUp} color="green" />
        <StatCard label="Platform Revenue"    value={`₹${Number(k.platform_revenue || 0).toFixed(0)}`} icon={DollarSign} color="blue" />
      </div>

      {/* Revenue trend & order status breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold text-text mb-4 text-sm">Revenue Trend (Last 14 Days)</h2>
          {trend.length === 0 ? (
            <p className="text-sm text-text-muted py-6 text-center">No recent revenue data.</p>
          ) : (
            <div className="flex items-end gap-2 h-32 pt-2">
              {trend.map((d) => {
                const pct = Math.max(8, Math.round((Number(d.revenue || 0) / maxRev) * 100));
                return (
                  <div key={d.day} className="flex-1 flex flex-col items-center gap-1 group">
                    <div
                      className="w-full bg-primary/80 hover:bg-primary rounded-t-md transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${d.day}: ₹${Number(d.revenue).toFixed(0)} (${d.orders} orders)`}
                    />
                    <span className="text-[10px] text-text-muted">{d.day.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-text mb-4 text-sm">Order Status & Stock Summary</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-background rounded-xl p-3">
              <p className="text-xs text-text-muted">Delivered Orders</p>
              <p className="text-lg font-bold text-green-600">{k.delivered_orders ?? 0}</p>
            </div>
            <div className="bg-background rounded-xl p-3">
              <p className="text-xs text-text-muted">Cancelled Orders</p>
              <p className="text-lg font-bold text-red-500">{k.cancelled_orders ?? 0}</p>
            </div>
            <div className="bg-background rounded-xl p-3">
              <p className="text-xs text-text-muted">Catalog Products</p>
              <p className="text-lg font-bold text-text">{k.total_products ?? 0}</p>
            </div>
            <div className="bg-background rounded-xl p-3">
              <p className="text-xs text-text-muted">Low / Out of Stock SKUs</p>
              <p className="text-lg font-bold text-yellow-600">{k.low_stock_count ?? 0}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Pending store approvals */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-text flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-yellow-500" />
              Pending Store Approvals
            </h2>
            <Link to="/admin/stores?status=pending"
                  className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!(pendingStores?.stores || []).length ? (
            <div className="flex items-center gap-2 py-6 justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              <p className="text-sm text-text-muted">No pending approvals</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(pendingStores?.stores || []).map(store => (
                <Link key={store.store_id} to={`/admin/stores`}
                      className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors">
                  <div>
                    <p className="text-sm font-semibold text-text">{store.store_name}</p>
                    <p className="text-xs text-text-muted">{store.owner_name} · {store.pincode}</p>
                  </div>
                  <span className="badge badge-yellow text-xs">Pending</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent orders */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-text">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {!(recentOrders?.orders || []).length ? (
            <p className="text-sm text-text-muted text-center py-6">No orders yet.</p>
          ) : (
            <div className="space-y-3">
              {(recentOrders?.orders || []).map(o => (
                <div key={o.order_id} className="flex items-center justify-between p-3 rounded-xl hover:bg-background">
                  <div>
                    <p className="text-sm font-semibold text-text">Order #{o.order_id}</p>
                    <p className="text-xs text-text-muted">{o.customer_name} · {o.store_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-text">₹{Number(o.grand_total).toFixed(0)}</p>
                    <span className={`badge text-xs mt-0.5 ${
                      o.order_status === 'delivered' ? 'badge-green' :
                      o.order_status === 'cancelled' ? 'badge-red'   : 'badge-yellow'}`}>
                      {o.order_status?.replace(/_/g, ' ')}
                    </span>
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
