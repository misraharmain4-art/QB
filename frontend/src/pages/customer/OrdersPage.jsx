import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ChevronRight, Clock } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import EmptyState from '../../components/common/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const STATUS_STYLE = {
  placed:            'badge-blue',
  confirmed:         'badge-blue',
  preparing:         'badge-yellow',
  ready:             'badge-yellow',
  assigned:          'badge-yellow',
  picked_up:         'badge-yellow',
  out_for_delivery:  'badge-yellow',
  delivered:         'badge-green',
  cancelled:         'badge-red',
  refund_requested:  'badge-red',
  refunded:          'badge-gray',
};

const STATUS_LABEL = {
  placed:           'Placed',
  confirmed:        'Confirmed',
  preparing:        'Preparing',
  ready:            'Ready',
  assigned:         'Partner Assigned',
  picked_up:        'Picked Up',
  out_for_delivery: 'Out for Delivery',
  delivered:        'Delivered',
  cancelled:        'Cancelled',
  refund_requested: 'Refund Requested',
  refunded:         'Refunded',
};

const TABS = ['all', 'active', 'delivered', 'cancelled'];

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState('all');

  const { data, isLoading } = useQuery({
    queryKey: ['orders', activeTab],
    queryFn: () => {
      const params = new URLSearchParams({ limit: 20 });
      if (activeTab !== 'all') params.set('status', activeTab);
      return api.get(`/orders?${params}`).then((r) => r.data.data);
    },
  });

  const orders = data?.orders || data || [];

  return (
    <div className="page-container py-8">
      <h1 className="section-title mb-6">My Orders</h1>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border border-border rounded-xl p-1 w-fit">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize transition-all
              ${activeTab === tab ? 'bg-primary text-white' : 'text-text-muted hover:text-text'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {isLoading ? <LoadingSpinner /> : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description={activeTab === 'all' ? "Start shopping to place your first order." : `No ${activeTab} orders.`}
          action={<Link to="/stores" className="btn-primary">Browse stores</Link>}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link key={order.order_id} to={`/orders/${order.order_id}`}
                  className="card block p-5 hover:shadow-hover transition-shadow">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-text text-sm">Order #{order.order_id}</span>
                    <span className={`badge ${STATUS_STYLE[order.order_status] || 'badge-gray'}`}>
                      {STATUS_LABEL[order.order_status] || order.order_status}
                    </span>
                    <span className={`badge ${order.payment_status === 'paid' ? 'badge-green' :
                                               order.payment_status === 'pending_cod' ? 'badge-yellow' : 'badge-gray'}`}>
                      {order.payment_status === 'paid' ? 'Paid' :
                       order.payment_status === 'pending_cod' ? 'COD' : order.payment_status}
                    </span>
                  </div>
                  <p className="text-sm text-text-muted mt-1">{order.store_name}</p>
                  <p className="text-xs text-text-light mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(order.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-text">₹{Number(order.grand_total).toFixed(2)}</p>
                  <p className="text-xs text-text-muted mt-1 capitalize">
                    {order.fulfillment_type?.replace('_', ' ')}
                  </p>
                  <ChevronRight className="w-4 h-4 text-text-muted ml-auto mt-2" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
