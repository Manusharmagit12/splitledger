import { ApiError } from './ApiError.js';

export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'];

/**
 * Convert a decimal currency amount (e.g. 12.34) into integer cents (1234).
 */
export function toCents(amount, fieldName = 'amount') {
  if (amount === null || amount === undefined || amount === '') {
    throw new ApiError(400, `${fieldName} is required`);
  }
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    throw new ApiError(400, `${fieldName} must be a valid number`);
  }
  return Math.round((num + Number.EPSILON) * 100);
}

/**
 * Convert integer cents (1234) into decimal amount (12.34).
 */
export function toAmount(cents) {
  return Number((Number(cents || 0) / 100).toFixed(2));
}

export function formatMoney(cents, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(toAmount(cents));
}
