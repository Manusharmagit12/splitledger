import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Plus,
  Receipt,
  Settings,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatSignedCurrency } from '../utils/format';
import { StatCard } from '../components/ui/StatCard';
import { Avatar } from '../components/ui/Avatar';
import { ExpenseFormModal } from '../components/expenses/ExpenseFormModal';
import { ExpenseTable } from '../components/expenses/ExpenseTable';
import { GroupFormModal } from '../components/groups/GroupFormModal';
import { MemberManagerModal } from '../components/groups/MemberManagerModal';
import { SettlementFormModal } from '../components/settlements/SettlementFormModal';
import { SettlementsPanel } from '../components/settlements/SettlementsPanel';
import { MemberBalanceChart } from '../components/charts/MemberBalanceChart';
import { CategoryChart } from '../components/charts/CategoryChart';

export function GroupDetailPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();

  const [group, setGroup] = useState(null);
  const [myRole, setMyRole] = useState('member');
  const [summary, setSummary] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [settlements, setSettlements] = useState([]);
  const [activeTab, setActiveTab] = useState('expenses');

  const [filters, setFilters] = useState({
    search: '',
    category: 'ALL',
    paidBy: '',
    splitMethod: 'ALL',
    startDate: '',
    endDate: '',
    sortBy: 'date',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

  const [loadingGroup, setLoadingGroup] = useState(true);
  const [loadingExpenses, setLoadingExpenses] = useState(false);

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [editGroupOpen, setEditGroupOpen] = useState(false);
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [settlementPreset, setSettlementPreset] = useState(null);

  const loadGroupAndSettlements = useCallback(async () => {
    try {
      const [detailRes, settleRes] = await Promise.all([
        api.groups.get(groupId),
        api.settlements.listForGroup(groupId),
      ]);
      setGroup(detailRes.group);
      setMyRole(detailRes.myRole);
      setSummary(detailRes.summary);
      setSettlements(settleRes.settlements || []);
    } catch (err) {
      notify(err.message || 'Failed to load group details', 'error');
    } finally {
      setLoadingGroup(false);
    }
  }, [groupId, notify]);

  const loadExpenses = useCallback(async () => {
    setLoadingExpenses(true);
    try {
      const res = await api.expenses.list(groupId, filters);
      setExpenses(res.expenses || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      notify(err.message || 'Failed to load expenses', 'error');
    } finally {
      setLoadingExpenses(false);
    }
  }, [groupId, filters, notify]);

  useEffect(() => {
    loadGroupAndSettlements();
  }, [loadGroupAndSettlements]);

  useEffect(() => {
    const timer = setTimeout(loadExpenses, 150);
    return () => clearTimeout(timer);
  }, [loadExpenses]);

  const isAdmin = myRole === 'admin' || user?.role === 'admin';
  const currency = group?.currency || 'USD';

  const handleSaveExpense = async (payload) => {
    if (editingExpense) {
      const res = await api.expenses.update(groupId, editingExpense._id, payload);
      setSummary(res.summary);
      notify('Expense updated and balances recalculated!');
    } else {
      const res = await api.expenses.create(groupId, payload);
      setSummary(res.summary);
      notify('Expense added!');
    }
    setEditingExpense(null);
    loadExpenses();
  };

  const handleDeleteExpense = async (exp) => {
    if (!window.confirm(`Delete expense "${exp.title}"? Balances will recalculate automatically.`)) {
      return;
    }
    try {
      const res = await api.expenses.remove(groupId, exp._id);
      setSummary(res.summary);
      notify('Expense deleted');
      loadExpenses();
    } catch (err) {
      notify(err.message || 'Failed to delete expense', 'error');
    }
  };

  const handleUpdateGroup = async (payload) => {
    const res = await api.groups.update(groupId, payload);
    setGroup(res.group);
    setSummary(res.summary);
    notify('Group settings updated');
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm(`Permanently delete "${group?.name}" and all its expenses & settlements?`)) {
      return;
    }
    try {
      await api.groups.remove(groupId);
      notify('Group deleted');
      navigate('/groups');
    } catch (err) {
      notify(err.message || 'Failed to delete group', 'error');
    }
  };

  const handleAddMember = async (payload) => {
    const res = await api.groups.addMember(groupId, payload);
    setGroup(res.group);
    setSummary(res.summary);
    notify('Member added to group!');
  };

  const handleUpdateMemberRole = async (userId, payload) => {
    const res = await api.groups.updateMember(groupId, userId, payload);
    setGroup(res.group);
    setSummary(res.summary);
    notify('Member role updated');
  };

  const handleRemoveMember = async (userId) => {
    const res = await api.groups.removeMember(groupId, userId);
    setGroup(res.group);
    setSummary(res.summary);
    notify('Member removed');
  };

  const handleCreateSettlement = async (payload) => {
    const res = await api.settlements.create(groupId, payload);
    setSummary(res.summary);
    notify(payload.status === 'completed' ? 'Settlement recorded!' : 'Pending payment request created');
    const settleRes = await api.settlements.listForGroup(groupId);
    setSettlements(settleRes.settlements || []);
  };

  const handleUpdateSettlementStatus = async (settlementId, status) => {
    try {
      const res = await api.settlements.update(groupId, settlementId, { status });
      setSummary(res.summary);
      notify(`Settlement marked as ${status}`);
      const settleRes = await api.settlements.listForGroup(groupId);
      setSettlements(settleRes.settlements || []);
    } catch (err) {
      notify(err.message || 'Failed to update settlement', 'error');
    }
  };

  const handleDeleteSettlement = async (s) => {
    if (!window.confirm('Delete this settlement record?')) return;
    try {
      const res = await api.settlements.remove(groupId, s._id);
      setSummary(res.summary);
      notify('Settlement record deleted');
      const settleRes = await api.settlements.listForGroup(groupId);
      setSettlements(settleRes.settlements || []);
    } catch (err) {
      notify(err.message || 'Failed to delete settlement', 'error');
    }
  };

  if (loadingGroup) {
    return <div className="card">Loading group workspace...</div>;
  }

  if (!group) {
    return (
      <div className="card">
        <p>Group not found.</p>
        <Link to="/groups" className="btn btn--secondary" style={{ marginBlockStart: '1rem' }}>
          Back to Groups
        </Link>
      </div>
    );
  }

  const myStat = summary?.memberBalances?.find((m) => String(m.userId) === String(user?._id));

  return (
    <>
      <div>
        <Link to="/groups" className="btn btn--ghost btn--sm" style={{ marginBlockEnd: '0.5rem', paddingInlineStart: 0 }}>
          <ArrowLeft size={15} /> Back to Groups
        </Link>

        <div className="page-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h1 className="page-title">{group.name}</h1>
              <span className="badge badge--primary">{group.category}</span>
              <span className="badge badge--neutral">{currency}</span>
            </div>
            {group.description && <p className="page-subtitle">{group.description}</p>}
          </div>

          <div className="actions-row">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setMembersModalOpen(true)}
            >
              <Users size={16} />
              Members ({group.members?.length || 0})
            </button>
            <button
              type="button"
              className="btn btn--emerald"
              onClick={() => {
                setSettlementPreset(null);
                setSettlementModalOpen(true);
              }}
            >
              <ArrowLeftRight size={16} />
              Settle Up
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              <Plus size={16} />
              Add Expense
            </button>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total Group Spend"
          value={formatCurrency(summary?.totalSpent || 0, currency)}
          hint={`${summary?.expenseCount || 0} total expenses`}
          icon={Receipt}
          tone="primary"
        />
        <StatCard
          label="Your Net Balance"
          value={
            myStat?.netBalanceCents === 0
              ? 'Settled'
              : formatSignedCurrency(myStat?.netBalance || 0, currency)
          }
          hint={`You paid ${formatCurrency(myStat?.totalPaid || 0, currency)} · Share ${formatCurrency(
            myStat?.totalShare || 0,
            currency
          )}`}
          icon={BarChart3}
          tone={(myStat?.netBalanceCents || 0) >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          label="Outstanding to Settle"
          value={formatCurrency(summary?.outstandingDebt || 0, currency)}
          hint={`${summary?.suggestedSettlements?.length || 0} simplified transfer(s)`}
          icon={ArrowLeftRight}
          tone="amber"
        />
        <StatCard
          label="Pending Payments"
          value={String(summary?.pendingSettlementsCount || 0)}
          hint={`Total pending: ${formatCurrency(summary?.pendingSettlements || 0, currency)}`}
          icon={Users}
          tone="primary"
        />
      </div>

      <div className="tabs" role="tablist" aria-label="Group sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'expenses'}
          className={`tab-btn ${activeTab === 'expenses' ? 'tab-btn--active' : ''}`}
          onClick={() => setActiveTab('expenses')}
        >
          <Receipt size={15} /> Expenses ({summary?.expenseCount || 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'balances'}
          className={`tab-btn ${activeTab === 'balances' ? 'tab-btn--active' : ''}`}
          onClick={() => setActiveTab('balances')}
        >
          <BarChart3 size={15} /> Member Balances & Analytics
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settlements'}
          className={`tab-btn ${activeTab === 'settlements' ? 'tab-btn--active' : ''}`}
          onClick={() => setActiveTab('settlements')}
        >
          <ArrowLeftRight size={15} /> Settlements
          {(summary?.pendingSettlementsCount || 0) > 0 && (
            <span className="badge badge--warning">{summary.pendingSettlementsCount}</span>
          )}
        </button>
        {isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'settings'}
            className={`tab-btn ${activeTab === 'settings' ? 'tab-btn--active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={15} /> Admin Settings
          </button>
        )}
      </div>

      {activeTab === 'expenses' && (
        <div className="card">
          <ExpenseTable
            expenses={expenses}
            pagination={pagination}
            filters={filters}
            onFiltersChange={setFilters}
            members={group.members || []}
            currency={currency}
            currentUserId={user?._id}
            isAdmin={isAdmin}
            loading={loadingExpenses}
            onEdit={(exp) => {
              setEditingExpense(exp);
              setExpenseModalOpen(true);
            }}
            onDelete={handleDeleteExpense}
          />
        </div>
      )}

      {activeTab === 'balances' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card">
            <div className="card__header">
              <h2 className="card__title">Individual Member Contributions & Balances</h2>
            </div>
            <div className="table-wrapper">
              <table className="data-table data-table--responsive">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th style={{ textAlign: 'end' }}>Paid</th>
                    <th style={{ textAlign: 'end' }}>Share</th>
                    <th style={{ textAlign: 'end' }}>Settled Paid</th>
                    <th style={{ textAlign: 'end' }}>Settled Received</th>
                    <th style={{ textAlign: 'end' }}>Net Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.memberBalances || []).map((m) => (
                    <tr key={m.userId}>
                      <td data-label="Member">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <Avatar name={m.user?.name} color={m.user?.avatarColor} size={30} />
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              {m.user?.name}{' '}
                              {String(m.userId) === String(user?._id) && (
                                <span className="badge badge--neutral">You</span>
                              )}
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                              {m.role}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Paid" className="tabular-nums" style={{ textAlign: 'end' }}>
                        {formatCurrency(m.totalPaid, currency)}
                      </td>
                      <td data-label="Share" className="tabular-nums" style={{ textAlign: 'end' }}>
                        {formatCurrency(m.totalShare, currency)}
                      </td>
                      <td data-label="Settled Paid" className="tabular-nums" style={{ textAlign: 'end' }}>
                        {formatCurrency(m.settlementsPaid, currency)}
                      </td>
                      <td data-label="Settled Received" className="tabular-nums" style={{ textAlign: 'end' }}>
                        {formatCurrency(m.settlementsReceived, currency)}
                      </td>
                      <td
                        data-label="Net Balance"
                        className={`tabular-nums ${
                          m.netBalanceCents === 0
                            ? 'text-muted'
                            : m.netBalanceCents > 0
                            ? 'text-positive'
                            : 'text-negative'
                        }`}
                        style={{ textAlign: 'end', fontWeight: 800 }}
                      >
                        {m.netBalanceCents === 0
                          ? 'Settled'
                          : formatSignedCurrency(m.netBalance, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card__header">
                <h3 className="card__title">Balance Distribution</h3>
              </div>
              <MemberBalanceChart memberBalances={summary?.memberBalances || []} currency={currency} />
            </div>

            <div className="card">
              <div className="card__header">
                <h3 className="card__title">Category Breakdown</h3>
              </div>
              <CategoryChart data={summary?.categoryBreakdown || []} currency={currency} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settlements' && (
        <SettlementsPanel
          suggestedSettlements={summary?.suggestedSettlements || []}
          settlements={settlements}
          currency={currency}
          currentUserId={user?._id}
          isAdmin={isAdmin}
          onQuickSettle={(item, status) => {
            setSettlementPreset({
              from: item.from,
              to: item.to,
              amount: item.amount,
              status,
            });
            setSettlementModalOpen(true);
          }}
          onUpdateStatus={handleUpdateSettlementStatus}
          onDelete={handleDeleteSettlement}
        />
      )}

      {activeTab === 'settings' && isAdmin && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h2 className="card__title">Group Administration</h2>
            <p className="text-muted" style={{ fontSize: '0.88rem', marginBlockStart: '0.25rem' }}>
              Edit group settings, manage member permissions, or permanently remove this group.
            </p>
          </div>
          <div className="actions-row">
            <button type="button" className="btn btn--secondary" onClick={() => setEditGroupOpen(true)}>
              <Settings size={16} /> Edit Group Details
            </button>
            <button type="button" className="btn btn--secondary" onClick={() => setMembersModalOpen(true)}>
              <Users size={16} /> Manage Members & Roles
            </button>
            <button type="button" className="btn btn--danger" onClick={handleDeleteGroup}>
              <Trash2 size={16} /> Delete Group
            </button>
          </div>
        </div>
      )}

      <ExpenseFormModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSubmit={handleSaveExpense}
        members={group.members || []}
        currency={currency}
        currentUserId={user?._id}
        initialExpense={editingExpense}
      />

      <MemberManagerModal
        open={membersModalOpen}
        onClose={() => setMembersModalOpen(false)}
        group={group}
        memberBalances={summary?.memberBalances || []}
        isAdmin={isAdmin}
        onAddMember={handleAddMember}
        onUpdateRole={handleUpdateMemberRole}
        onRemoveMember={handleRemoveMember}
      />

      <GroupFormModal
        open={editGroupOpen}
        onClose={() => setEditGroupOpen(false)}
        onSubmit={handleUpdateGroup}
        initialGroup={group}
      />

      <SettlementFormModal
        open={settlementModalOpen}
        onClose={() => {
          setSettlementModalOpen(false);
          setSettlementPreset(null);
        }}
        onSubmit={handleCreateSettlement}
        members={group.members || []}
        currency={currency}
        preset={settlementPreset}
      />
    </>
  );
}
