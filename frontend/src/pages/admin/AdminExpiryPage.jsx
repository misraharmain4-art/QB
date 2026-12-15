import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Search, Download } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

const BADGE = {
  fresh: 'badge-green',
  expiring_soon: 'badge-yellow',
  critical: 'badge-red',
  expiring_today: 'badge-red',
  expired: 'badge-red',
};

export default function AdminExpiryPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const { data: overview } = useQuery({
    queryKey: ['admin-expiry-overview'],
    queryFn: () => api.get('/expiry/admin/overview').then((r) => r.data.data),
  });

  const { data: batchesData, isLoading } = useQuery({
    queryKey: ['admin-expiry-batches', statusFilter, search],
    queryFn: () => {
      const p = new URLSearchParams();
      if (statusFilter) p.set('status', statusFilter);
      if (search) p.set('q', search);
      const qs = p.toString();
      return api.get(`/expiry/admin/batches${qs ? `?${qs}` : ''}`).then((r) => r.data.data);
    },
  });

  const { data: alertsData } = useQuery({
    queryKey: ['admin-expiry-alerts'],
    queryFn: () => api.get('/expiry/admin/alerts').then((r) => r.data.data),
  });

  const checkMutation = useMutation({
    mutationFn: () => api.post('/expiry/admin/check'),
    onSuccess: (res) => {
      qc.invalidateQueries(['admin-expiry-overview']);
      qc.invalidateQueries(['admin-expiry-batches']);
      qc.invalidateQueries(['admin-expiry-alerts']);
      toast.success(`Checked ${res.data.data.checked} batches (${res.data.data.alertCount} new alerts)`);
    },
  });

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/expiry/admin/report', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'expiry-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export expiry report');
    }
  };

  const s = overview || {};
  const batches = (batchesData?.batches || []).map((b) => ({ ...b, id: b.batch_id }));
  const alerts = alertsData?.alerts || [];

  const columns = [
    { key: 'product_name', label: 'Product', render: (v, r) => <div><p className="font-medium">{v}</p><p className="text-xs text-text-muted">{r.store_name}</p></div> },
    { key: 'batch_number', label: 'Batch #' },
    { key: 'expiry_date', label: 'Expiry Date', render: (v) => new Date(v).toLocaleDateString('en-IN') },
    { key: 'days_left', label: 'Days Left', render: (v) => <span className={v <= 7 ? 'text-red-500 font-semibold' : ''}>{v}d</span> },
    { key: 'available_qty', label: 'Avail Qty' },
    { key: 'status', label: 'Status', render: (v) => <span className={`badge text-xs capitalize ${BADGE[v] || 'badge-gray'}`}>{v?.replace(/_/g, ' ')}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expiry Management"
        subtitle="Monitor product batches, near-expiry stock value, and expired items"
        action={
          <div className="flex gap-2">
            <button onClick={handleExportCsv} className="btn-outline text-sm gap-2">
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => checkMutation.mutate()} disabled={checkMutation.isLoading} className="btn-primary text-sm gap-2">
              <RefreshCw className="w-4 h-4" /> Run Expiry Scan
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Batches" value={s.total_batches ?? 0} icon={CheckCircle2} color="primary" />
        <StatCard label="Near-Expiry Value" value={`₹${Number(s.near_expiry_value || 0).toFixed(0)}`} icon={Clock} color="yellow" />
        <StatCard label="Critical / Today" value={(Number(s.critical_count || 0) + Number(s.expiring_today_count || 0))} icon={AlertTriangle} color="red" />
        <StatCard label="Expired Value" value={`₹${Number(s.expired_value || 0).toFixed(0)}`} icon={AlertTriangle} color="red" />
      </div>

      {alerts.length > 0 && (
        <div className="card p-4 space-y-2 border-yellow-200 bg-yellow-50/40">
          <p className="text-xs font-semibold text-yellow-800 uppercase tracking-wide">Recent Expiry Alerts ({alerts.length})</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {alerts.slice(0, 4).map((a) => (
              <div key={a.alert_id} className="text-xs text-text bg-white rounded-lg px-3 py-2 border border-border">
                <span className="font-semibold text-primary">{a.store_name}:</span> {a.message}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-light" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or batch #…"
            className="input pl-9 py-2 text-sm"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input text-sm py-2 max-w-[200px]">
          <option value="">All expiry statuses</option>
          <option value="fresh">Fresh</option>
          <option value="expiring_soon">Expiring Soon</option>
          <option value="critical">Critical</option>
          <option value="expiring_today">Expiring Today</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      <DataTable columns={columns} rows={batches} loading={isLoading} emptyMessage="No tracked batches yet." />
    </div>
  );
}
