import type { Booking, BookingTotals, CurrencyCode } from '@/shared/types';
import { lineProfit } from '@shared/finance/profit.js';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';

export function bookingTotals(
  b: Booking,
  base: CurrencyCode,
  rates: RateMap,
): BookingTotals {
  const totalBase = convertAmount(b.totalAmount, b.totalCurrency, base, rates);
  const costBase = convertAmount(b.hotelCost, b.hotelCostCurrency, base, rates);
  const paidBase = convertAmount(b.amountPaid, b.totalCurrency, base, rates);
  const pickup = b.complimentaryPickup;
  const pickupCostBase = pickup
    ? convertAmount(pickup.internalCost, pickup.currency, base, rates) ?? 0
    : 0;

  const totalB = totalBase ?? 0;
  const costB = costBase ?? 0;
  const paidB = paidBase ?? 0;

  return {
    remaining: b.totalAmount - b.amountPaid,
    totalBase: totalB,
    costBase: costB,
    pickupCostBase,
    profitBase: lineProfit({ revenueBase: totalB, costBase: costB, pickupCostBase }),
    paidBase: paidB,
    remainingBase: totalB - paidB,
  };
}

export interface DashboardSummary {
  revenue: number;
  hotelCosts: number;
  pickupCosts: number;
  profit: number;
  paid: number;
  remaining: number;
  count: number;
  unpaidCount: number;
  hasMissingRates: boolean;
}

export function computeSummary(
  bookings: Booking[],
  base: CurrencyCode,
  rates: RateMap,
): DashboardSummary {
  let revenue = 0;
  let hotelCosts = 0;
  let pickupCosts = 0;
  let profit = 0;
  let paid = 0;
  let remaining = 0;
  let unpaidCount = 0;
  let hasMissingRates = false;

  for (const b of bookings) {
    const t = bookingTotals(b, base, rates);
    revenue += t.totalBase;
    hotelCosts += t.costBase;
    pickupCosts += t.pickupCostBase;
    profit += t.profitBase;
    paid += t.paidBase;
    remaining += t.remainingBase;
    if (t.remaining > 0) unpaidCount += 1;
    const pickup = b.complimentaryPickup;
    if (
      !rates[b.totalCurrency] ||
      (b.totalCurrency !== b.hotelCostCurrency && !rates[b.hotelCostCurrency]) ||
      (pickup && !rates[pickup.currency])
    ) {
      hasMissingRates = true;
    }
  }

  return {
    revenue,
    hotelCosts,
    pickupCosts,
    profit,
    paid,
    remaining,
    count: bookings.length,
    unpaidCount,
    hasMissingRates,
  };
}
