import type { Currency, CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatMoney } from '@/shared/utils/format';

/**
 * Renders a base-currency amount in BOTH EGP and USD, no matter which
 * currency the user selected as their base. Used wherever profit appears.
 */
export function DualMoney({
  baseAmount,
  base,
  rates,
  currencies,
  className = '',
}: {
  /** Amount already expressed in the base currency. */
  baseAmount: number;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  className?: string;
}) {
  const egp = convertAmount(baseAmount, base, 'EGP', rates);
  const usd = convertAmount(baseAmount, base, 'USD', rates);
  return (
    <span className={`dual-money ${className}`}>
      <span className="dual-money__main">
        {formatMoney(egp, 'EGP', currencies)}
      </span>
      <span className="dual-money__sub">
        {formatMoney(usd, 'USD', currencies)}
      </span>
    </span>
  );
}
