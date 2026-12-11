import { useState } from 'react';
import { CATEGORY_COLORS, formatCurrency } from '../../utils/format';

export function CategoryChart({ data = [], currency = 'USD' }) {
  const [hovered, setHovered] = useState(null);

  if (!data.length) {
    return (
      <div className="text-muted" style={{ padding: '2rem 0', textAlign: 'center', fontSize: '0.9rem' }}>
        No expense categories recorded yet.
      </div>
    );
  }

  const total = data.reduce((sum, d) => sum + d.total, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '1.5rem' }}>
      <svg
        width="160"
        height="160"
        viewBox="0 0 160 160"
        role="img"
        aria-label="Spending breakdown by category"
        style={{ flexShrink: 0 }}
      >
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth="22"
        />
        {data.map((item) => {
          const fraction = total > 0 ? item.total / total : 0;
          const dash = fraction * circumference;
          const strokeDasharray = `${dash} ${circumference - dash}`;
          const strokeDashoffset = -offset;
          offset += dash;
          const color = CATEGORY_COLORS[item.category] || '#64748B';
          const isActive = hovered === item.category;

          return (
            <circle
              key={item.category}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={isActive ? 26 : 22}
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 80 80)"
              style={{ transition: 'stroke-width 0.15s ease', cursor: 'pointer' }}
              onMouseEnter={() => setHovered(item.category)}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
        <text
          x="80"
          y="75"
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="11"
          fontWeight="600"
        >
          {hovered ? hovered.slice(0, 14) : 'Total'}
        </text>
        <text
          x="80"
          y="94"
          textAnchor="middle"
          fill="var(--text)"
          fontSize="14"
          fontWeight="800"
        >
          {hovered
            ? formatCurrency(data.find((d) => d.category === hovered)?.total || 0, currency)
            : formatCurrency(total, currency)}
        </text>
      </svg>

      <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        {data.slice(0, 6).map((item) => {
          const color = CATEGORY_COLORS[item.category] || '#64748B';
          return (
            <div
              key={item.category}
              onMouseEnter={() => setHovered(item.category)}
              onMouseLeave={() => setHovered(null)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                padding: '0.25rem 0.4rem',
                borderRadius: '6px',
                background: hovered === item.category ? 'var(--surface-hover)' : 'transparent',
                fontSize: '0.86rem',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minInlineSize: 0 }}>
                <span
                  style={{
                    inlineSize: 10,
                    blockSize: 10,
                    borderRadius: 3,
                    backgroundColor: color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.category}
                </span>
              </span>
              <span className="tabular-nums" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {formatCurrency(item.total, currency)}{' '}
                <span className="text-muted" style={{ fontWeight: 400 }}>
                  ({item.percentage}%)
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
