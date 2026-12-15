import type { CostType, Currency, CurrencyCode } from '@/shared/types';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { formatMoney } from '@/shared/utils/format';

/**
 * View-model for the Cars (fleet) screen.
 *
 * Pure constants and helpers that used to live at the top of
 * `pages/cars/CarsPage.tsx`. Extracted verbatim so the route page and the
 * presenters in `features/cars/components` can share them without pulling
 * React into a module that only needs plain values.
 */

export function dstr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Convert an amount from the base currency into a display (reference) currency. */
export function dualText(
  amount: number,
  base: CurrencyCode,
  ref: CurrencyCode,
  rates: RateMap,
  currencies: Currency[],
): string | null {
  const value = convertAmount(amount, base, ref, rates);
  if (value === null) return null;
  return formatMoney(value, ref, currencies);
}

export const COST_TYPES: { type: CostType; icon: string }[] = [
  { type: 'fuel', icon: 'local_gas_station' },
  { type: 'wash', icon: 'local_car_wash' },
  { type: 'toll', icon: 'toll' },
  { type: 'parking', icon: 'local_parking' },
  { type: 'maintenance', icon: 'car_repair' },
  { type: 'other', icon: 'receipt_long' },
];
