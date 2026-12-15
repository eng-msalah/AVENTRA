import type { Transfer, TransferTotals, CurrencyCode } from '@/shared/types';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';

/**
 * Revenue contributed by a transfer to the Car/Transfers profit center (base):
 * - regular transfers: the client price
 * - complimentary-pickup transfers: the internal revenue (client pays nothing)
 * Never both — a transfer is either a real paid trip or an internal one.
 */
export function transferRevenueBase(
  t: Transfer,
  base: CurrencyCode,
  rates: RateMap,
): number {
  const amount = t.origin === 'complimentary_pickup' ? (t.internalRevenue ?? 0) : t.price;
  return convertAmount(amount, t.currency, base, rates) ?? 0;
}

export function transferTotals(
  t: Transfer,
  base: CurrencyCode,
  rates: RateMap,
): TransferTotals {
  const priceBase = convertAmount(t.price, t.currency, base, rates) ?? 0;
  const paid = t.paidAmount ?? 0;
  const paidBase = convertAmount(paid, t.currency, base, rates) ?? 0;
  return {
    priceBase,
    paidBase,
    remaining: t.price - paid,
    remainingBase: priceBase - paidBase,
  };
}
