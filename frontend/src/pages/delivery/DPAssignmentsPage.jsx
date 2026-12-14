import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Truck, ChevronRight, Clock, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const BADGE = {
  pending:   'badge-yellow',
  accepted:  'badge-blue',
  picked_up: 'badge-blue',
  delivered: 'badge-green',
  rejected:  'badge-red',
  cancelled: 'badge-red',
};

export default function DPAssignmentsPage() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['dp-all-assignments'],
    queryFn: () => api.get('/delivery/assignments?limit=30').then(r => r.data.data),
    refetchInterval: 20000,
  });

  const assignments = data?.assignments || data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Delivery Assignments"
        subtitle="Your current and past deliveries"
        action={
          <button onClick={() => refetch()} className="btn-outline text-sm gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        }
      />

      {isLoading ? <LoadingSpinner /> : assignments.length === 0 ? (
        <EmptyState icon={Truck} title="No assignments yet"
                    description="Go online to start receiving delivery requests." />
      ) : (
        <div className="space-y-3">
          {assignments.map(a => (
            <Link key={a.assignment_id} to={`/delivery/assignments/${a.assignment_id}`}
                  className="card flex items-center justify-between p-4 hover:shadow-hover transition-shadow">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-text">Order #{a.order_id}</span>
                    <span className={`badge text-xs ${BADGE[a.assignment_status] || 'badge-gray'}`}>
                      {a.assignment_status}
                    </span>
                  </div>
                  <p className="text-sm text-text-muted mt-0.5 truncate">{a.store_name}</p>
                  <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    {new Date(a.assigned_at).toLocaleString('en-IN', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <p className="font-bold text-primary">₹{Number(a.earning_amount).toFixed(0)}</p>
                <ChevronRight className="w-4 h-4 text-text-muted" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
