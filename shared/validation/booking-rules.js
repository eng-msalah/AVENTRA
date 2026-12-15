export const BOOKING_MONEY_FIELDS = [
  'totalAmount', 'hotelCost', 'amountPaid', 'transportationCost',
  'visaCost', 'otherCost', 'clientPaid', 'commission',
];
export const PROFIT_SPLIT_MODE_VALUES = ['single', 'equal', 'manual'];
export const STAY_STATUS_VALUES = ['Scheduled', 'Checked In', 'Cancelled', 'No Show'];

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Optional "+", digits and common separators; requires 7-15 digits total. */
export const PHONE_RE = /^\+?(?=(?:\D*\d){7,15}\D*$)[\d\s().-]+$/;

export function isFiniteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'string' || value.trim() === '') return false;
  return Number.isFinite(Number(value));
}

export function isNonNegativeMoney(value) {
  return isFiniteNumber(value) && Number(value) >= 0;
}

export function isRequiredString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isStayStatus(value) {
  return typeof value === 'string' && STAY_STATUS_VALUES.includes(value);
}

export function isProfitSplitMode(value) {
  return typeof value === 'string' && PROFIT_SPLIT_MODE_VALUES.includes(value);
}

export function isValidEmail(value) {
  return typeof value === 'string' && EMAIL_RE.test(value.trim());
}

export function isValidPhone(value) {
  return typeof value === 'string' && PHONE_RE.test(value.trim());
}
