import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, CheckCircle2, XCircle, Truck } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import toast from 'react-hot-toast';

export default function SKReturnsPage() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: 'approved', inspection_result: 'quarantined', resolution_note: '', schedule_pickup: true });

  const { data, isLoading } = useQuery({
    queryKey: ['sk-returns'],
    queryFn: () => api.get('/returns/shopkeeper').then((r) => r.data.data),
  });

  const decisionMutation = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/returns/shopkeeper/${id}/decision`, payload),
    onSuccess: () => {
      qc.invalidateQueries(['sk-returns']);
      toast.success('Return request updated');
      setSelected(null);
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Update failed'),
  });

  const returns = (data?.returns || []).map((r) => ({ ...r, id: r.return_id }));

  const columns = [
    { key: 'return_id', label: 'Req #', render: (v) => `#${v}` },
    { key: 'order_id', label: 'Order', render: (v) => `#${v}` },
    { key: 'customer_name', label: 'Customer' },
    { key: 'request_type', label: 'Type', render: (v) => <span className="badge badge-blue text-xs capitalize">{v}</span> },
    { key: 'reason', label: 'Reason', render: (v) => <span className="capitalize text-xs">{v?.replace(/_/g, ' ')}</span> },
    { key: 'refund_amount', label: 'Amount', render: (v) => `₹${Number(v || 0).toFixed(0)}` },
    { key: 'status', label: 'Status', render: (v) => <span className="badge badge-yellow text-xs capitalize">{v?.replace(/_/g, ' ')}</span> },
    {
      key: 'inspection_result',
      label: 'Inspection',
      render: (v) => <span className="text-xs capitalize text-text-muted">{v?.replace(/_/g, ' ')}</span>,
    },
    {
      key: 'return_id',
      label: 'Action',
      render: (_id, row) => (
        <button
          onClick={() => {
            setSelected(row);
            setForm({
              status: row.status === 'requested' ? 'approved' : row.status,
              inspection_result: row.inspection_result === 'pending' ? 'quarantined' : row.inspection_result,
              resolution_note: row.resolution_note || '',
              schedule_pickup: false,
            });
          }}
          className="btn-outline text-xs py-1 px-2.5"
        >
          Review
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Return & Exchange Requests"
        subtitle="Inspect returned items, schedule pickups, and quarantine unsafe perishable stock"
      />

      <DataTable columns={columns} rows={returns} loading={isLoading} emptyMessage="No return requests for your store." />

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `Review Return #${selected.return_id}` : ''}>
        {selected && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              decisionMutation.mutate({ id: selected.return_id, payload: form });
            }}
            className="space-y-4"
          >
            <div className="p-3 rounded-xl bg-background text-sm space-y-1">
              <p><strong>Order:</strong> #{selected.order_id} · <strong>Type:</strong> {selected.request_type}</p>
              <p><strong>Reason:</strong> {selected.reason?.replace(/_/g, ' ')}</p>
              <p className="text-text-muted">{selected.description}</p>
            </div>

            <div>
              <label className="label text-xs">Decision / Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input text-sm">
                <option value="under_review">Under Review</option>
                <option value="approved">Approved</option>
                <option value="pickup_scheduled">Schedule Return Pickup</option>
                <option value="inspection_completed">Inspection Completed</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="label text-xs">Food-Safety Inspection Result</label>
              <select value={form.inspection_result} onChange={(e) => setForm({ ...form, inspection_result: e.target.value })} className="input text-sm">
                <option value="pending">Pending</option>
                <option value="quarantined">Quarantined (Never Resell)</option>
                <option value="damaged">Damaged</option>
                <option value="non_resalable">Non-Resalable</option>
                <option value="resalable">Resalable (Sealed Non-Perishable Only)</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.schedule_pickup}
                onChange={(e) => setForm({ ...form, schedule_pickup: e.target.checked })}
                className="w-4 h-4 accent-primary"
              />
              <Truck className="w-4 h-4 text-primary" /> Dispatch delivery agent for return pickup
            </label>

            <textarea
              placeholder="Resolution or inspection note..."
              value={form.resolution_note}
              onChange={(e) => setForm({ ...form, resolution_note: e.target.value })}
              className="input text-sm"
              rows={2}
            />

            <div className="flex gap-2">
              <button type="button" onClick={() => setSelected(null)} className="btn-outline flex-1">Cancel</button>
              <button type="submit" disabled={decisionMutation.isLoading} className="btn-primary flex-1 justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Save Decision
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
