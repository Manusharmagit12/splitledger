export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Travel',
  'Accommodation',
  'Utilities',
  'Groceries',
  'Entertainment',
  'Shopping',
  'Healthcare',
  'Other',
];

export const GROUP_CATEGORIES = [
  'Trip',
  'Home',
  'Couple',
  'Friends',
  'Work',
  'Event',
  'Other',
];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'];

export const PAYMENT_METHODS = ['Bank Transfer', 'UPI', 'Cash', 'Card', 'PayPal', 'Other'];

export const CATEGORY_COLORS = {
  'Food & Dining': '#F59E0B',
  Travel: '#3B82F6',
  Accommodation: '#8B5CF6',
  Utilities: '#06B6D4',
  Groceries: '#10B981',
  Entertainment: '#EC4899',
  Shopping: '#F97316',
  Healthcare: '#EF4444',
  Other: '#64748B',
};

export function formatCurrency(amount, currency = 'USD') {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatSignedCurrency(amount, currency = 'USD') {
  const num = Number(amount || 0);
  if (Math.abs(num) < 0.005) return formatCurrency(0, currency);
  const sign = num > 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(num), currency)}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function toDateInputValue(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function getInitials(name = '?') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}
