import { Link } from 'react-router-dom';
import type { Booking, Currency, CurrencyCode, StayStatus } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { countryByName } from '@/shared/utils/geo/countries';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import { isMealPlanOption, mealPlanKey } from '@/shared/utils/mealPlan';
import { DECO_ICONS, STAY_LABELS, flagFromCode, nightsBetween, paymentStatus } from '@/features/bookings/bookingsView';
import { CardMoreMenu } from './CardMoreMenu';
import { Msi } from '@/shared/components/ui/Msi';
import { StayStatusSwitch } from './StayStatusSwitch';

/**
 * FRONTEND-001: booking card. Extracted verbatim from `pages/bookings/BookingsPage.tsx`.
 */
export function BookingCard({
  booking,
  base,
  rates,
  currencies,
  onOpen,
  onEdit,
  onDelete,
  onToggleArchive,
  onInvoice,
  onWhatsApp,
  onUpdateStayStatus,
  index,
}: {
  booking: Booking;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  onOpen: (b: Booking) => void;
  onEdit: (b: Booking) => void;
  onDelete: (b: Booking) => void;
  onToggleArchive: (b: Booking) => void;
  onInvoice: (b: Booking) => void;
  onWhatsApp: (b: Booking) => void;
  onUpdateStayStatus: (b: Booking, status: StayStatus) => void;
  index: number;
}) {
  const { t, lang } = useI18n();
  const { canModify } = useRecordPermissions();
  const b = booking;
  const totals = bookingTotals(b, base, rates);
  const status = paymentStatus(b, totals);
  const stayStatus: StayStatus = b.stayStatus ?? 'Scheduled';
  const nights = nightsBetween(b.checkIn, b.checkOut);
  const archived = !!b.archived;
  const mayModify = canModify(b.bookedById);
  const country = b.clientNationality ? countryByName(b.clientNationality) : undefined;
  const flag = country ? flagFromCode(country.code) : '';
  const metaLine =
    b.clientPhone?.trim() ?? (country ? (lang === 'ar' ? country.nameAr : country.nameEn) : '');

  const deco = DECO_ICONS[Math.abs(b.bookingNumber?.charCodeAt(0) ?? b._id.charCodeAt(0)) % DECO_ICONS.length];

  const open = () => onOpen(b);

  const statusPill =
    status === 'paid' ? (
      <span className="bkd-pill bkd-pill--paid">
        <Msi name="check_circle" size={12} />
        {t('table.paidFull')}
      </span>
    ) : status === 'partial' ? (
      <span className="bkd-pill bkd-pill--partial">
        <Msi name="pending" size={12} />
        {t('table.paidPartial')}
      </span>
    ) : (
      <span className="bkd-pill bkd-pill--unpaid">
        <Msi name="pending" size={12} />
        {t('table.unpaid')}
      </span>
    );

  return (
    <article
      className={`bkd-card${archived ? ' bkd-card--archived' : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      onClick={open}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        open();
      }}
    >
      <div>
        <div className="bkd-card__refrow">
          <span className="bkd-ref">#{b.bookingNumber ?? 'â€”'}</span>
          <div className="bkd-card__status">
            {archived && (
              <span className="bkd-pill bkd-pill--stay bkd-pill--stay-muted">{t('booking.archived')}</span>
            )}
            {statusPill}
            {mayModify ? (
              <StayStatusSwitch booking={b} stayStatus={stayStatus} onApply={(s) => onUpdateStayStatus(b, s)} />
            ) : (
              <span
                className={`bkd-pill bkd-pill--stay${stayStatus === 'Checked In' ? '' : ' bkd-pill--stay-muted'}${stayStatus === 'Cancelled' || stayStatus === 'No Show' ? ' bkd-pill--stay-cancelled' : ''}`}
              >
                {stayStatus === 'Checked In' && <span className="bkd-live-dot" aria-hidden="true" />}
                {t(STAY_LABELS[stayStatus])}
              </span>
            )}
          </div>
        </div>

        <div className="bkd-card__ident">
          <div style={{ minWidth: 0 }}>
            <h3 className="bkd-card__name">
              <Link
                to={clientProfileLink(b.clientId, b.clientName)}
                className="bkd-card__name-link"
                onClick={(e) => e.stopPropagation()}
              >
                {b.clientName}
              </Link>
              {flag && <span className="bkd-card__flag">{flag}</span>}
            </h3>
            {metaLine && <span className="bkd-card__meta" dir="auto">{metaLine}</span>}
          </div>
          <Msi name={deco} size={24} cls="bkd-card__deco" />
        </div>

        <div className="bkd-card__tags">
          {b.bookingSource && <span className="bkd-tag bkd-tag--p">{b.bookingSource}</span>}
          {b.mealPlan && (
            <span className="bkd-tag bkd-tag--t">
              {isMealPlanOption(b.mealPlan) ? t(mealPlanKey(b.mealPlan)) : b.mealPlan}
            </span>
          )}
          <span className="bkd-tag bkd-tag--dim">
            {t('bookings.guestsRooms')
              .replace('{guests}', formatNumber(b.guests, 0))
              .replace('{rooms}', formatNumber(b.rooms, 0))}
          </span>
        </div>

        <div className="bkd-accom">
          <div className="bkd-accom__line bkd-accom__line--hotel">
            <Msi name="domain" size={14} />
            <span className="bkd-accom__name">{b.hotelName}</span>
          </div>
          {b.roomType?.trim() && (
            <div className="bkd-accom__room" dir="auto">{b.roomType}</div>
          )}
          <div className="bkd-accom__dates">
            <span className="bkd-accom__range">
              <Msi name="date_range" size={12} />
              <span>
                <strong className="bkd-accom__dates-strong" dir="ltr">{formatDate(b.checkIn)}</strong>
                {' â†’ '}
                <strong className="bkd-accom__dates-strong" dir="ltr">{formatDate(b.checkOut)}</strong>
              </span>
            </span>
            <span className="bkd-accom__nights">
              {nights} {t('table.nights')}
            </span>
          </div>
        </div>
      </div>

      <div className="bkd-card__foot">
        <div>
          <span className="bkd-card__money-label">{t('bookings.totalNetAmount')}</span>
          <span className="bkd-card__money">
            {formatMoney(b.totalAmount, b.totalCurrency, currencies)} <small>{b.totalCurrency}</small>
          </span>
        </div>
        <div className="bkd-card__actionrow" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="bkd-act-icon bkd-act-icon--wa"
            onClick={() => onWhatsApp(b)}
            title={t('whatsapp.send')}
            aria-label={`${t('whatsapp.send')} ${b.clientName}`}
          >
            <Msi name="chat" size={16} />
          </button>
          <button
            type="button"
            className="bkd-act-icon bkd-act-icon--pdf"
            onClick={() => onInvoice(b)}
            title={t('invoice.generate')}
            aria-label={`${t('invoice.generate')} ${b.clientName}`}
          >
            <Msi name="picture_as_pdf" size={16} />
          </button>
          {mayModify && (
            <button
              type="button"
              className="bkd-act-icon"
              onClick={() => onEdit(b)}
              title={t('common.edit')}
              aria-label={`${t('common.edit')} ${b.clientName}`}
            >
              <Msi name="edit" size={16} />
            </button>
          )}
          {mayModify && <CardMoreMenu archived={archived} onArchive={() => onToggleArchive(b)} onDelete={() => onDelete(b)} t={t} />}
        </div>
      </div>
    </article>
  );
}
