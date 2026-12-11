import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate } from '../utils/format';
import { Avatar } from '../components/ui/Avatar';

export function SettlementsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [suggested, setSuggested] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.settlements.my(
        statusFilter !== 'ALL' ? { status: statusFilter } : undefined
      );
      setSuggested(res.suggestedSettlements || []);
      setSettlements(res.settlements || []);
    } catch (err) {
      notify(err.message || 'Failed to load settlements', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickRecord = async (item) => {
    try {
      await api.settlements.create(item.groupId, {
        from: item.from,
        to: item.to,
        amount: item.amount,
        status: 'completed',
        paymentMethod: 'Bank Transfer',
      });
      notify(`Settled ${formatCurrency(item.amount, item.currency)} in ${item.groupName}`);
      loadData();
    } catch (err) {
      notify(err.message || 'Could not record settlement', 'error');
    }
  };

  const handleStatusChange = async (s, nextStatus) => {
    try {
      await api.settlements.update(s.group._id, s._id, { status: nextStatus });
      notify(`Settlement marked as ${nextStatus}`);
      loadData();
    } catch (err) {
      notify(err.message || 'Could not update settlement', 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settlements & Pending Payments</h1>
          <p className="page-subtitle">
            Review suggested payouts across all your groups and confirm or cancel pending transfers.
          </p>
        </div>
      </div>

      {/* Outstanding Suggested Settlements Involving User */}
      <div className="card">
        <div className="card__header">
          <h2 className="card__title">Your Active Balances to Settle ({suggested.length})</h2>
        </div>

        {!loading && suggested.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--emerald)', fontWeight: 600 }}>
            <CheckCircle2 size={18} />
            <span>You have zero outstanding balances across all groups!</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {suggested.map((item, idx) => (
              <div
                key={`${item.groupId}-${item.from}-${item.to}-${idx}`}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-muted)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Avatar name={item.fromUser?.name} color={item.fromUser?.avatarColor} size={26} />
                    <strong>{String(item.from) === String(user?._id) ? 'You' : item.fromUser?.name}</strong>
                    <ArrowRight size={14} className="text-muted" />
                    <Avatar name={item.toUser?.name} color={item.toUser?.avatarColor} size={26} />
                    <strong>{String(item.to) === String(user?._id) ? 'You' : item.toUser?.name}</strong>
                    <span className={`badge ${item.direction === 'incoming' ? 'badge--positive' : 'badge--negative'}`}>
                      {item.direction === 'incoming' ? 'You receive' : 'You pay'}
                    </span>
                  </div>
                  <Link
                    to={`/groups/${item.groupId}`}
                    className="text-muted"
                    style={{ fontSize: '0.8rem', textDecoration: 'underline' }}
                  >
                    Group: {item.groupName}
                  </Link>
                </div>

                <div className="actions-row">
                  <span className="tabular-nums" style={{ fontWeight: 800, fontSize: '1.02rem' }}>
                    {formatCurrency(item.amount, item.currency)}
                  </span>
                  <button
                    type="button"
                    className="btn btn--emerald btn--sm"
                    onClick={() => handleQuickRecord(item)}
                  >
                    <Check size={14} />
                    Mark Settled
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recorded Settlements (Pending + History) */}
      <div className="card">
        <div className="card__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={18} className="text-muted" />
            <h2 className="card__title">Your Settlement Records</h2>
          </div>

          <select
            className="select"
            aria-label="Filter settlements by status"
            style={{ inlineSize: 'auto', minBlockSize: '36px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="pending">Pending Only</option>
            <option value="completed">Completed Only</option>
            <option value="cancelled">Cancelled Only</option>
          </select>
        </div>

        {settlements.length === 0 ? (
          <p className="text-muted" style={{ fontSize: '0.9rem' }}>
            No settlement records found for this filter.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table data-table--responsive">
              <thead>
                <tr>
                  <th>Group</th>
                  <th>Transfer</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'end' }}>Amount</th>
                  <th style={{ textAlign: 'end' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((s) => (
                  <tr key={s._id}>
                    <td data-label="Group">
                      <Link to={`/groups/${s.group?._id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                        {s.group?.name}
                      </Link>
                    </td>
                    <td data-label="Transfer">
                      <strong>{String(s.from?._id) === String(user?._id) ? 'You' : s.from?.name}</strong>
                      {' → '}
                      <strong>{String(s.to?._id) === String(user?._id) ? 'You' : s.to?.name}</strong>
                    </td>
                    <td data-label="Method">{s.paymentMethod}</td>
                    <td data-label="Status">
                      <span
                        className={`badge ${
                          s.status === 'completed'
                            ? 'badge--positive'
                            : s.status === 'pending'
                            ? 'badge--warning'
                            : 'badge--neutral'
                        }`}
                        style={{ textTransform: 'capitalize' }}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td data-label="Date">{formatDate(s.settledAt || s.createdAt)}</td>
                    <td data-label="Amount" className="tabular-nums" style={{ textAlign: 'end', fontWeight: 700 }}>
                      {formatCurrency(s.amount, s.currency)}
                    </td>
                    <td data-label="Actions" style={{ textAlign: 'end' }}>
                      {s.status === 'pending' ? (
                        <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn--emerald btn--sm"
                            onClick={() => handleStatusChange(s, 'completed')}
                          >
                            <Check size={14} /> Confirm
                          </button>
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => handleStatusChange(s, 'cancelled')}
                          >
                            <XCircle size={14} /> Cancel
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
