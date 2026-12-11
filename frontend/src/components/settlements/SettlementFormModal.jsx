import { useEffect, useState } from 'react';
import { DialogModal } from '../ui/DialogModal';
import { PAYMENT_METHODS } from '../../utils/format';

export function SettlementFormModal({
  open,
  onClose,
  onSubmit,
  members = [],
  currency = 'USD',
  preset = null,
}) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('completed');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    if (preset) {
      setFrom(String(preset.from || ''));
      setTo(String(preset.to || ''));
      setAmount(preset.amount ? String(preset.amount) : '');
      setStatus(preset.status || 'completed');
      setPaymentMethod(preset.paymentMethod || 'Bank Transfer');
      setNotes(preset.notes || '');
    } else {
      setFrom(String(members[0]?.user._id || ''));
      setTo(String(members[1]?.user._id || members[0]?.user._id || ''));
      setAmount('');
      setStatus('completed');
      setPaymentMethod('Bank Transfer');
      setNotes('');
    }
    setError('');
  }, [open, preset, members]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (from === to) {
      setError('Payer and recipient must be different members.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        from,
        to,
        amount: Number(amount),
        status,
        paymentMethod,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to record settlement');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogModal open={open} onClose={onClose} title="Record Settlement Payment" maxWidth="540px">
      <form className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="badge badge--negative" style={{ padding: '0.6rem 0.85rem', borderRadius: '8px' }}>
            {error}
          </div>
        )}

        <div className="form-row">
          <div className="field">
            <label htmlFor="settle-from" className="field__label">
              From (Payer)
            </label>
            <select
              id="settle-from"
              className="select"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              required
            >
              {members.map((m) => (
                <option key={m.user._id} value={m.user._id}>
                  {m.user.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="settle-to" className="field__label">
              To (Recipient)
            </label>
            <select
              id="settle-to"
              className="select"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              required
            >
              {members.map((m) => (
                <option key={m.user._id} value={m.user._id}>
                  {m.user.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="settle-amount" className="field__label">
              Amount ({currency})
            </label>
            <input
              id="settle-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              className="input tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="settle-method" className="field__label">
              Payment Method
            </label>
            <select
              id="settle-method"
              className="select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="settle-status" className="field__label">
            Settlement Status
          </label>
          <select
            id="settle-status"
            className="select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="completed">Completed (Paid & Confirmed — updates balances immediately)</option>
            <option value="pending">Pending (Payment Sent / Requested — awaiting confirmation)</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="settle-notes" className="field__label">
            Notes (Optional)
          </label>
          <input
            id="settle-notes"
            className="input"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Transaction reference or note"
          />
        </div>

        <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--emerald" disabled={submitting}>
            {submitting ? 'Saving...' : status === 'completed' ? 'Confirm Payment' : 'Create Pending Request'}
          </button>
        </div>
      </form>
    </DialogModal>
  );
}
