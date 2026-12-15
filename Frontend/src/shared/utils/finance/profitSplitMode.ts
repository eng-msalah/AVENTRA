import type { ProfitSplitMode } from '@/shared/types';

/**
 * Normalizes the shared profit resolver's widened JavaScript return value to
 * the frontend union, preserving `shared/finance/profit.js` behavior.
 */
export function normalizeProfitSplitMode(value: unknown, hasSecondEmployee: boolean): ProfitSplitMode {
  if (!hasSecondEmployee) return 'single';
  return value === 'manual' ? 'manual' : 'equal';
}
