import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock, ChevronRight, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { ShoppingBag } from 'lucide-react';

const TABS = [
  { key: 'placed',    label: 'New',        badge: 'badge-blue'   },
  { key: 'confirmed', label: 'Confirmed',  badge: 'badge-blue'   },
  { key: 'preparing', label: 'Preparing',  badge: 'badge-yellow' },
  { key: 'ready',     label: 'Ready',      badge: 'badge-yellow' },
  { key: 'delivered', label: 'Delivered',  badge: 'badge-green'  },
  { key: 'cancelled', label: 'Cancelled',  badge: 'badge-red'    },
];

export default function SKOrdersPage() {
  const [activeStatus, setActiveStatus] = useState('placed');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['sk-orders', activeStatus],
    queryFn: () => api.get(`/shopkeeper/orders?status=${activeStatus}&limit=30`).then(r => r.data.data),
    refetchInterval: 20000, // auto-refresh every 20s for new orders
  });

  const orders = data?.orders || data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        subtitle="Manage incoming and ongoing orders"
        action={
          <button onClick={() => refetch()} className="btn-outline text-sm gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        }
      />

      {/* Status tabs */}
      <div className="flex gap-1.5 flex-wrap">
        {TABS.map(tab => (
          <button key={tab.key} onClick={() => setActiveStatus(tab.key)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all border
                    ${activeStatus === tab.key
                      ? 'bg-primary text-white border-primary'
                      : 'border-border text-text-muted hover:border-primary/40 hover:text-text'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? <LoadingSpinner /> : orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title={`No ${activeStatus} orders`}
                    description="Orders will appear here as customers place them." />
      ) : (
        <div className="space-y-3">
          {orders.map(order => (
            <Link key={order.order_id} to={`/shopkeeper/orders/${order.order_id}`}
                  className="card flex items-center justify-between p-4 hover:shadow-hover transition-shadow">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-text">Order #{order.order_id}</span>
                  <span className={`badge text-xs ${
                    TABS.find(t => t.key === order.order_status)?.badge || 'badge-gray'}`}>
                    {order.order_status?.replace(/_/g, ' ')}
                  </span>
                  <span className="badge badge-gray text-xs capitalize">
                    {order.fulfillment_type?.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-text-muted mt-1 truncate">{order.customer_name}</p>
                <p className="text-xs text-text-muted mt-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(order.created_at).toLocaleString('en-IN', {
                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                  })}
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <p className="font-bold text-text">₹{Number(order.grand_total).toFixed(0)}</p>
                  <p className="text-xs text-text-muted mt-0.5">{order.item_count} items</p>
                </div>
                <ChevronRight className="w-4 h-4 text-text-muted" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
