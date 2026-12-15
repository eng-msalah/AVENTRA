import { Link } from 'react-router-dom';
import { IconFileText, IconLink } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import type { Booking, Transfer } from '@/shared/types';
import { formatMoney } from '@/shared/utils/format';

interface BookingLinksSectionProps {
  editing: Booking;
  relatedTransfers: Transfer[];
  onPrintInvoice: (booking: Booking) => void;
}

export function BookingLinksSection({
  editing,
  relatedTransfers,
  onPrintInvoice,
}: BookingLinksSectionProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <>
      <section className="ex-form__section">
        <h4 className="ex-form__section-title">
          <IconLink className="icon--sm" />
          {t('bookings.relatedTransfers')}
          <span className="badge badge--accent">
            {relatedTransfers.length}
          </span>
        </h4>
        {relatedTransfers.length === 0 ? (
          <p className="bk-form__empty-transfers">
            {t('bookings.relatedTransfersEmpty')}
          </p>
        ) : (
          <ul className="bk-form__transfer-list">
            {relatedTransfers.map((tr) => (
              <li key={tr._id}>
                <Link
                  to={`/transfers?transfer=${encodeURIComponent(tr._id)}`}
                  className="bk-form__transfer"
                >
                  <span className="bk-form__transfer-body">
                    <span className="bk-form__transfer-title">
                      {tr.from} → {tr.to}
                    </span>
                    <span className="bk-form__transfer-sub">
                      {tr.transferNumber ?? '—'} · {tr.carType} · {tr.timeFrom}
                    </span>
                  </span>
                  <span className="bk-form__transfer-price">
                    {formatMoney(tr.price, tr.currency, currencies)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="ex-form__invoice-row">
        <button
          type="button"
          onClick={() => onPrintInvoice(editing)}
          className="btn btn--secondary ex-form__invoice-button"
        >
          <IconFileText className="icon--sm" />
          {t('invoice.generate')}
        </button>
      </div>
    </>
  );
}
