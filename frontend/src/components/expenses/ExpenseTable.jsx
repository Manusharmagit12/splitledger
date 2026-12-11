import { Edit3, Search, Trash2, FilterX } from 'lucide-react';
import { EXPENSE_CATEGORIES, formatCurrency, formatDate } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import { Pagination } from '../ui/Pagination';

export function ExpenseTable({
  expenses = [],
  pagination = { page: 1, totalPages: 1, total: 0 },
  filters,
  onFiltersChange,
  members = [],
  currency = 'USD',
  currentUserId,
  isAdmin,
  onEdit,
  onDelete,
  loading,
}) {
  const updateFilter = (patch) => {
    onFiltersChange({ ...filters, ...patch, page: 1 });
  };

  const resetFilters = () => {
    onFiltersChange({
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
  };

  const hasActiveFilters =
    filters.search ||
    filters.category !== 'ALL' ||
    filters.paidBy ||
    filters.splitMethod !== 'ALL' ||
    filters.startDate ||
    filters.endDate;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <search>
        <div className="filter-bar">
          <div className="filter-bar__search">
            <Search size={16} className="filter-bar__search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              aria-label="Search expenses"
              placeholder="Search title, notes, category..."
              value={filters.search}
              onChange={(e) => updateFilter({ search: e.target.value })}
            />
          </div>

          <select
            className="select"
            aria-label="Filter by category"
            style={{ inlineSize: 'auto', minInlineSize: '150px' }}
            value={filters.category}
            onChange={(e) => updateFilter({ category: e.target.value })}
          >
            <option value="ALL">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            className="select"
            aria-label="Filter by payer"
            style={{ inlineSize: 'auto', minInlineSize: '140px' }}
            value={filters.paidBy}
            onChange={(e) => updateFilter({ paidBy: e.target.value })}
          >
            <option value="">All Payers</option>
            {members.map((m) => (
              <option key={m.user._id} value={m.user._id}>
                Paid by {m.user.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            aria-label="Filter by split method"
            style={{ inlineSize: 'auto', minInlineSize: '130px' }}
            value={filters.splitMethod}
            onChange={(e) => updateFilter({ splitMethod: e.target.value })}
          >
            <option value="ALL">All Splits</option>
            <option value="equal">Equal</option>
            <option value="exact">Exact</option>
            <option value="percentage">Percentage</option>
            <option value="shares">Shares</option>
          </select>

          <select
            className="select"
            aria-label="Sort expenses"
            style={{ inlineSize: 'auto', minInlineSize: '145px' }}
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':');
              updateFilter({ sortBy, sortOrder });
            }}
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="amountCents:desc">Highest amount</option>
            <option value="amountCents:asc">Lowest amount</option>
          </select>

          {hasActiveFilters && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={resetFilters}>
              <FilterX size={15} />
              Clear
            </button>
          )}
        </div>
      </search>

      <div
        tabIndex={0}
        role="region"
        aria-label="Group expenses list"
        className="table-wrapper"
        style={{ opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}
      >
        <table className="data-table data-table--responsive">
          <thead>
            <tr>
              <th>Expense</th>
              <th>Date</th>
              <th>Paid By</th>
              <th>Split</th>
              <th>Your Share</th>
              <th style={{ textAlign: 'end' }}>Amount</th>
              <th style={{ textAlign: 'end' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {expenses.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '2.25rem 1rem' }} className="text-muted">
                  No expenses match your filters.
                </td>
              </tr>
            ) : (
              expenses.map((exp) => {
                const payer = exp.paidBy;
                const mySplit = (exp.splits || []).find(
                  (s) => String(s.member?._id || s.member) === String(currentUserId)
                );
                const canModify =
                  isAdmin ||
                  String(exp.createdBy?._id || exp.createdBy) === String(currentUserId) ||
                  String(payer?._id || payer) === String(currentUserId);

                return (
                  <tr key={exp._id}>
                    <td data-label="Expense">
                      <div style={{ fontWeight: 600 }}>{exp.title}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBlockStart: '0.2rem' }}>
                        <span className="badge badge--neutral">{exp.category}</span>
                        {exp.notes && (
                          <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                            {exp.notes}
                          </span>
                        )}
                      </div>
                    </td>
                    <td data-label="Date" style={{ whiteSpace: 'nowrap' }}>
                      {formatDate(exp.date)}
                    </td>
                    <td data-label="Paid By">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Avatar name={payer?.name} color={payer?.avatarColor} size={26} />
                        <span style={{ fontWeight: 500 }}>
                          {String(payer?._id) === String(currentUserId) ? 'You' : payer?.name}
                        </span>
                      </div>
                    </td>
                    <td data-label="Split">
                      <span className="badge badge--primary" style={{ textTransform: 'capitalize' }}>
                        {exp.splitMethod} ({exp.splits?.length || 0})
                      </span>
                    </td>
                    <td data-label="Your Share" className="tabular-nums">
                      {mySplit ? (
                        <span style={{ fontWeight: 600 }}>
                          {formatCurrency(mySplit.amount, currency)}
                        </span>
                      ) : (
                        <span className="text-muted">Not involved</span>
                      )}
                    </td>
                    <td
                      data-label="Amount"
                      className="tabular-nums"
                      style={{ textAlign: 'end', fontWeight: 700 }}
                    >
                      {formatCurrency(exp.amount, currency)}
                    </td>
                    <td data-label="Actions" style={{ textAlign: 'end' }}>
                      {canModify ? (
                        <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn--ghost btn--icon"
                            onClick={() => onEdit(exp)}
                            aria-label={`Edit ${exp.title}`}
                            title="Edit expense"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--icon"
                            onClick={() => onDelete(exp)}
                            aria-label={`Delete ${exp.title}`}
                            title="Delete expense"
                          >
                            <Trash2 size={15} className="text-negative" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                          Read-only
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        onPageChange={(nextPage) => onFiltersChange({ ...filters, page: nextPage })}
      />
    </div>
  );
}
