import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Clock,
  FolderKanban,
  Plus,
  RefreshCw,
  Scale,
  Wallet,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatSignedCurrency } from '../utils/format';
import { StatCard } from '../components/ui/StatCard';
import { EmptyState } from '../components/ui/EmptyState';
import { CategoryChart } from '../components/charts/CategoryChart';
import { MonthlyTrendChart } from '../components/charts/MonthlyTrendChart';
import { GroupFormModal } from '../components/groups/GroupFormModal';
import { Avatar } from '../components/ui/Avatar';

export function DashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  const loadDashboard = useCallback(async (refresh = false) => {
    setLoading(true);
    try {
      const res = await api.dashboard.get(refresh);
      setData(res);
    } catch (err) {
      notify(err.message || 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const handleCreateGroup = async (payload) => {
    await api.groups.create(payload);
    notify('Group created!');
    loadDashboard(true);
  };

  const currency = user?.defaultCurrency || 'USD';
  const overview = data?.overview || {
    groupCount: 0,
    expenseCount: 0,
    totalGroupSpend: 0,
    totalPaid: 0,
    totalShare: 0,
    totalOwedToMe: 0,
    totalIOwe: 0,
    netBalance: 0,
    netBalanceCents: 0,
    pendingSettlementsCount: 0,
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Financial Overview</h1>
          <p className="page-subtitle">
            Welcome back, {user?.name}. Track group spending, individual shares, and pending settlements.
          </p>
        </div>
        <div className="actions-row">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => loadDashboard(true)}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setShowCreateGroup(true)}>
            <Plus size={16} />
            New Group
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Net Balance"
          value={formatSignedCurrency(overview.netBalance, currency)}
          hint={
            overview.netBalanceCents > 0
              ? 'Overall, others owe you'
              : overview.netBalanceCents < 0
              ? 'Overall, you owe others'
              : 'All settled across groups'
          }
          icon={Scale}
          tone={overview.netBalanceCents >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          label="You Are Owed"
          value={formatCurrency(overview.totalOwedToMe, currency)}
          hint={`Across ${overview.groupCount} active groups`}
          icon={ArrowDownLeft}
          tone="emerald"
        />
        <StatCard
          label="You Owe"
          value={formatCurrency(overview.totalIOwe, currency)}
          hint={`${overview.pendingSettlementsCount} pending requests`}
          icon={ArrowUpRight}
          tone="rose"
        />
        <StatCard
          label="Your Paid vs Share"
          value={formatCurrency(overview.totalPaid, currency)}
          hint={`Your total share: ${formatCurrency(overview.totalShare, currency)}`}
          icon={Wallet}
          tone="primary"
        />
      </div>

      {!loading && data?.groups?.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="Create your first expense group"
          description="Organize trips, shared apartments, or group outings. Add members and split bills in seconds."
          action={
            <button type="button" className="btn btn--primary" onClick={() => setShowCreateGroup(true)}>
              <Plus size={16} />
              Create First Group
            </button>
          }
        />
      ) : (
        <>
          <div className="grid-2">
            <div className="card">
              <div className="card__header">
                <h2 className="card__title">Spending by Category</h2>
                <span className="badge badge--neutral">{overview.expenseCount} expenses</span>
              </div>
              <CategoryChart data={data?.categoryBreakdown || []} currency={currency} />
            </div>

            <div className="card">
              <div className="card__header">
                <h2 className="card__title">Monthly Spending Trend</h2>
                <span className="tabular-nums text-muted" style={{ fontSize: '0.84rem' }}>
                  Total: {formatCurrency(overview.totalGroupSpend, currency)}
                </span>
              </div>
              <MonthlyTrendChart data={data?.monthlyTrend || []} currency={currency} />
            </div>
          </div>

          <div className="grid-2">
            {/* Group-wise summary */}
            <div className="card">
              <div className="card__header">
                <h2 className="card__title">Group-wise Balances</h2>
                <Link to="/groups" className="btn btn--ghost btn--sm">
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {(data?.groups || []).map((g) => (
                  <Link
                    key={g._id}
                    to={`/groups/${g._id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '10px',
                      border: '1px solid var(--border)',
                      transition: 'background-color 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{g.name}</div>
                      <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                        {g.memberCount} members · Spent {formatCurrency(g.totalSpent, g.currency)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div
                        className={`tabular-nums ${
                          g.myNetBalanceCents === 0
                            ? 'text-muted'
                            : g.myNetBalanceCents > 0
                            ? 'text-positive'
                            : 'text-negative'
                        }`}
                        style={{ fontWeight: 700 }}
                      >
                        {g.myNetBalanceCents === 0
                          ? 'Settled'
                          : formatSignedCurrency(g.myNetBalance, g.currency)}
                      </div>
                      {g.pendingSettlementsCount > 0 && (
                        <span className="badge badge--warning" style={{ marginBlockStart: '0.2rem' }}>
                          {g.pendingSettlementsCount} pending
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Recent Expenses & Pending Settlements */}
            <div className="card">
              <div className="card__header">
                <h2 className="card__title">Recent Group Activity</h2>
                <Link to="/settlements" className="btn btn--ghost btn--sm">
                  Settlements <ArrowRight size={14} />
                </Link>
              </div>

              {(data?.pendingSettlements || []).length > 0 && (
                <div
                  style={{
                    marginBlockEnd: '1rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '10px',
                    background: 'var(--amber-soft)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.86rem' }}>
                    <Clock size={16} />
                    <span>
                      You have <strong>{data.pendingSettlements.length}</strong> pending settlement(s).
                    </span>
                  </div>
                  <Link to="/settlements" className="btn btn--secondary btn--sm">
                    Review
                  </Link>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {(data?.recentExpenses || []).length === 0 ? (
                  <p className="text-muted" style={{ fontSize: '0.9rem' }}>
                    No recent expenses yet.
                  </p>
                ) : (
                  data.recentExpenses.map((exp) => (
                    <Link
                      key={exp._id}
                      to={`/groups/${exp.group?._id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        padding: '0.65rem 0.25rem',
                        borderBlockEnd: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minInlineSize: 0 }}>
                        <Avatar
                          name={exp.paidBy?.name}
                          color={exp.paidBy?.avatarColor}
                          size={32}
                        />
                        <div style={{ minInlineSize: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {exp.title}
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                            {exp.group?.name} · Paid by {exp.paidBy?.name} · {formatDate(exp.date)}
                          </div>
                        </div>
                      </div>
                      <span className="tabular-nums" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatCurrency(exp.amount, exp.currency)}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <GroupFormModal
        open={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        onSubmit={handleCreateGroup}
      />
    </>
  );
}
