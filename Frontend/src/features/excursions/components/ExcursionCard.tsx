import { Link } from 'react-router-dom';
import type { Booking, CurrencyCode, Excursion, ExcursionProvider } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import { TONES, initials, type StatusKind, type ToneKey } from '../excursionsView';

const statusMeta = (t: (key: string) => string) =>
  ({
    archived: { ic: 'inventory_2', tone: 'muted', label: t('excursions.ops.status.archived') },
    completed: { ic: 'flag', tone: 'muted', label: t('excursions.ops.status.completed') },
    today: { ic: 'explore', tone: 's', label: t('excursions.ops.status.today') },
    scheduled: { ic: 'event_upcoming', tone: 'p', label: t('excursions.ops.status.scheduled') },
    unpaid: { ic: 'priority_high', tone: 'error', label: t('excursions.ops.status.unpaid') },
  }) satisfies Record<StatusKind, { ic: string; tone: ToneKey | 'muted' | 'error'; label: string }>;

interface ExcursionCardProps {
  excursion: Excursion;
  index: number;
  base: CurrencyCode;
  rates: RateMap;
  unpaidIds: Set<string>;
  firstTripDate: Map<string, string>;
  today: string;
  providers: ExcursionProvider[];
  bookings: Booking[];
  onEdit: (excursion: Excursion) => void;
  onToggleArchive: (excursion: Excursion) => void;
  onDelete: (excursion: Excursion) => void;
  onWhatsApp: (excursion: Excursion) => void;
  onPrintInvoice: (excursion: Excursion) => void;
}

export function ExcursionCard({
  excursion: e,
  index,
  base,
  rates,
  unpaidIds,
  firstTripDate,
  today,
  providers,
  bookings,
  onEdit,
  onToggleArchive,
  onDelete,
  onWhatsApp,
  onPrintInvoice,
}: ExcursionCardProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();
  const { canModify } = useRecordPermissions();

  const totals = excursionTotals(e, base, rates);
  const trips = getExcursionTrips(e);
  const primary = trips[0];
  const kind: StatusKind = e.archived
    ? 'archived'
    : unpaidIds.has(e._id)
      ? 'unpaid'
      : (() => {
          const d = firstTripDate.get(e._id);
          if (d === today) return 'today';
          if (d && d > today) return 'scheduled';
          return 'completed';
        })();
  const meta = statusMeta(t)[kind];
  const mayModify = canModify(e.bookedById);
  const provider = providers.find((p) => p._id === e.providerId);
  const booking = e.linkedBookingId
    ? bookings.find((b) => b._id === e.linkedBookingId)
    : undefined;
  const tone = TONES[index % TONES.length];
  const paid = e.amountPaid ?? 0;
  const pct = e.clientPrice > 0 ? (paid / e.clientPrice) * 100 : 0;
  const route = trips.map((tr) => tr.tripType).join(' + ') || '—';

  return (
    <article className={`exo-card${kind === 'archived' ? ' exo-card--archived' : ''}`}>
      <span className={`exo-card__strip exo-card__strip--${tone}`} aria-hidden="true" />
      <div className="exo-card__head">
        <div className="exo-card__id">
          <span className={`exo-card__ref exo-card__ref--${tone}`} dir="ltr">
            {e.excursionNumber ?? '—'}
          </span>
          <span className="exo-card__sep">/</span>
          <span className="exo-card__route">{route}</span>
        </div>
        <div className="exo-card__badges">
          {trips.length > 1 && (
            <span className="exo-badge exo-badge--t">
              {t('excursions.ops.card.stops').replace('{count}', String(trips.length))}
            </span>
          )}
          <span className={`exo-status exo-status--${kind}`}>
            <span
              className={`exo-status__dot${
                kind === 'today' || kind === 'unpaid' ? ' exo-status__dot--ping' : ''
              }`}
            />
            {meta.label}
          </span>
        </div>
      </div>

      <div className="exo-tel">
        <div className="exo-tel__item">
          <Msi name="schedule" size={16} cls="exo-tel__ic" />
          <span className="exo-tel__val" dir="ltr">
            {primary ? `${formatDate(primary.tripDate)} · ${primary.tripTime || '--:--'}` : '—'}
          </span>
        </div>
        <div className="exo-tel__item">
          <Msi name="pin_drop" size={16} cls="exo-tel__ic exo-tel__ic--s" />
          <span className="exo-tel__label">{t('excursions.ops.card.provider')}:</span>
          <span className="exo-tel__val">{provider?.providerName ?? '—'}</span>
        </div>
        <div className="exo-tel__item">
          <Msi name="group" size={16} cls="exo-tel__ic exo-tel__ic--p" />
          <span className="exo-tel__label">{t('excursion.guests')}:</span>
          <span className="exo-tel__val exo-tel__val--p">
            {formatNumber(e.guests || 0, 0)}
          </span>
        </div>
      </div>

      <div className="exo-specs">
        <div className="exo-spec">
          <span className="exo-spec__label exo-label">{t('excursions.ops.card.lead')}</span>
          <div className="exo-spec__row">
            <span className={`exo-avatar exo-avatar--${tone}`}>
              {initials(provider?.providerName ?? e.clientName)}
            </span>
            <div className="exo-spec__body">
              <span className="exo-spec__name">{provider?.providerName ?? '—'}</span>
              <span className="exo-spec__meta">
                {provider?.contactPerson ||
                  provider?.contactPhone ||
                  t('excursions.ops.card.noContact')}
              </span>
            </div>
          </div>
        </div>
        <div className="exo-spec">
          <span className="exo-spec__label exo-label">{t('excursions.ops.card.escrow')}</span>
          <div className="exo-spec__split">
            <div className="exo-spec__col">
              <span className="exo-spec__amount">
                {formatNumber(e.guests || 0, 0)} {t('excursions.ops.card.pax')}
              </span>
              <span className="exo-spec__tag exo-spec__tag--p">
                {t('excursion.clientPrice')}
              </span>
            </div>
            <div className="exo-spec__col exo-spec__col--end">
              <span className="exo-spec__amount exo-spec__amount--s" dir="ltr">
                {formatMoney(e.clientPrice, e.clientCurrency, currencies)}
              </span>
              <span className="exo-spec__tag exo-spec__tag--s">
                {totals.remaining > 0.001
                  ? t('excursions.ops.card.remaining')
                  : t('excursions.ops.card.settled')}
              </span>
            </div>
          </div>
        </div>
        <div className="exo-spec">
          <span className="exo-spec__label exo-label">{t('excursions.ops.card.logistics')}</span>
          <div className="exo-spec__row">
            <Msi
              name={tone === 't' ? 'hotel' : 'luggage'}
              size={22}
              cls={`exo-tel__ic exo-tel__ic--${tone === 'pf' ? 'p' : tone}`}
            />
            <div className="exo-spec__body">
              <span className="exo-spec__name">{e.hotelName || e.bookedBy || '—'}</span>
              <span className="exo-spec__meta">
                {e.hotelName
                  ? e.roomNumber
                    ? `${t('excursion.roomNumber')}: ${e.roomNumber}`
                    : t('excursion.hotelName')
                  : e.bookedBy
                    ? t('excursion.bookedBy')
                    : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="exo-card__foot">
        <div className="exo-card__meta">
          <Msi name="verified_user" size={16} />
          <span dir="ltr">
            {t('excursions.ops.card.ref')}: {e.excursionNumber ?? '—'}
          </span>
          {booking && (
            <>
              <span className="exo-stat__sep">·</span>
              <Link
                to={`/bookings?booking=${encodeURIComponent(booking._id)}`}
                className="exo-card__meta-link"
                onClick={(ev) => ev.stopPropagation()}
              >
                <Msi name="link" size={14} />
                {t('excursion.linkedBooking')}
              </Link>
            </>
          )}
          {e.convertedInquiryId && (
            <>
              <span className="exo-stat__sep">·</span>
              <Link to="/inquiries" className="exo-card__meta-link">
                <Msi name="link" size={14} />
                {t('inquiries.convertedFrom')}
              </Link>
            </>
          )}
        </div>
        <div className="exo-acts">
          <button
            type="button"
            className="exo-act exo-act--icon exo-act--whatsapp"
            title={t('whatsapp.send')}
            aria-label={`${t('whatsapp.send')} ${e.clientName}`}
            onClick={() => onWhatsApp(e)}
          >
            <Msi name="chat" size={16} />
          </button>
          <button
            type="button"
            className="exo-act exo-act--icon exo-act--invoice"
            title={t('invoice.generate')}
            aria-label={`${t('invoice.generate')} ${e.clientName}`}
            onClick={() => onPrintInvoice(e)}
          >
            <Msi name="description" size={16} />
          </button>
          {mayModify && (
            <button
              type="button"
              className="exo-act exo-act--edit"
              title={t('common.edit')}
              aria-label={`${t('common.edit')} ${e.clientName}`}
              onClick={() => onEdit(e)}
            >
              <Msi name="edit" size={16} />
              {t('common.edit')}
            </button>
          )}
          {mayModify && (
            <button
              type="button"
              className={`exo-act exo-act--icon ${e.archived ? 'exo-act--restore' : 'exo-act--archive'}`}
              title={t(e.archived ? 'excursion.restore' : 'excursion.archive')}
              aria-label={t(e.archived ? 'excursion.restore' : 'excursion.archive')}
              onClick={() => onToggleArchive(e)}
            >
              <Msi name={e.archived ? 'unarchive' : 'archive'} size={16} />
            </button>
          )}
          {mayModify && (
            <button
              type="button"
              className="exo-act exo-act--icon exo-act--delete"
              title={t('common.delete')}
              aria-label={`${t('common.delete')} ${e.clientName}`}
              onClick={() => onDelete(e)}
            >
              <Msi name="delete" size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="exo-stat__bar" aria-hidden="true" style={{ marginTop: 0 }}>
        <div
          className={`exo-stat__bar-fill exo-stat__bar-fill--${pct >= 99 ? 's' : pct >= 50 ? 'p' : 'e'}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </article>
  );
}
