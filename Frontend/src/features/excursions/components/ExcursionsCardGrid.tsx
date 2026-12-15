import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  Booking,
  Currency,
  CurrencyCode,
  Excursion,
  ExcursionProvider,
} from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { convertAmount } from '@/shared/utils/finance/currency';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { formatDate, formatMoney } from '@/shared/utils/format';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import {
  IconArchive,
  IconCalendar,
  IconCompass,
  IconEdit,
  IconFileText,
  IconLink,
  IconTrash,
  IconUndo,
  IconUsers,
  IconWhatsApp,
  LoadMore,
  PaymentBadge,
} from '@/shared/components/ui';
import './excursions.css';

interface ExcursionsCardGridProps {
  excursions: Excursion[];
  providers: ExcursionProvider[];
  bookings: Booking[];
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  onEdit: (excursion: Excursion) => void;
  onDelete: (excursion: Excursion) => void;
  onToggleArchive: (excursion: Excursion) => void;
  onInvoice: (excursion: Excursion) => void;
  onWhatsApp: (excursion: Excursion) => void;
}

const PAGE_SIZE = 12;

function resolveProvider(
  e: Excursion,
  providers: ExcursionProvider[],
): ExcursionProvider | undefined {
  return e.providerId ? providers.find((p) => p._id === e.providerId) : undefined;
}

function MoneyText({
  amount,
  currency,
  base,
  rates,
  currencies,
}: {
  amount: number;
  currency: CurrencyCode;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
}) {
  const converted = convertAmount(amount, currency, base, rates);
  return (
    <span className="dual-money">
      <span className="dual-money__main">{formatMoney(amount, currency, currencies)}</span>
      <span className="dual-money__sub">≈ {formatMoney(converted, base, currencies)}</span>
    </span>
  );
}

function LinkedBadge({ booking }: { booking: Booking }) {
  const { t } = useI18n();
  return (
    <Link
      to={`/bookings?booking=${encodeURIComponent(booking._id)}`}
      className="badge badge--info ex-card__linked"
      title={`${t('excursion.linkedBooking')}: ${booking.bookingNumber ?? '—'}`}
      onClick={(e) => e.stopPropagation()}
    >
      <IconLink className="ex-card__linked-icon" />
      {t('excursion.linkedBooking')}
    </Link>
  );
}

function InquiryBadge() {
  const { t } = useI18n();
  return (
    <Link
      to="/inquiries"
      className="badge badge--accent ex-card__linked"
      title={t('inquiries.convertedFrom')}
      onClick={(e) => e.stopPropagation()}
    >
      <IconLink className="ex-card__linked-icon" />
      {t('inquiries.convertedFrom')}
    </Link>
  );
}

function ExcursionCard({
  excursion,
  providers,
  bookings,
  base,
  rates,
  currencies,
  onEdit,
  onDelete,
  onToggleArchive,
  onInvoice,
  onWhatsApp,
  index,
}: {
  excursion: Excursion;
  providers: ExcursionProvider[];
  bookings: Booking[];
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  onEdit: (excursion: Excursion) => void;
  onDelete: (excursion: Excursion) => void;
  onToggleArchive: (excursion: Excursion) => void;
  onInvoice: (excursion: Excursion) => void;
  onWhatsApp: (excursion: Excursion) => void;
  index: number;
}) {
  const { t } = useI18n();
  const e = excursion;
  const totals = excursionTotals(e, base, rates);
  // Ownership gate (UX only — the backend enforces the same rule with 403s).
  const { canModify } = useRecordPermissions();
  const mayModify = canModify(e.bookedById);
  const trips = getExcursionTrips(e);
  const provider = resolveProvider(e, providers);
  const booking = e.linkedBookingId
    ? bookings.find((b) => b._id === e.linkedBookingId)
    : undefined;

  const open = () => onEdit(e);
  const archived = !!excursion.archived;

  return (
    <article
      className={`data-card ex-card ${archived ? 'data-card--archived' : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      onClick={open}
      tabIndex={0}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          open();
        }
      }}
    >
      <div className="data-card__head">
        <div className="ex-card__client-block">
          <span className="ex-card__client-avatar">
            <IconCompass className="icon--sm" />
          </span>
          <span className="ex-card__client-body">
            <span className="ex-card__client-name">{e.clientName}</span>
            <span className="ex-card__client-sub">{trips[0]?.tripType ?? '—'}</span>
          </span>
        </div>
        <div className="data-card__head-end">
          {archived && <span className="badge badge--muted">{t('excursion.archived')}</span>}
          <span className="ex-card__ref" dir="ltr">
            {e.excursionNumber ?? '—'}
          </span>
          <PaymentBadge
            status={totals.remaining <= 0.001 ? 'paid' : 'unpaid'}
            remaining={totals.remaining}
            currency={e.clientCurrency}
            currencies={currencies}
          />
        </div>
      </div>

      <div className="ex-card__trip">
        <div className="ex-card__trip-main">
          <span className="ex-card__trip-icon">
            <IconCompass className="icon--md" />
          </span>
          <div className="ex-card__trip-info">
            <span className="ex-card__trip-name">
              {trips.map((t) => t.tripType).join(' + ') || '—'}
              {trips.length > 1 && (
                <span className="ex-card__trip-count">
                  {trips.length}
                </span>
              )}
            </span>
            <span className="ex-card__trip-meta">
              {provider?.providerName ?? '—'}
              {provider?.contactPhone && (
                <span dir="ltr"> · {provider.contactPhone}</span>
              )}
            </span>
          </div>
        </div>
        <div className="ex-card__trip-actions">
          <span className="ex-card__guests">
            <IconUsers className="icon--sm" />
            {e.guests}
          </span>
          {booking && <LinkedBadge booking={booking} />}
          {e.convertedInquiryId && <InquiryBadge />}
        </div>
      </div>

      <div className="ex-card__route-meta">
        {trips.map((tr, i) => (
          <span className="ex-card__route-meta-item" key={i}>
            <IconCalendar className="ex-card__route-meta-icon" />
            <span>
              <span className="ex-card__route-meta-label">
                {i === 0 ? t('excursion.tripDate') : t('excursion.tripStop').replace('{count}', String(i + 1))}
              </span>
              <strong className="ex-card__route-meta-value" dir="ltr">
                {formatDate(tr.tripDate)} · {tr.tripTime || '--:--'}
              </strong>
            </span>
          </span>
        ))}
        <span className="ex-card__route-meta-item">
          <IconUsers className="ex-card__route-meta-icon" />
          <span>
            <span className="ex-card__route-meta-label">{t('table.guests')}</span>
            <strong className="ex-card__route-meta-value">{e.guests}</strong>
          </span>
        </span>
      </div>

      <div className="data-card__perf" aria-hidden="true" />

      <div className="data-card__foot">
        <div className="data-card__client">
          <Link
            to={clientProfileLink(e.clientId, e.clientName)}
            className="client-link data-card__client-link"
            onClick={(ev) => ev.stopPropagation()}
          >
            <p className="data-card__client-name">{e.clientName}</p>
          </Link>
          {e.clientPhone && (
            <p className="data-card__client-meta">
              <IconUsers className="data-card__client-meta-icon" />
              <span dir="ltr">{e.clientPhone}</span>
            </p>
          )}
          {e.bookedBy && (
            <p className="data-card__client-meta">
              <span dir="ltr">{t('excursion.bookedBy')}: {e.bookedBy}</span>
            </p>
          )}
        </div>

        <div className="data-card__price">
          <span className="data-card__price-label">{t('excursion.clientPrice')}</span>
          <MoneyText
            amount={e.clientPrice}
            currency={e.clientCurrency}
            base={base}
            rates={rates}
            currencies={currencies}
          />
          <span className="data-card__price-remaining" dir="ltr">
            {t('excursion.providerCost')}:{' '}
            {formatMoney(e.providerCost, e.providerCostCurrency, currencies)}
          </span>
          {totals.remaining > 0.001 && (
            <span className="data-card__price-remaining" dir="ltr">
              {t('table.remaining')}: {formatMoney(totals.remaining, e.clientCurrency, currencies)}
            </span>
          )}
        </div>

        <div className="data-card__actions" onClick={(ev) => ev.stopPropagation()}>
          <button
            onClick={() => onWhatsApp(e)}
            className="ex-icon-btn ex-icon-btn--whatsapp"
            title={t('whatsapp.send')}
            aria-label={`${t('whatsapp.send')} ${e.clientName}`}
          >
            <IconWhatsApp className="icon--sm" />
          </button>
          <button
            onClick={() => onInvoice(e)}
            className="ex-icon-btn ex-icon-btn--invoice"
            title={t('invoice.generate')}
            aria-label={`${t('invoice.generate')} ${e.clientName}`}
          >
            <IconFileText className="icon--sm" />
          </button>
          {mayModify && (
            <button
              onClick={() => onEdit(e)}
              className="ex-icon-btn ex-icon-btn--edit"
              title={t('common.edit')}
              aria-label={`${t('common.edit')} ${e.clientName}`}
            >
              <IconEdit className="icon--sm" />
            </button>
          )}
          {mayModify && (
            <button
              onClick={() => onToggleArchive(e)}
              className={`ex-icon-btn ${archived ? 'ex-icon-btn--restore' : 'ex-icon-btn--archive'}`}
              title={t(archived ? 'excursion.restore' : 'excursion.archive')}
              aria-label={t(archived ? 'excursion.restore' : 'excursion.archive')}
            >
              {archived ? <IconUndo className="icon--sm" /> : <IconArchive className="icon--sm" />}
            </button>
          )}
          {mayModify && (
            <button
              onClick={() => onDelete(e)}
              className="ex-icon-btn ex-icon-btn--delete"
              title={t('common.delete')}
              aria-label={`${t('common.delete')} ${e.clientName}`}
            >
              <IconTrash className="icon--sm" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function ExcursionsCardGrid({
  excursions,
  providers,
  bookings,
  base,
  rates,
  currencies,
  onEdit,
  onDelete,
  onToggleArchive,
  onInvoice,
  onWhatsApp,
}: ExcursionsCardGridProps) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [excursions]);

  const shown = excursions.slice(0, visible);

  return (
    <>
      <div className="ex-grid">
        {shown.map((e, i) => (
          <ExcursionCard
            key={e._id}
            excursion={e}
            providers={providers}
            bookings={bookings}
            base={base}
            rates={rates}
            currencies={currencies}
            onEdit={onEdit}
            onDelete={onDelete}
            onToggleArchive={onToggleArchive}
            onInvoice={onInvoice}
            onWhatsApp={onWhatsApp}
            index={i}
          />
        ))}
      </div>

      <LoadMore
        shown={shown.length}
        total={excursions.length}
        step={PAGE_SIZE}
        onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
        showingLabel={t('excursions.showingOf')}
        loadMoreLabel={t('excursions.loadMoreCount')}
      />
    </>
  );
}
