import { useEffect, useState } from 'react';
import { Shield, Trash2, UserPlus } from 'lucide-react';
import { DialogModal } from '../ui/DialogModal';
import { Avatar } from '../ui/Avatar';
import { api } from '../../api/client';
import { formatSignedCurrency } from '../../utils/format';

export function MemberManagerModal({
  open,
  onClose,
  group,
  memberBalances = [],
  isAdmin,
  onAddMember,
  onUpdateRole,
  onRemoveMember,
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [searchResults, setSearchResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setName('');
      setEmail('');
      setRole('member');
      setSearchResults([]);
      setError('');
    }
  }, [open]);

  useEffect(() => {
    const q = email.trim();
    if (!open || q.length < 2) {
      setSearchResults([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.auth.searchUsers(q);
        const existingIds = new Set(
          (group?.members || []).map((m) => String(m.user?._id || m.user))
        );
        setSearchResults((res.users || []).filter((u) => !existingIds.has(String(u._id))));
      } catch {
        setSearchResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [email, open, group]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onAddMember({
        email: email.trim(),
        name: name.trim() || undefined,
        role,
      });
      setName('');
      setEmail('');
      setSearchResults([]);
    } catch (err) {
      setError(err.message || 'Could not add member');
    } finally {
      setBusy(false);
    }
  };

  const handlePickExisting = async (u) => {
    setError('');
    setBusy(true);
    try {
      await onAddMember({ userId: u._id, role });
      setEmail('');
      setName('');
      setSearchResults([]);
    } catch (err) {
      setError(err.message || 'Could not add member');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleToggle = async (member) => {
    setError('');
    try {
      const nextRole = member.role === 'admin' ? 'member' : 'admin';
      await onUpdateRole(member.user._id, { role: nextRole });
    } catch (err) {
      setError(err.message || 'Could not update role');
    }
  };

  const handleRemove = async (member) => {
    setError('');
    try {
      await onRemoveMember(member.user._id);
    } catch (err) {
      setError(err.message || 'Could not remove member');
    }
  };

  const balanceLookup = new Map(memberBalances.map((b) => [String(b.userId), b]));

  return (
    <DialogModal open={open} onClose={onClose} title="Group Members & Roles" maxWidth="660px">
      <div className="form-stack">
        {error && (
          <div className="badge badge--negative" style={{ padding: '0.6rem 0.85rem', borderRadius: '8px' }}>
            {error}
          </div>
        )}

        {isAdmin && (
          <form
            onSubmit={handleAdd}
            className="card"
            style={{ background: 'var(--surface-muted)', padding: '1rem' }}
          >
            <h3 style={{ fontSize: '0.94rem', marginBlockEnd: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <UserPlus size={16} />
              Add or Invite Member
            </h3>
            <div className="form-row">
              <div className="field">
                <label htmlFor="member-email" className="field__label">
                  Email Address
                </label>
                <input
                  id="member-email"
                  type="email"
                  required
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="friend@example.com"
                />
              </div>
              <div className="field">
                <label htmlFor="member-name" className="field__label">
                  Name (if new user)
                </label>
                <input
                  id="member-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Doe"
                />
              </div>
            </div>

            {searchResults.length > 0 && (
              <div style={{ marginBlockStart: '0.6rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {searchResults.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => handlePickExisting(u)}
                    disabled={busy}
                  >
                    + {u.name} ({u.email})
                  </button>
                ))}
              </div>
            )}

            <div className="actions-row" style={{ justifyContent: 'space-between', marginBlockStart: '0.8rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label htmlFor="member-role" className="field__label">
                  Role:
                </label>
                <select
                  id="member-role"
                  className="select"
                  style={{ inlineSize: 'auto', minBlockSize: '34px' }}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <button type="submit" className="btn btn--primary btn--sm" disabled={busy}>
                <UserPlus size={15} />
                {busy ? 'Adding...' : 'Add Member'}
              </button>
            </div>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {(group?.members || []).map((m) => {
            const u = m.user;
            const bal = balanceLookup.get(String(u?._id));
            return (
              <div
                key={u?._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.7rem 0.85rem',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minInlineSize: 0 }}>
                  <Avatar name={u?.name} color={u?.avatarColor} size={36} />
                  <div style={{ minInlineSize: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span>{u?.name}</span>
                      <span className={`badge ${m.role === 'admin' ? 'badge--primary' : 'badge--neutral'}`}>
                        {m.role}
                      </span>
                      {u?.status === 'invited' && <span className="badge badge--warning">invited</span>}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                      {u?.email}
                      {bal && (
                        <>
                          {' · '}
                          <span className="tabular-nums">
                            Balance: {formatSignedCurrency(bal.netBalance, group.currency)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="actions-row">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleRoleToggle(m)}
                      title={m.role === 'admin' ? 'Demote to member' : 'Promote to admin'}
                    >
                      <Shield size={14} />
                      {m.role === 'admin' ? 'Demote' : 'Make Admin'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--icon"
                      onClick={() => handleRemove(m)}
                      title="Remove member"
                      aria-label={`Remove ${u?.name}`}
                    >
                      <Trash2 size={16} className="text-negative" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </DialogModal>
  );
}
