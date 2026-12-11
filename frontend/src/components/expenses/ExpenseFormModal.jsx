import { useEffect, useMemo, useState } from 'react';
import { DialogModal } from '../ui/DialogModal';
import { Avatar } from '../ui/Avatar';
import { EXPENSE_CATEGORIES, formatCurrency, toDateInputValue } from '../../utils/format';
import { previewSplits } from '../../utils/splitCalculator';

const SPLIT_TABS = [
  { id: 'equal', label: 'Equal' },
  { id: 'exact', label: 'Exact' },
  { id: 'percentage', label: 'Percentage (%)' },
  { id: 'shares', label: 'Shares' },
];

export function ExpenseFormModal({
  open,
  onClose,
  onSubmit,
  members = [],
  currency = 'USD',
  currentUserId,
  initialExpense = null,
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food & Dining');
  const [date, setDate] = useState(toDateInputValue());
  const [paidBy, setPaidBy] = useState('');
  const [notes, setNotes] = useState('');
  const [splitMethod, setSplitMethod] = useState('equal');
  const [participants, setParticipants] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    if (initialExpense) {
      setTitle(initialExpense.title || '');
      setAmount(String(initialExpense.amount ?? ''));
      setCategory(initialExpense.category || 'Other');
      setDate(toDateInputValue(initialExpense.date));
      setPaidBy(String(initialExpense.paidBy?._id || initialExpense.paidBy || ''));
      setNotes(initialExpense.notes || '');
      setSplitMethod(initialExpense.splitMethod || 'equal');

      const splitByMember = new Map(
        (initialExpense.splits || []).map((s) => [
          String(s.member?._id || s.member),
          s,
        ])
      );

      setParticipants(
        members.map((m) => {
          const u = m.user;
          const uid = String(u._id);
          const existing = splitByMember.get(uid);
          return {
            userId: uid,
            name: u.name,
            avatarColor: u.avatarColor,
            included: Boolean(existing),
            exactAmount: existing ? String(existing.amount ?? '') : '0',
            percentage: existing?.percentage !== undefined ? String(existing.percentage) : '0',
            shares: existing?.shares !== undefined ? String(existing.shares) : '1',
          };
        })
      );
    } else {
      const defaultPayer =
        members.find((m) => String(m.user._id) === String(currentUserId))?.user._id ||
        members[0]?.user._id ||
        '';
      const equalPct = members.length ? (100 / members.length).toFixed(2) : '0';

      setTitle('');
      setAmount('');
      setCategory('Food & Dining');
      setDate(toDateInputValue());
      setPaidBy(String(defaultPayer));
      setNotes('');
      setSplitMethod('equal');
      setParticipants(
        members.map((m) => ({
          userId: String(m.user._id),
          name: m.user.name,
          avatarColor: m.user.avatarColor,
          included: true,
          exactAmount: '',
          percentage: equalPct,
          shares: '1',
        }))
      );
    }
    setError('');
  }, [open, initialExpense, members, currentUserId]);

  const splitPreview = useMemo(
    () => previewSplits({ totalAmount: amount, splitMethod, participants }),
    [amount, splitMethod, participants]
  );

  const toggleParticipant = (userId) => {
    setParticipants((prev) =>
      prev.map((p) => (p.userId === userId ? { ...p, included: !p.included } : p))
    );
  };

  const updateParticipantField = (userId, field, value) => {
    setParticipants((prev) =>
      prev.map((p) => (p.userId === userId ? { ...p, [field]: value } : p))
    );
  };

  const distributeEquallyInCurrentMode = () => {
    const selected = participants.filter((p) => p.included);
    if (!selected.length) return;
    if (splitMethod === 'percentage') {
      const base = Math.floor((10000 / selected.length)) / 100;
      let remainder = Number((100 - base * selected.length).toFixed(2));
      setParticipants((prev) =>
        prev.map((p) => {
          if (!p.included) return { ...p, percentage: '0' };
          const extra = remainder > 0 ? 0.01 : 0;
          if (extra > 0) remainder = Number((remainder - 0.01).toFixed(2));
          return { ...p, percentage: (base + extra).toFixed(2) };
        })
      );
    } else if (splitMethod === 'exact' && Number(amount) > 0) {
      const totalCents = Math.round(Number(amount) * 100);
      const base = Math.floor(totalCents / selected.length);
      let rem = totalCents % selected.length;
      setParticipants((prev) =>
        prev.map((p) => {
          if (!p.included) return { ...p, exactAmount: '0' };
          const cents = base + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
          return { ...p, exactAmount: (cents / 100).toFixed(2) };
        })
      );
    } else if (splitMethod === 'shares') {
      setParticipants((prev) => prev.map((p) => ({ ...p, shares: p.included ? '1' : '0' })));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!splitPreview.isValid) {
      setError(splitPreview.error || 'Please check split values.');
      return;
    }

    const selected = participants.filter((p) => p.included);
    const splitsPayload = selected.map((p) => {
      if (splitMethod === 'equal') return { member: p.userId };
      if (splitMethod === 'exact') return { member: p.userId, amount: Number(p.exactAmount || 0) };
      if (splitMethod === 'percentage')
        return { member: p.userId, percentage: Number(p.percentage || 0) };
      return { member: p.userId, shares: Number(p.shares || 0) };
    });

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        amount: Number(amount),
        category,
        date,
        paidBy,
        notes: notes.trim(),
        splitMethod,
        splits: splitsPayload,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save expense');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title={initialExpense ? 'Edit Expense' : 'Add New Expense'}
      maxWidth="680px"
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="badge badge--negative" style={{ padding: '0.6rem 0.85rem', borderRadius: '8px' }}>
            {error}
          </div>
        )}

        <div className="form-row">
          <div className="field">
            <label htmlFor="exp-title" className="field__label">
              Expense Description
            </label>
            <input
              id="exp-title"
              className="input"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Dinner at Sushi Dai"
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="exp-amount" className="field__label">
              Total Amount ({currency})
            </label>
            <input
              id="exp-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              className="input tabular-nums"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="exp-paidby" className="field__label">
              Paid By
            </label>
            <select
              id="exp-paidby"
              className="select"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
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
            <label htmlFor="exp-category" className="field__label">
              Category
            </label>
            <select
              id="exp-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="exp-date" className="field__label">
              Date
            </label>
            <input
              id="exp-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="exp-notes" className="field__label">
              Notes (Optional)
            </label>
            <input
              id="exp-notes"
              className="input"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt ref or details"
            />
          </div>
        </div>

        <div className="field">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span className="field__label">Split Method</span>
            {splitMethod !== 'equal' && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={distributeEquallyInCurrentMode}
              >
                Auto-balance evenly
              </button>
            )}
          </div>

          <div className="tabs" role="tablist" aria-label="Split method">
            {SPLIT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={splitMethod === tab.id}
                className={`tab-btn ${splitMethod === tab.id ? 'tab-btn--active' : ''}`}
                onClick={() => setSplitMethod(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="split-list">
          {participants.map((p) => {
            const allocated = splitPreview.allocations.get(p.userId) ?? 0;
            return (
              <div key={p.userId} className="split-row">
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    cursor: 'pointer',
                    flex: 1,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={p.included}
                    onChange={() => toggleParticipant(p.userId)}
                    style={{ inlineSize: 18, blockSize: 18, accentColor: 'var(--primary)' }}
                  />
                  <Avatar name={p.name} color={p.avatarColor} size={28} />
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{p.name}</span>
                </label>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  {p.included && splitMethod === 'exact' && (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      aria-label={`Exact amount for ${p.name}`}
                      className="input tabular-nums"
                      style={{ inlineSize: '110px', minBlockSize: '34px' }}
                      value={p.exactAmount}
                      onChange={(e) => updateParticipantField(p.userId, 'exactAmount', e.target.value)}
                      placeholder="0.00"
                    />
                  )}
                  {p.included && splitMethod === 'percentage' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        aria-label={`Percentage for ${p.name}`}
                        className="input tabular-nums"
                        style={{ inlineSize: '88px', minBlockSize: '34px' }}
                        value={p.percentage}
                        onChange={(e) => updateParticipantField(p.userId, 'percentage', e.target.value)}
                      />
                      <span className="text-muted">%</span>
                    </div>
                  )}
                  {p.included && splitMethod === 'shares' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        aria-label={`Shares for ${p.name}`}
                        className="input tabular-nums"
                        style={{ inlineSize: '76px', minBlockSize: '34px' }}
                        value={p.shares}
                        onChange={(e) => updateParticipantField(p.userId, 'shares', e.target.value)}
                      />
                      <span className="text-muted" style={{ fontSize: '0.8rem' }}>sh</span>
                    </div>
                  )}

                  <span
                    className="tabular-nums"
                    style={{
                      minInlineSize: '82px',
                      textAlign: 'end',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      color: p.included ? 'var(--text)' : 'var(--text-muted)',
                    }}
                  >
                    {p.included ? formatCurrency(allocated, currency) : '—'}
                  </span>
                </div>
              </div>
            );
          })}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingInline: '0.35rem',
              paddingBlockStart: '0.3rem',
              fontSize: '0.82rem',
            }}
          >
            <span className={splitPreview.isValid ? 'text-positive' : 'text-negative'} style={{ fontWeight: 600 }}>
              {splitPreview.isValid ? splitPreview.summaryText : splitPreview.error}
            </span>
          </div>
        </div>

        <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialExpense ? 'Update Expense' : 'Add Expense'}
          </button>
        </div>
      </form>
    </DialogModal>
  );
}
