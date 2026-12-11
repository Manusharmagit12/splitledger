import { formatCurrency, formatSignedCurrency } from '../../utils/format';

export function MemberBalanceChart({ memberBalances = [], currency = 'USD' }) {
  if (!memberBalances.length) return null;

  const maxAbs = Math.max(
    ...memberBalances.map((m) => Math.max(Math.abs(m.netBalance), m.totalPaid, m.totalShare)),
    1
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {memberBalances.map((m) => {
        const netPositive = m.netBalanceCents >= 0;
        const barWidth = Math.min(100, Math.round((Math.abs(m.netBalance) / maxAbs) * 100));

        return (
          <div key={m.userId} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
              <span style={{ fontWeight: 600 }}>{m.user?.name || 'Member'}</span>
              <span
                className={`tabular-nums ${
                  m.netBalanceCents === 0
                    ? 'text-muted'
                    : netPositive
                    ? 'text-positive'
                    : 'text-negative'
                }`}
                style={{ fontWeight: 700 }}
              >
                {m.netBalanceCents === 0
                  ? 'Settled'
                  : formatSignedCurrency(m.netBalance, currency)}
              </span>
            </div>
            <div
              style={{
                blockSize: 8,
                borderRadius: 999,
                background: 'var(--surface-muted)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  inlineSize: `${m.netBalanceCents === 0 ? 0 : Math.max(6, barWidth)}%`,
                  blockSize: '100%',
                  borderRadius: 999,
                  background: netPositive ? 'var(--emerald)' : 'var(--rose)',
                  transition: 'inline-size 0.25s ease',
                }}
              />
            </div>
            <div className="text-muted tabular-nums" style={{ fontSize: '0.75rem' }}>
              Paid {formatCurrency(m.totalPaid, currency)} · Share {formatCurrency(m.totalShare, currency)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
