import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, AlertCircle, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import DataTable from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import toast from 'react-hot-toast';

export default function CustomerReturnsPage() {
  const qc = useQueryClient();

  const { data: returnsData, isLoading } = useQuery({
    queryKey: ['my-returns'],
    queryFn: () => api.get('/returns/my').then((r) => r.data.data),
  });

  const { data: complaintsData } = useQuery({
    queryKey: ['my-complaints'],
    queryFn: () => api.get('/users/complaints').then((r) => r.data.data),
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => api.patch(`/returns/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries(['my-returns']);
      toast.success('Return request cancelled');
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Cannot cancel'),
  });

  if (isLoading) return <LoadingSpinner fullscreen />;

  const returns = (returnsData?.returns || []).map((r) => ({ ...r, id: r.return_id }));
  const complaints = (complaintsData?.complaints || []).map((c) => ({ ...c, id: c.complaint_id }));

  const returnCols = [
    { key: 'return_id', label: 'Req #', render: (v) => `#${v}` },
    { key: 'order_id', label: 'Order', render: (v) => <Link to={`/orders/${v}`} className="text-primary font-semibold hover:underline">#{v}</Link> },
    { key: 'store_name', label: 'Store' },
    { key: 'request_type', label: 'Type', render: (v) => <span className="badge badge-blue text-xs capitalize">{v}</span> },
    { key: 'reason', label: 'Reason', render: (v) => <span className="capitalize text-xs">{v?.replace(/_/g, ' ')}</span> },
    { key: 'refund_amount', label: 'Amount', render: (v) => `₹${Number(v || 0).toFixed(0)}` },
    { key: 'status', label: 'Status', render: (v) => <span className="badge badge-yellow text-xs capitalize">{v?.replace(/_/g, ' ')}</span> },
    {
      key: 'return_id',
      label: 'Action',
      render: (id, r) =>
        ['requested', 'under_review'].includes(r.status) ? (
          <button onClick={() => cancelMutation.mutate(id)} className="text-xs text-red-500 hover:underline flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5" /> Cancel
          </button>
        ) : r.exchange_order_id ? (
          <Link to={`/orders/${r.exchange_order_id}`} className="text-xs text-primary font-semibold hover:underline">
            Exchange #{r.exchange_order_id}
          </Link>
        ) : (
          '—'
        ),
    },
  ];

  const complaintCols = [
    { key: 'complaint_id', label: 'ID', render: (v) => `#${v}` },
    { key: 'order_id', label: 'Order', render: (v) => (v ? `#${v}` : '—') },
    { key: 'complaint_type', label: 'Issue', render: (v) => <span className="capitalize">{v}</span> },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status', render: (v) => <span className="badge badge-blue text-xs capitalize">{v?.replace(/_/g, ' ')}</span> },
    { key: 'resolution_note', label: 'Resolution', render: (v) => v || 'Under review' },
  ];

  return (
    <div className="page-container py-8 space-y-8">
      <div>
        <h1 className="section-title">Returns, Exchanges & Quality Guarantee</h1>
        <p className="text-sm text-text-muted mt-1">Track return/exchange requests and quality issue resolutions. Submit new requests from any delivered order.</p>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold text-text flex items-center gap-2"><RotateCcw className="w-4 h-4 text-primary" /> Return & Exchange Requests</h2>
        <DataTable columns={returnCols} rows={returns} emptyMessage="No return or exchange requests yet." />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-text flex items-center gap-2"><AlertCircle className="w-4 h-4 text-primary" /> Quality Complaints</h2>
        <DataTable columns={complaintCols} rows={complaints} emptyMessage="No quality complaints filed." />
      </section>
    </div>
  );
}
