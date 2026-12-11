import { formatCurrency } from '../../utils/format';

export function MonthlyTrendChart({ data = [], currency = 'USD' }) {
  if (!data.length) {
    return (
      <div className="text-muted" style={{ padding: '2rem 0', textAlign: 'center', fontSize: '0.9rem' }}>
        Monthly spending trend will appear after recording expenses.
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.total), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${data.length}, minmax(36px, 1fr))`,
          alignItems: 'end',
          gap: '0.65rem',
          blockSize: '170px',
          paddingBlockStart: '1.25rem',
          borderBlockEnd: '1px solid var(--border)',
        }}
      >
        {data.map((item) => {
          const pct = Math.max(8, Math.round((item.total / maxVal) * 100));
          const [year, month] = item.month.split('-');
          const label = new Date(Number(year), Number(month) - 1).toLocaleDateString('en-US', {
            month: 'short',
          });

          return (
            <div
              key={item.month}
              title={`${item.month}: ${formatCurrency(item.total, currency)} (${item.count} expenses)`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                blockSize: '100%',
                gap: '0.35rem',
              }}
            >
              <span className="tabular-nums text-muted" style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                {formatCurrency(item.total, currency).replace(/\.00$/, '')}
              </span>
              <div
                style={{
                  inlineSize: 'min(42px, 100%)',
                  blockSize: `${pct}%`,
                  borderRadius: '8px 8px 3px 3px',
                  background: 'linear-gradient(180deg, var(--primary) 0%, #10b981 100%)',
                  transition: 'block-size 0.25s ease',
                }}
              />
              <span style={{ fontSize: '0.76rem', fontWeight: 600, paddingBlockEnd: '0.35rem' }}>
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
