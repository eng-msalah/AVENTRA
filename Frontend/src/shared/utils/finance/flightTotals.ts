import type { CurrencyCode, Flight, FlightTotals } from '@/shared/types';
import { lineProfit } from '@shared/finance/profit.js';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';

export function flightTotals(
  f: Flight,
  base: CurrencyCode,
  rates: RateMap,
): FlightTotals {
  const priceBase = convertAmount(f.clientPrice, f.clientCurrency, base, rates) ?? 0;
  const costBase = convertAmount(f.ticketCost, f.ticketCostCurrency, base, rates) ?? 0;
  const paid = f.amountPaid ?? 0;
  const paidBase = convertAmount(paid, f.clientCurrency, base, rates) ?? 0;
  return {
    priceBase,
    costBase,
    profitBase: lineProfit({ revenueBase: priceBase, costBase }),
    paidBase,
    remaining: f.clientPrice - paid,
    remainingBase: priceBase - paidBase,
  };
}
