import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Award, MapPin, CheckCircle2, Package } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function DPReturnPickupsPage() {
  const qc = useQueryClient();

  const { data: pickupsData, isLoading } = useQuery({
    queryKey: ['dp-return-pickups'],
    queryFn: () => api.get('/returns/delivery').then((r) => r.data.data),
    refetchInterval: 15000,
  });

  const { data: rewardsData } = useQuery({
    queryKey: ['dp-rewards'],
    queryFn: () => api.get('/rewards/me').then((r) => r.data.data),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action }) => api.patch(`/returns/delivery/${id}/status`, { action }),
    onSuccess: () => {
      qc.invalidateQueries(['dp-return-pickups']);
      toast.success('Return pickup status updated');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Action failed'),
  });

  if (isLoading) return <LoadingSpinner />;

  const pickups = pickupsData?.pickups || [];
  const acc = rewardsData?.account || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Return Pickups & Partner Rewards"
        subtitle="Manage customer return pickups and view your reliability milestone points"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Partner Points" value={acc.points_balance ?? 0} icon={Award} color="primary" />
        <StatCard label="Partner Tier" value={acc.tier || 'Bronze'} icon={Award} color="yellow" />
        <StatCard label="Return Pickups" value={pickups.length} icon={RotateCcw} color="blue" />
      </div>

      <div className="space-y-4">
        <h2 className="font-semibold text-text">Assigned & Available Return Pickups</h2>
        {pickups.length === 0 ? (
          <div className="card p-8 text-center text-sm text-text-muted">No return pickups assigned right now.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pickups.map((p) => (
              <div key={p.return_id} className="card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-text">Return #{p.return_id} · Order #{p.order_id}</span>
                  <span className="badge badge-yellow text-xs capitalize">{p.status?.replace(/_/g, ' ')}</span>
                </div>
                <p className="text-xs text-text-muted">
                  <strong>Pickup from:</strong> {p.customer_name} ({p.customer_address || 'Customer address'})
                </p>
                <p className="text-xs text-text-muted flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                  <span><strong>Hand over to:</strong> {p.store_name} · {p.store_address}</span>
                </p>
                <div className="flex gap-2 pt-2">
                  {p.status === 'pickup_scheduled' && (
                    <button onClick={() => actionMutation.mutate({ id: p.return_id, action: 'accept' })} className="btn-primary text-xs flex-1 justify-center">
                      Accept Return Pickup
                    </button>
                  )}
                  {p.status === 'pickup_assigned' && (
                    <button onClick={() => actionMutation.mutate({ id: p.return_id, action: 'picked_up' })} className="btn-primary text-xs flex-1 justify-center gap-1.5">
                      <Package className="w-3.5 h-3.5" /> Mark Picked Up
                    </button>
                  )}
                  {p.status === 'picked_up' && (
                    <button onClick={() => actionMutation.mutate({ id: p.return_id, action: 'hand_over' })} className="btn-primary text-xs flex-1 justify-center gap-1.5 bg-green-600 hover:bg-green-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Handover to Store
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
