export function StatCard({ label, value, hint, icon: Icon, tone = 'primary' }) {
  const toneStyles = {
    primary: { bg: 'var(--primary-soft)', color: 'var(--primary)' },
    emerald: { bg: 'var(--emerald-soft)', color: 'var(--emerald)' },
    rose: { bg: 'var(--rose-soft)', color: 'var(--rose)' },
    amber: { bg: 'var(--amber-soft)', color: 'var(--amber)' },
  }[tone] || { bg: 'var(--primary-soft)', color: 'var(--primary)' };

  return (
    <div className="card stat-card">
      <div className="stat-card__top">
        <span>{label}</span>
        {Icon && (
          <span className="stat-card__icon" style={{ backgroundColor: toneStyles.bg, color: toneStyles.color }}>
            <Icon size={18} />
          </span>
        )}
      </div>
      <div className="stat-card__value tabular-nums">{value}</div>
      {hint && <div className="stat-card__hint">{hint}</div>}
    </div>
  );
}
