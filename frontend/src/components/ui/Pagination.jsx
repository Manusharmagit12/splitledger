import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, totalPages, total, onPageChange }) {
  if (totalPages <= 1 && total <= 15) return null;

  return (
    <div className="pagination">
      <span className="text-muted" style={{ fontSize: '0.84rem' }}>
        Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total records)
      </span>
      <div className="actions-row">
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={15} />
          Previous
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
