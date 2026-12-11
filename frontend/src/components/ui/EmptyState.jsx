export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div
      className="card"
      style={{
        textAlign: 'center',
        padding: '2.75rem 1.5rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.75rem',
      }}
    >
      {Icon && (
        <span
          style={{
            inlineSize: 52,
            blockSize: 52,
            borderRadius: '14px',
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon size={24} />
        </span>
      )}
      <h3 style={{ fontSize: '1.08rem' }}>{title}</h3>
      {description && (
        <p className="text-muted" style={{ maxInlineSize: '420px', fontSize: '0.9rem' }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginBlockStart: '0.4rem' }}>{action}</div>}
    </div>
  );
}
