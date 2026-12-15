import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable from '../../components/common/DataTable';
import toast from 'react-hot-toast';

export default function AdminOperationsPage({ defaultTab = 'reviews' }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState(defaultTab);
  const [notif, setNotif] = useState({ target_role: '', title: '', body: '' });

  const { data: reviewsData } = useQuery({
    queryKey: ['admin-reviews'],
    queryFn: () => api.get('/admin/reviews').then((r) => r.data.data),
    enabled: tab === 'reviews',
  });

  const { data: ticketsData } = useQuery({
    queryKey: ['admin-tickets'],
    queryFn: () => api.get('/admin/support-tickets').then((r) => r.data.data),
    enabled: tab === 'support',
  });

  const { data: logsData } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => api.get('/admin/audit-logs').then((r) => r.data.data),
    enabled: tab === 'audit',
  });

  const sendNotifMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/notifications', payload),
    onSuccess: (res) => {
      toast.success(`Sent to ${res.data.data.sent_count} users`);
      setNotif({ target_role: '', title: '', body: '' });
    },
    onError: (e) => toast.error(e.response?.data?.error?.message || 'Failed'),
  });

  const reviewModMutation = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/admin/reviews/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries(['admin-reviews']),
  });

  const ticketMutation = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/admin/support-tickets/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries(['admin-tickets']);
      toast.success('Ticket status updated');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Operations & Moderation" subtitle="Reviews, notifications, support tickets, and audit logs" />

      <div className="flex gap-2 flex-wrap">
        {[
          { k: 'reviews', label: 'Reviews' },
          { k: 'notifications', label: 'Notifications' },
          { k: 'support', label: 'Support Tickets' },
          { k: 'audit', label: 'Audit Logs' },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
              tab === t.k ? 'bg-primary text-white border-primary' : 'border-border text-text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'reviews' && (
        <DataTable
          columns={[
            { key: 'store_name', label: 'Store' },
            { key: 'customer_name', label: 'Customer' },
            { key: 'overall_rating', label: 'Rating', render: (v) => `⭐ ${v}` },
            { key: 'comment', label: 'Comment', render: (v) => v || '—' },
            {
              key: 'status',
              label: 'Action',
              render: (v, r) => (
                <button
                  onClick={() => reviewModMutation.mutate({ id: r.review_id, status: v === 'visible' ? 'hidden' : 'visible' })}
                  className={`badge text-xs ${v === 'visible' ? 'badge-green' : 'badge-red'}`}
                >
                  {v === 'visible' ? 'Visible (Hide)' : 'Hidden (Restore)'}
                </button>
              ),
            },
          ]}
          rows={(reviewsData?.reviews || []).map((r) => ({ ...r, id: r.review_id }))}
          emptyMessage="No reviews found."
        />
      )}

      {tab === 'notifications' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendNotifMutation.mutate(notif);
          }}
          className="card p-5 max-w-lg space-y-3"
        >
          <h3 className="font-semibold text-text">Broadcast Notification</h3>
          <select value={notif.target_role} onChange={(e) => setNotif({ ...notif, target_role: e.target.value })} className="input">
            <option value="">All Active Users</option>
            <option value="customer">Customers</option>
            <option value="shopkeeper">Shopkeepers</option>
            <option value="delivery_partner">Delivery Partners</option>
          </select>
          <input required placeholder="Title" value={notif.title} onChange={(e) => setNotif({ ...notif, title: e.target.value })} className="input" />
          <textarea required placeholder="Message" value={notif.body} onChange={(e) => setNotif({ ...notif, body: e.target.value })} className="input" rows={3} />
          <button type="submit" className="btn-primary gap-2">
            <Send className="w-4 h-4" /> Send Notification
          </button>
        </form>
      )}

      {tab === 'support' && (
        <DataTable
          columns={[
            { key: 'complaint_id', label: 'ID', render: (v) => `#${v}` },
            { key: 'reporter_name', label: 'User' },
            { key: 'complaint_type', label: 'Type' },
            { key: 'description', label: 'Description' },
            {
              key: 'status',
              label: 'Status',
              render: (v, r) => (
                <select
                  value={v}
                  onChange={(e) => ticketMutation.mutate({ id: r.complaint_id, status: e.target.value })}
                  className="input py-1 px-2 text-xs max-w-[140px]"
                >
                  {['open', 'in_progress', 'resolved', 'closed'].map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              ),
            },
          ]}
          rows={(ticketsData?.tickets || []).map((t) => ({ ...t, id: t.complaint_id }))}
          emptyMessage="No support tickets."
        />
      )}

      {tab === 'audit' && (
        <DataTable
          columns={[
            { key: 'created_at', label: 'Time', render: (v) => new Date(v).toLocaleString('en-IN') },
            { key: 'actor_name', label: 'Admin', render: (v) => v || 'System' },
            { key: 'action', label: 'Action' },
            { key: 'target_table', label: 'Module' },
          ]}
          rows={(logsData?.logs || []).map((l) => ({ ...l, id: l.log_id }))}
          emptyMessage="No audit logs yet."
        />
      )}
    </div>
  );
}
