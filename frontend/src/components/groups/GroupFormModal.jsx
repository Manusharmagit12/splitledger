import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { DialogModal } from '../ui/DialogModal';
import { CURRENCIES, GROUP_CATEGORIES } from '../../utils/format';

export function GroupFormModal({ open, onClose, onSubmit, initialGroup = null }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Trip');
  const [currency, setCurrency] = useState('USD');
  const [members, setMembers] = useState([]);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (initialGroup) {
        setName(initialGroup.name || '');
        setDescription(initialGroup.description || '');
        setCategory(initialGroup.category || 'Other');
        setCurrency(initialGroup.currency || 'USD');
        setMembers([]);
      } else {
        setName('');
        setDescription('');
        setCategory('Trip');
        setCurrency('USD');
        setMembers([]);
      }
      setMemberEmail('');
      setMemberName('');
      setError('');
    }
  }, [open, initialGroup]);

  const addDraftMember = () => {
    const email = memberEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Enter a valid email address for the member.');
      return;
    }
    if (members.some((m) => m.email === email)) {
      setError('Member already added to list.');
      return;
    }
    setMembers((prev) => [...prev, { email, name: memberName.trim() || undefined, role: 'member' }]);
    setMemberEmail('');
    setMemberName('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        category,
        currency,
        ...(initialGroup ? {} : { members }),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save group');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title={initialGroup ? 'Edit Group Settings' : 'Create New Group'}
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="badge badge--negative" style={{ padding: '0.6rem 0.8rem', borderRadius: '8px' }}>
            {error}
          </div>
        )}

        <div className="field">
          <label htmlFor="group-name" className="field__label">
            Group Name
          </label>
          <input
            id="group-name"
            className="input"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Lisbon Summer Trip or Apartment 5A"
            autoFocus
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="group-category" className="field__label">
              Category
            </label>
            <select
              id="group-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {GROUP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="group-currency" className="field__label">
              Currency
            </label>
            <select
              id="group-currency"
              className="select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="group-desc" className="field__label">
            Description (Optional)
          </label>
          <textarea
            id="group-desc"
            className="textarea"
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What expenses will this group track?"
          />
        </div>

        {!initialGroup && (
          <fieldset
            style={{
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '0.9rem',
              margin: 0,
            }}
          >
            <legend style={{ fontSize: '0.84rem', fontWeight: 700, paddingInline: '0.35rem' }}>
              Invite Members (Optional — you can also add members later)
            </legend>
            <div className="form-row" style={{ marginBlockEnd: '0.6rem' }}>
              <div className="field">
                <label htmlFor="draft-member-name" className="field__label">
                  Name
                </label>
                <input
                  id="draft-member-name"
                  className="input"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Sam Rivera"
                />
              </div>
              <div className="field">
                <label htmlFor="draft-member-email" className="field__label">
                  Email
                </label>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    id="draft-member-email"
                    type="email"
                    className="input"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="sam@example.com"
                  />
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={addDraftMember}
                    title="Add member to list"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>

            {members.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {members.map((m) => (
                  <span key={m.email} className="badge badge--primary" style={{ gap: '0.45rem' }}>
                    {m.name ? `${m.name} (${m.email})` : m.email}
                    <button
                      type="button"
                      onClick={() => setMembers((prev) => prev.filter((x) => x.email !== m.email))}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'inherit',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        padding: 0,
                      }}
                      aria-label={`Remove ${m.email}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </fieldset>
        )}

        <div className="actions-row" style={{ justifyContent: 'flex-end', marginBlockStart: '0.35rem' }}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialGroup ? 'Save Changes' : 'Create Group'}
          </button>
        </div>
      </form>
    </DialogModal>
  );
}
