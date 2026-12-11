import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FolderKanban, Plus, Search, Users } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatSignedCurrency } from '../utils/format';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { GroupFormModal } from '../components/groups/GroupFormModal';

export function GroupsPage() {
  const { notify } = useToast();
  const [groups, setGroups] = useState([]);
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.groups.list({
        search: search.trim() || undefined,
        includeArchived: includeArchived ? 'true' : 'false',
      });
      setGroups(res.groups || []);
    } catch (err) {
      notify(err.message || 'Failed to load groups', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, includeArchived, notify]);

  useEffect(() => {
    const timer = setTimeout(loadGroups, 180);
    return () => clearTimeout(timer);
  }, [loadGroups]);

  const handleCreate = async (payload) => {
    await api.groups.create(payload);
    notify('Group created successfully!');
    loadGroups();
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Expense Groups</h1>
          <p className="page-subtitle">
            Manage shared groups, organize members, and jump into expense ledgers.
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} />
          Create Group
        </button>
      </div>

      <div className="card" style={{ padding: '0.9rem 1rem' }}>
        <div className="filter-bar">
          <div className="filter-bar__search">
            <Search size={16} className="filter-bar__search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              aria-label="Search groups"
              placeholder="Search groups by name, category, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              style={{ inlineSize: 17, blockSize: 17, accentColor: 'var(--primary)' }}
            />
            Show archived
          </label>
        </div>
      </div>

      {!loading && groups.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No groups found"
          description="Create a group for your trip, household, or project to start splitting expenses."
          action={
            <button type="button" className="btn btn--primary" onClick={() => setShowCreate(true)}>
              <Plus size={16} />
              Create Group
            </button>
          }
        />
      ) : (
        <div className="grid-3">
          {groups.map((g) => {
            const s = g.summary || {};
            return (
              <Link
                key={g._id}
                to={`/groups/${g._id}`}
                className="card card--interactive"
                style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{g.name}</h2>
                      {g.isArchived && <span className="badge badge--neutral">Archived</span>}
                    </div>
                    <p className="text-muted" style={{ fontSize: '0.83rem', marginBlockStart: '0.2rem' }}>
                      {g.description || `${g.category} group`}
                    </p>
                  </div>
                  <span className="badge badge--primary">{g.category}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    {(g.members || []).slice(0, 4).map((m, idx) => (
                      <div key={m.user?._id || idx} style={{ marginInlineStart: idx === 0 ? 0 : '-8px' }}>
                        <Avatar name={m.user?.name} color={m.user?.avatarColor} size={28} />
                      </div>
                    ))}
                    {g.members?.length > 4 && (
                      <span className="text-muted" style={{ fontSize: '0.78rem', marginInlineStart: '0.4rem' }}>
                        +{g.members.length - 4}
                      </span>
                    )}
                  </div>
                  <span className="text-muted" style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Users size={14} /> {g.members?.length || 0}
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.5rem',
                    paddingBlockStart: '0.8rem',
                    borderBlockStart: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>Total Group Spend</div>
                    <div className="tabular-nums" style={{ fontWeight: 700 }}>
                      {formatCurrency(s.totalSpent || 0, g.currency)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>Your Net Balance</div>
                    <div
                      className={`tabular-nums ${
                        s.myNetBalanceCents === 0
                          ? 'text-muted'
                          : s.myNetBalanceCents > 0
                          ? 'text-positive'
                          : 'text-negative'
                      }`}
                      style={{ fontWeight: 700 }}
                    >
                      {s.myNetBalanceCents === 0
                        ? 'Settled'
                        : formatSignedCurrency(s.myNetBalance || 0, g.currency)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
                  <span className="text-muted">{s.expenseCount || 0} expenses · {g.myRole}</span>
                  <span style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    Open ledger <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <GroupFormModal open={showCreate} onClose={() => setShowCreate(false)} onSubmit={handleCreate} />
    </>
  );
}
