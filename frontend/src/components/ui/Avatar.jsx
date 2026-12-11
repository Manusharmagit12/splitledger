import { getInitials } from '../../utils/format';

export function Avatar({ name, color = '#4F46E5', size = 34 }) {
  return (
    <span
      className="avatar"
      style={{
        inlineSize: `${size}px`,
        blockSize: `${size}px`,
        backgroundColor: color,
        fontSize: `${Math.max(11, Math.round(size * 0.36))}px`,
      }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
