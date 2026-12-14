import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, TrendingUp, CheckCircle2, Clock, ToggleLeft, ToggleRight, ArrowRight, Navigation, AlertTriangle } from 'lucide-react';
import api from '../../services/api';
import { useLocation } from '../../context/LocationContext';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function DPDashboard() {
  const qc = useQueryClient();
  const { location, detecting, permissionState, gpsError, detectGPS } = useLocation();

  const { data: profile, isLoading } = useQuery({
    queryKey: ['dp-profile'],
    queryFn: () => api.get('/users/profile').then(r => r.data.data),
  });

  const { data: earnings } = useQuery({
    queryKey: ['dp-earnings-summary'],
    queryFn: () => api.get('/delivery/earnings').then(r => r.data.data),
  });

  const { data: assignmentsData } = useQuery({
    queryKey: ['dp-active-assignments'],
    queryFn: () => api.get('/delivery/assignments?status=accepted,pending').then(r => r.data.data),
    refetchInterval: 15000,
  });

  const toggleMutation = useMutation({
    mutationFn: (status) => api.patch('/delivery/availability', { availability_status: status }),
    onSuccess: () => { qc.invalidateQueries(['dp-profile']); toast.success('Availability updated'); },
    onError: () => toast.error('Failed to update availability'),
  });

  if (isLoading) return <LoadingSpinner />;

  const dp = profile?.delivery_partner_profile || {};
  const isOnline = dp.availability_status === 'online';
  const e = earnings || {};
  const activeDeliveries = assignmentsData?.assignments || [];

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="Your delivery activity" />

      {/* Approval notice */}
      {dp.approval_status !== 'approved' && (
        <div className="card p-4 bg-yellow-50 border-yellow-200 text-yellow-700 text-sm font-medium flex items-center gap-2">
          <Clock className="w-4 h-4 shrink-0" />
          Your account is pending admin approval. You'll be able to accept deliveries once approved.
        </div>
      )}

      {/* Online / Offline toggle */}
      {dp.approval_status === 'approved' && (
        <div className="card p-5 flex items-center justify-between">
          <div>
            <p className="font-semibold text-text">Availability Status</p>
            <p className="text-sm text-text-muted mt-0.5">
              {isOnline ? 'You are online and accepting deliveries' : 'You are offline – go online to accept deliveries'}
            </p>
          </div>
          <button
            onClick={async () => {
              const nextStatus = isOnline ? 'offline' : 'online';
              if (nextStatus === 'online') {
                await detectGPS({ silent: false });
              }
              toggleMutation.mutate(nextStatus);
            }}
            disabled={toggleMutation.isLoading}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all
              ${isOnline
                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                : 'bg-gray-100 text-text-muted hover:bg-gray-200'}`}
          >
            {isOnline
              ? <><ToggleRight className="w-5 h-5 text-green-600" /> Online</>
              : <><ToggleLeft className="w-5 h-5" /> Offline</>}
          </button>
        </div>
      )}

      {/* GPS status card */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            permissionState === 'denied' ? 'bg-red-50 text-red-500' : 'bg-mint text-primary'
          }`}>
            {permissionState === 'denied' ? <AlertTriangle className="w-4 h-4" /> : <Navigation className="w-4 h-4" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-text">
              GPS Location {location.source === 'gps' ? 'Active' : permissionState === 'denied' ? 'Blocked' : 'Ready'}
            </p>
            <p className="text-xs text-text-muted mt-0.5">
              {gpsError || `${location.label || location.city} (${Number(location.lat).toFixed(4)}, ${Number(location.lng).toFixed(4)})`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => detectGPS({ silent: false })}
          disabled={detecting}
          className="btn-outline text-xs py-2 px-3 gap-1.5"
        >
          <Navigation className="w-3.5 h-3.5 text-primary" />
          {detecting ? 'Locating…' : 'Refresh GPS'}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Today's Earnings"   value={`₹${Number(e.today_earnings || 0).toFixed(0)}`}  icon={TrendingUp}   color="primary" />
        <StatCard label="This Month"         value={`₹${Number(e.month_earnings || 0).toFixed(0)}`}  icon={TrendingUp}   color="green"   />
        <StatCard label="Total Earnings"     value={`₹${Number(e.total_earnings || 0).toFixed(0)}`}  icon={TrendingUp}   color="blue"    />
        <StatCard label="Deliveries Done"    value={e.total_deliveries ?? 0}                          icon={CheckCircle2} color="primary" />
      </div>

      {/* Active deliveries */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-text">Active Deliveries</h2>
          <Link to="/delivery/assignments"
                className="text-xs text-primary hover:underline flex items-center gap-1">
            All assignments <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        {activeDeliveries.length === 0 ? (
          <div className="text-center py-8 text-sm text-text-muted">
            {isOnline ? 'No active deliveries. New assignments will appear here.' : 'Go online to receive delivery assignments.'}
          </div>
        ) : (
          <div className="space-y-3">
            {activeDeliveries.map(a => (
              <Link key={a.assignment_id} to={`/delivery/assignments/${a.assignment_id}`}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-background transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Truck className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-text">Order #{a.order_id}</p>
                    <p className="text-xs text-text-muted mt-0.5">{a.store_name} → {a.customer_area}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-primary">₹{Number(a.earning_amount).toFixed(0)}</p>
                  <span className={`badge text-xs mt-1 ${a.assignment_status === 'pending' ? 'badge-yellow' : 'badge-blue'}`}>
                    {a.assignment_status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
