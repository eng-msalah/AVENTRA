import type { Currency } from '@/shared/types';
import { formatMoney } from '@/shared/utils/format';
import { useI18n } from '@/shared/hooks/useI18n';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

const LABEL_KEYS: Record<PaymentStatus, string> = {
  paid: 'table.paidFull',
  partial: 'table.paidPartial',
  unpaid: 'table.unpaid',
};

const BADGE_CLASSES: Record<PaymentStatus, string> = {
  paid: 'badge--success',
  partial: 'badge--warning',
  unpaid: 'badge--danger',
};

/**
 * Shared payment-status badge (paid / partially-paid / unpaid) with an
 * optional remaining amount shown inline next to the label.
 */
export function PaymentBadge({
  status,
  remaining,
  currency,
  currencies,
}: {
  status: PaymentStatus;
  remaining?: number;
  currency?: string;
  currencies?: Currency[];
}) {
  const { t } = useI18n();
  const showAmount = !!remaining && remaining > 0.001;
  return (
    <span className={`badge ${BADGE_CLASSES[status]}`}>
      {t(LABEL_KEYS[status])}
      {showAmount && currency && currencies && (
        <span className="payment-badge__amount" dir="ltr">
          {formatMoney(remaining, currency, currencies)}
        </span>
      )}
    </span>
  );
}
