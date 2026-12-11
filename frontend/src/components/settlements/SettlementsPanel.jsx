import { ArrowRight, Check, CheckCircle2, Clock, Trash2, XCircle } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { formatCurrency, formatDate } from '../../utils/format';

export function SettlementsPanel({
  suggestedSettlements = [],
  settlements = [],
  currency = 'USD',
  currentUserId,
  isAdmin,
  onQuickSettle,
  onUpdateStatus,
  onDelete,
}) {
  const pending = settlements.filter((s) => s.status === 'pending');
  const history = settlements.filter((s) => s.status !== 'pending');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Optimal Suggested Transfers */}
      <div className="card">
        <div className="card__header">
          <div>
            <h3 className="card__title">Recommended Settlements (Simplified Debts)</h3>
            <p className="text-muted" style={{ fontSize: '0.84rem' }}>
              Minimum transfers needed to clear all outstanding group balances
            </p>
          </div>
        </div>

        {suggestedSettlements.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--emerald)', fontWeight: 600 }}>
            <CheckCircle2 size={18} />
            <span>Everyone in this group is completely settled up!</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {suggestedSettlements.map((item, idx) => (
              <div
                key={`${item.from}-${item.to}-${idx}`}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.8rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-muted)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <Avatar name={item.fromUser?.name} color={item.fromUser?.avatarColor} size={30} />
                  <strong>
                    {String(item.from) === String(currentUserId) ? 'You' : item.fromUser?.name}
                  </strong>
                  <ArrowRight size={15} className="text-muted" />
                  <Avatar name={item.toUser?.name} color={item.toUser?.avatarColor} size={30} />
                  <strong>
                    {String(item.to) === String(currentUserId) ? 'You' : item.toUser?.name}
                  </strong>
                </div>

                <div className="actions-row">
                  <span className="tabular-nums" style={{ fontWeight: 800, fontSize: '1rem' }}>
                    {formatCurrency(item.amount, currency)}
                  </span>
                  <button
                    type="button"
                    className="btn btn--emerald btn--sm"
                    onClick={() => onQuickSettle(item, 'completed')}
                  >
                    Settle Now
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onQuickSettle(item, 'pending')}
                  >
                    Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Settlements */}
      <div className="card">
        <div className="card__header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={18} className="text-muted" />
            <h3 className="card__title">Pending Payment Requests ({pending.length})</h3>
          </div>
        </div>

        {pending.length === 0 ? (
          <p className="text-muted" style={{ fontSize: '0.9rem' }}>
            No pending payment confirmations right now.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {pending.map((s) => {
              const canManage =
                isAdmin ||
                String(s.from?._id) === String(currentUserId) ||
                String(s.to?._id) === String(currentUserId);
              return (
                <div
                  key={s._id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.8rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <strong>{s.from?.name}</strong>
                      <ArrowRight size={14} className="text-muted" />
                      <strong>{s.to?.name}</strong>
                      <span className="badge badge--warning">Pending</span>
                      <span className="badge badge--neutral">{s.paymentMethod}</span>
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                      Created {formatDate(s.createdAt)}
                      {s.notes ? ` · ${s.notes}` : ''}
                    </div>
                  </div>

                  <div className="actions-row">
                    <span className="tabular-nums" style={{ fontWeight: 700 }}>
                      {formatCurrency(s.amount, currency)}
                    </span>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          className="btn btn--emerald btn--sm"
                          onClick={() => onUpdateStatus(s._id, 'completed')}
                        >
                          <Check size={14} />
                          Mark Completed
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => onUpdateStatus(s._id, 'cancelled')}
                        >
                          <XCircle size={14} />
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Completed & Cancelled Settlement History */}
      <div className="card">
        <div className="card__header">
          <h3 className="card__title">Settlement History ({history.length})</h3>
        </div>

        {history.length === 0 ? (
          <p className="text-muted" style={{ fontSize: '0.9rem' }}>
            No completed settlements recorded yet.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table data-table--responsive">
              <thead>
                <tr>
                  <th>Transfer</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'end' }}>Amount</th>
                  <th style={{ textAlign: 'end' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((s) => {
                  const canDelete =
                    isAdmin ||
                    String(s.from?._id) === String(currentUserId) ||
                    String(s.to?._id) === String(currentUserId);
                  return (
                    <tr key={s._id}>
                      <td data-label="Transfer">
                        <strong>{s.from?.name}</strong> → <strong>{s.to?.name}</strong>
                        {s.notes && (
                          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                            {s.notes}
                          </div>
                        )}
                      </td>
                      <td data-label="Method">{s.paymentMethod}</td>
                      <td data-label="Status">
                        <span
                          className={`badge ${
                            s.status === 'completed' ? 'badge--positive' : 'badge--neutral'
                          }`}
                          style={{ textTransform: 'capitalize' }}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td data-label="Date">{formatDate(s.settledAt || s.updatedAt)}</td>
                      <td data-label="Amount" className="tabular-nums" style={{ textAlign: 'end', fontWeight: 700 }}>
                        {formatCurrency(s.amount, currency)}
                      </td>
                      <td data-label="Action" style={{ textAlign: 'end' }}>
                        {canDelete && (
                          <button
                            type="button"
                            className="btn btn--ghost btn--icon"
                            onClick={() => onDelete(s)}
                            title="Delete settlement record"
                            aria-label="Delete settlement record"
                          >
                            <Trash2 size={15} className="text-negative" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
