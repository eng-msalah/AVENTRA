import type { Excursion, ExcursionTotals, CurrencyCode } from '@/shared/types';
import { lineProfit } from '@shared/finance/profit.js';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';

export function excursionTotals(
  e: Excursion,
  base: CurrencyCode,
  rates: RateMap,
): ExcursionTotals {
  const priceBase = convertAmount(e.clientPrice, e.clientCurrency, base, rates) ?? 0;
  const costBase = convertAmount(e.providerCost, e.providerCostCurrency, base, rates) ?? 0;
  const paid = e.amountPaid ?? 0;
  const paidBase = convertAmount(paid, e.clientCurrency, base, rates) ?? 0;
  return {
    priceBase,
    costBase,
    profitBase: lineProfit({ revenueBase: priceBase, costBase }),
    paidBase,
    remaining: e.clientPrice - paid,
    remainingBase: priceBase - paidBase,
  };
}
