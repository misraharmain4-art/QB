import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, Clock, CheckCircle2, Package } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import GoogleMapView from '../../components/common/GoogleMapView';
import toast from 'react-hot-toast';

export default function AdminDeliveriesPage() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState(null);
  const [agentChoice, setAgentChoice] = useState({});

  const { data, isLoading } = useQuery({
    queryKey: ['admin-deliveries'],
    queryFn: () => api.get('/admin/deliveries').then((r) => r.data.data),
    refetchInterval: 15000,
  });

  const { data: agentsData } = useQuery({
    queryKey: ['admin-delivery-agents'],
    queryFn: () => api.get('/admin/delivery-agents').then((r) => r.data.data),
  });

  const assignMutation = useMutation({
    mutationFn: ({ order_id, delivery_partner_id }) => api.post('/admin/deliveries/assign', { order_id, delivery_partner_id }),
    onSuccess: () => {
      qc.invalidateQueries(['admin-deliveries']);
      toast.success('Delivery agent assigned');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Assignment failed'),
  });

  const smartAssignMutation = useMutation({
    mutationFn: (order_id) => api.post('/admin/deliveries/smart-assign', { order_id }),
    onSuccess: (res) => {
      qc.invalidateQueries(['admin-deliveries']);
      toast.success(res.data.data?.reason || 'Smart assigned');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Smart assign failed'),
  });

  const deliveries = (data?.deliveries || []).map((d) => ({ ...d, id: d.assignment_id || `ord-${d.order_id}` }));
  const agents = (agentsData?.agents || []).filter((a) => a.status === 'active');

  const pendingCount = deliveries.filter((d) => d.assignment_status === 'pending').length;
  const activeCount = deliveries.filter((d) => ['accepted', 'picked_up'].includes(d.assignment_status)).length;
  const deliveredCount = deliveries.filter((d) => d.assignment_status === 'delivered').length;

  const columns = [
    { key: 'order_id', label: 'Order', render: (v) => `#${v}` },
    { key: 'store_name', label: 'Store' },
    { key: 'partner_name', label: 'Delivery Agent', render: (v) => v || 'Unassigned' },
    { key: 'assignment_status', label: 'Status', render: (v) => <span className="badge badge-blue text-xs capitalize">{v?.replace(/_/g, ' ')}</span> },
    { key: 'earning_amount', label: 'Earning', render: (v) => `₹${Number(v || 0).toFixed(0)}` },
    {
      key: 'delivery_partner_id',
      label: 'Assign Agent',
      render: (dpId, row) =>
        !['delivered', 'cancelled'].includes(row.assignment_status) ? (
          <div className="flex items-center gap-1.5">
            <select
              value={agentChoice[row.order_id] ?? dpId ?? ''}
              onChange={(e) => setAgentChoice((prev) => ({ ...prev, [row.order_id]: e.target.value }))}
              className="input py-1 px-2 text-xs max-w-[130px]"
            >
              <option value="">Select agent</option>
              {agents.map((a) => (
                <option key={a.user_id} value={a.user_id}>{a.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const chosen = agentChoice[row.order_id] ?? dpId;
                if (chosen) assignMutation.mutate({ order_id: row.order_id, delivery_partner_id: Number(chosen) });
              }}
              className="btn-primary py-1 px-2 text-xs"
            >
              Assign
            </button>
            <button
              type="button"
              onClick={() => smartAssignMutation.mutate(row.order_id)}
              className="btn-outline py-1 px-2 text-xs"
              title="Fair workload auto-assign"
            >
              Auto
            </button>
          </div>
        ) : (
          <span className="text-xs text-text-muted">—</span>
        ),
    },
    {
      key: 'assignment_id',
      label: 'Map',
      render: (_id, row) => (
        <button onClick={() => setSelected(row)} className="text-xs text-primary font-semibold hover:underline">
          Track
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Delivery Tracking" subtitle="Monitor active deliveries, assign agents, and track live GPS routes" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Deliveries" value={deliveries.length} icon={Package} color="primary" />
        <StatCard label="Pending Assignment" value={pendingCount} icon={Clock} color="yellow" />
        <StatCard label="In Transit" value={activeCount} icon={Truck} color="blue" />
        <StatCard label="Delivered" value={deliveredCount} icon={CheckCircle2} color="green" />
      </div>

      {selected && (
        <div className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-sm">Tracking Order #{selected.order_id} ({selected.store_name})</p>
            <button onClick={() => setSelected(null)} className="text-xs text-text-muted hover:text-text">Close</button>
          </div>
          <GoogleMapView
            storeLocation={selected.store_lat ? { lat: selected.store_lat, lng: selected.store_lng, label: selected.store_name } : null}
            deliveryLocation={selected.delivery_lat ? { lat: selected.delivery_lat, lng: selected.delivery_lng, label: 'Customer' } : null}
            partnerLocation={selected.dp_lat ? { lat: selected.dp_lat, lng: selected.dp_lng } : null}
            height="240px"
          />
        </div>
      )}

      <DataTable columns={columns} rows={deliveries} loading={isLoading} emptyMessage="No deliveries found." />
    </div>
  );
}
