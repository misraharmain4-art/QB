import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Award, Gift, Copy, Sparkles } from 'lucide-react';
import api from '../../services/api';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function RewardsPage() {
  const qc = useQueryClient();
  const [pts, setPts] = useState(100);

  const { data, isLoading } = useQuery({
    queryKey: ['my-rewards'],
    queryFn: () => api.get('/rewards/me').then((r) => r.data.data),
  });

  const redeemMutation = useMutation({
    mutationFn: (points) => api.post('/rewards/redeem', { points }),
    onSuccess: (res) => {
      qc.invalidateQueries(['my-rewards']);
      toast.success(`Redeemed for ₹${res.data.data.cashback_credited} cashback!`);
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Redeem failed'),
  });

  if (isLoading) return <LoadingSpinner fullscreen />;

  const acc = data?.account || {};
  const txs = (data?.transactions || []).map((t) => ({ ...t, id: t.tx_id }));

  const columns = [
    { key: 'created_at', label: 'Date', render: (v) => new Date(v).toLocaleDateString('en-IN') },
    { key: 'tx_type', label: 'Type', render: (v) => <span className="badge badge-blue text-xs capitalize">{v.replace(/_/g, ' ')}</span> },
    { key: 'description', label: 'Details' },
    {
      key: 'points_delta',
      label: 'Points',
      render: (v) => <span className={v >= 0 ? 'text-green-600 font-semibold' : 'text-red-500 font-semibold'}>{v >= 0 ? `+${v}` : v}</span>,
    },
    { key: 'amount_delta', label: 'Cashback', render: (v) => (Number(v) > 0 ? `+₹${Number(v).toFixed(2)}` : '—') },
  ];

  return (
    <div className="page-container py-8 space-y-6">
      <div>
        <h1 className="section-title">QuickBasket Rewards</h1>
        <p className="text-sm text-text-muted mt-1">Earn points on every local order, referral, and zero-waste purchase</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Available Points" value={acc.points_balance ?? 0} icon={Sparkles} color="primary" />
        <StatCard label="Cashback Balance" value={`₹${Number(acc.cashback_balance || 0).toFixed(2)}`} icon={Gift} color="green" />
        <StatCard label="Loyalty Tier" value={acc.tier || 'Bronze'} icon={Award} color="yellow" />
        <StatCard label="Lifetime Points" value={acc.lifetime_points ?? 0} icon={Award} color="blue" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-text">Redeem Points for Cashback</h2>
          <p className="text-xs text-text-muted">Rate: 100 points = ₹25 wallet cashback (minimum 50 points).</p>
          <div className="flex gap-2">
            <input type="number" min="50" step="50" value={pts} onChange={(e) => setPts(e.target.value)} className="input flex-1" />
            <button
              onClick={() => redeemMutation.mutate(pts)}
              disabled={redeemMutation.isLoading || Number(acc.points_balance || 0) < 50}
              className="btn-primary text-sm"
            >
              Redeem Now
            </button>
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-text">Invite Neighbors & Earn</h2>
          <p className="text-xs text-text-muted">Share your referral code with neighbors and family:</p>
          <div className="flex items-center gap-2">
            <code className="input bg-mint font-mono font-bold text-primary flex-1">{acc.referral_code || 'QB-MEMBER'}</code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(acc.referral_code || '');
                toast.success('Referral code copied');
              }}
              className="btn-outline text-sm gap-1.5"
            >
              <Copy className="w-4 h-4" /> Copy
            </button>
          </div>
        </div>
      </div>

      <DataTable columns={columns} rows={txs} emptyMessage="No reward transactions yet. Place an order to start earning!" />
    </div>
  );
}
