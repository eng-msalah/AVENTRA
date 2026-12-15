import type { Booking, CurrencyCode, ProfitSplitMode } from '@/shared/types';
import { splitProfit } from '@shared/finance/profit.js';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { normalizeProfitSplitMode } from '@/shared/utils/finance/profitSplitMode';

export interface BookingProfitSplit {
  employee1: string;
  employee2: string | undefined;
  mode: ProfitSplitMode;
  /** Employee 1 share as a fraction (0..1) of the booking profit. */
  share1: number;
  /** Employee 2 share as a fraction (0..1) of the booking profit. */
  share2: number;
  /** Each employee's profit in the base currency. */
  amount1Base: number;
  amount2Base: number;
  /** Each employee's profit in EGP (null when a rate is missing). */
  amount1EGP: number | null;
  amount2EGP: number | null;
  /** Each employee's profit in USD (null when a rate is missing). */
  amount1USD: number | null;
  amount2USD: number | null;
}

/**
 * Resolves the profit split for a booking. Old bookings (created before the
 * feature existed) have no split fields and are treated as a single employee
 * keeping 100% of the profit. Manual splits that don't sum to 100 fall back
 * to an equal split so legacy/inconsistent data never produces NaN or
 * double-counted money.
 */
export function bookingProfitSplit(
  b: Booking,
  profitBase: number,
  base: CurrencyCode,
  rates: RateMap,
): BookingProfitSplit {
  const employee1 = b.bookedBy;
  const employee2 = b.secondEmployee && b.secondEmployee.trim() ? b.secondEmployee : undefined;
  const resolved = splitProfit(profitBase, {
    hasSecond: !!employee2,
    mode: b.profitSplitMode,
    employee1ProfitShare: b.employee1ProfitShare,
    employee2ProfitShare: b.employee2ProfitShare,
  });
  const mode = normalizeProfitSplitMode(resolved.mode, !!employee2);
  const { share1, share2, amount1Base, amount2Base } = resolved;

  return {
    employee1,
    employee2,
    mode,
    share1,
    share2,
    amount1Base,
    amount2Base,
    amount1EGP: convertAmount(amount1Base, base, 'EGP', rates),
    amount2EGP: convertAmount(amount2Base, base, 'EGP', rates),
    amount1USD: convertAmount(amount1Base, base, 'USD', rates),
    amount2USD: convertAmount(amount2Base, base, 'USD', rates),
  };
}
