import type { Car, OperationalCost, Transfer, CurrencyCode } from '@/shared/types';
import { lineProfit } from '@shared/finance/profit.js';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { transferRevenueBase } from '@/shared/utils/finance/transferTotals';

/**
 * Sum of all operational costs converted to the base currency.
 * Each cost uses the live exchange-rate system via convertAmount; missing
 * rates fall back to 0 following the same convention as priceBase.
 */
export function operationalCostsBase(
  costs: OperationalCost[],
  base: CurrencyCode,
  rates: RateMap,
): number {
  if (!Array.isArray(costs) || costs.length === 0) return 0;
  return costs.reduce((sum, c) => {
    const baseAmount = convertAmount(c.amount, c.currency, base, rates) ?? 0;
    return sum + baseAmount;
  }, 0);
}

export interface CarPeriodTotals {
  /** Number of trips done by this car in the period */
  trips: number;
  /** Sum of trip revenues (base) for this car in the period (client price for paid trips, internal revenue for complimentary pickups) */
  revenueBase: number;
  /** Sum of internal revenue from complimentary-pickup trips (base), already included in revenueBase */
  complimentaryRevenueBase: number;
  /** Sum of this car's operational costs (base) in the period */
  costsBase: number;
  /** Revenue minus operational costs (base) */
  netProfitBase: number;
}

/**
 * True when `date` falls inside [from, to]. A record without a date counts in
 * the all-time view (no range), but cannot be placed inside a specific range.
 */
export function inDateRange(date: string, from?: string, to?: string): boolean {
  if (!date) return !from && !to;
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

/**
 * Car-level profitability for a period (defaults to all time):
 * revenue = sum of trip revenues for transfers done by this car (client price
 * for paid trips, internal revenue for complimentary-pickup trips),
 * costs = sum of this car's operational costs within the same period.
 * Operational running costs (fuel, wash, ...) are unrelated to the pickup
 * internal revenue — the pickup value is credited as revenue, not a cost.
 */
export function carPeriodTotals(
  car: Car,
  allTransfers: Transfer[],
  base: CurrencyCode,
  rates: RateMap,
  from?: string,
  to?: string,
): CarPeriodTotals {
  let trips = 0;
  let revenueBase = 0;
  let complimentaryRevenueBase = 0;
  for (const tr of allTransfers) {
    if (tr.carId !== car._id) continue;
    if (!inDateRange(tr.date, from, to)) continue;
    trips += 1;
    const rev = transferRevenueBase(tr, base, rates);
    revenueBase += rev;
    if (tr.origin === 'complimentary_pickup') {
      complimentaryRevenueBase += rev;
    }
  }

  const costs = (car.operationalCosts ?? []).filter((c) =>
    inDateRange(c.date, from, to),
  );
  const costsBase = operationalCostsBase(costs, base, rates);

  return {
    trips,
    revenueBase,
    complimentaryRevenueBase,
    costsBase,
    netProfitBase: lineProfit({ revenueBase, costBase: costsBase }),
  };
}

/** Overall fleet totals across all cars for a period. */
export function fleetTotals(
  cars: Car[],
  allTransfers: Transfer[],
  base: CurrencyCode,
  rates: RateMap,
  from?: string,
  to?: string,
): { revenueBase: number; costsBase: number; netProfitBase: number } {
  let revenueBase = 0;
  let costsBase = 0;
  for (const car of cars) {
    const totals = carPeriodTotals(car, allTransfers, base, rates, from, to);
    revenueBase += totals.revenueBase;
    costsBase += totals.costsBase;
  }
  return { revenueBase, costsBase, netProfitBase: lineProfit({ revenueBase, costBase: costsBase }) };
}
