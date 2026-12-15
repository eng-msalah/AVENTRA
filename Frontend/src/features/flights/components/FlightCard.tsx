import { Link } from 'react-router-dom';
import type { Booking, CurrencyCode, Flight } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import type { StatusKind } from '../flightsView';

const statusMeta = (t: (key: string) => string) =>
  ({
    archived: { ic: 'inventory_2', tone: 'muted', label: t('flights.ops.status.archived') },
    completed: { ic: 'flight_land', tone: 'muted', label: t('flights.ops.status.completed') },
    today: { ic: 'flight_takeoff', tone: 's', label: t('flights.ops.status.today') },
    scheduled: { ic: 'flight', tone: 'p', label: t('flights.ops.status.scheduled') },
    unpaid: { ic: 'priority_high', tone: 'error', label: t('flights.ops.status.unpaid') },
  }) satisfies Record<StatusKind, { ic: string; tone: string; label: string }>;

interface FlightCardProps {
  flight: Flight;
  base: CurrencyCode;
  rates: RateMap;
  unpaidIds: Set<string>;
  today: string;
  airlineName: Map<string, string>;
  bookings: Booking[];
  onEdit: (flight: Flight) => void;
  onToggleArchive: (flight: Flight) => void;
  onDelete: (flight: Flight) => void;
  onWhatsApp: (flight: Flight) => void;
  onPrintInvoice: (flight: Flight) => void;
}

export function FlightCard({
  flight: f,
  base,
  rates,
  unpaidIds,
  today,
  airlineName,
  bookings,
  onEdit,
  onToggleArchive,
  onDelete,
  onWhatsApp,
  onPrintInvoice,
}: FlightCardProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();
  const { canModify } = useRecordPermissions();

  const totals = flightTotals(f, base, rates);
  const kind: StatusKind = f.archived
    ? 'archived'
    : unpaidIds.has(f._id)
      ? 'unpaid'
      : f.departureDate === today
        ? 'today'
        : f.departureDate && f.departureDate > today
          ? 'scheduled'
          : 'completed';
  const meta = statusMeta(t)[kind];
  const mayModify = canModify(f.bookedById);
  const aircraft = f.ticketClass
    ? t(`flight.class.${f.ticketClass}`)
    : t(f.flightType === 'round-trip' ? 'flight.tripType.roundtrip' : 'flight.tripType.oneway');
  const paid = f.amountPaid ?? 0;
  const pct = f.clientPrice > 0 ? (paid / f.clientPrice) * 100 : 0;
  const tone = pct >= 99 ? 's' : pct >= 50 ? 'p' : 'e';
  const muted = kind === 'archived' || kind === 'completed';
  const booking = f.linkedBookingId
    ? bookings.find((b) => b._id === f.linkedBookingId)
    : undefined;

  return (
    <article className={`flc-flight${kind === 'archived' ? ' flc-flight--archived' : ''}`}>
      <div className="flc-flight__head">
        <div className="flc-flight__id">
          <span className={`flc-flight__ic flc-flight__ic--${meta.tone}`}>
            <Msi name={meta.ic} size={24} />
          </span>
          <div className="flc-flight__idbody">
            <div className="flc-flight__idrow">
              <span className="flc-flight__code">{f.flightCode || f.flightNumber || '—'}</span>
              <span className="flc-flight__sep">|</span>
              <span className="flc-flight__airline">{airlineName.get(f.airlineId) ?? '—'}</span>
              <span className="flc-flight__class">{aircraft}</span>
            </div>
            <p className="flc-flight__meta">
              <span>
                {t('flights.ops.pnr')}:&nbsp;
                <span className="flc-flight__metaval" dir="ltr">
                  {f.pnr || '—'}
                </span>
              </span>
              <span className="flc-stat__sep">•</span>
              <span>
                {t('flights.ops.bookedBy')}:{' '}
                <span className="flc-flight__metaval">{f.bookedBy || '—'}</span>
              </span>
              {booking && (
                <>
                  <span className="flc-stat__sep">•</span>
                  <Link
                    to={`/bookings?booking=${encodeURIComponent(booking._id)}`}
                    className="flc-flight__metaval"
                  >
                    {t('flight.linkedBooking')}
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>
        <span className={`flc-flight__status flc-flight__status--${kind}`}>
          <span
            className={`flc-flight__status-dot${
              kind === 'today' || kind === 'unpaid' ? ' flc-flight__status-dot--ping' : ''
            }`}
          />
          {meta.label}
        </span>
      </div>

      <div className={`flc-corridor${muted ? ' flc-corridor--muted' : ''}`}>
        <div className="flc-corridor__end">
          <div className="flc-corridor__cityrow">
            <span className="flc-corridor__city">{f.from || '—'}</span>
          </div>
          <div className="flc-corridor__time">
            {t('flights.ops.departure')}:{' '}
            <strong dir="ltr">
              {formatDate(f.departureDate)} · {f.departureTime || '--:--'}
            </strong>
          </div>
        </div>
        <div className="flc-corridor__mid">
          <span className="flc-corridor__dur">
            {t(f.flightType === 'round-trip' ? 'flight.tripType.roundtrip' : 'flight.tripType.oneway')}
          </span>
          <div className="flc-corridor__line">
            <span className="flc-corridor__dot" />
            <span className="flc-corridor__track">
              <Msi name="airplanemode_active" size={14} cls="flc-corridor__plane" />
            </span>
            <span className="flc-corridor__dot flc-corridor__dot--end" />
          </div>
          <span className="flc-corridor__sub">
            {formatNumber(f.passengers || 0, 0)} {t('flight.passengersShort')}
          </span>
        </div>
        <div className="flc-corridor__end flc-corridor__end--end">
          <div className="flc-corridor__cityrow">
            <span className="flc-corridor__city">{f.to || '—'}</span>
          </div>
          <div className="flc-corridor__time">
            {t('flights.ops.arrival')}: <strong dir="ltr">{f.arrivalTime || '—'}</strong>
          </div>
        </div>
      </div>

      <div className="flc-flight__foot">
        <div className="flc-load">
          <div className="flc-load__top">
            <span>
              {t('flights.ops.collectedLabel')
                .replace('{paid}', formatMoney(paid, f.clientCurrency, currencies))
                .replace('{total}', formatMoney(f.clientPrice, f.clientCurrency, currencies))}
              {totals.remaining > 0.001 && (
                <>
                  {' · '}
                  {t('flights.ops.remaining')}{' '}
                  <strong dir="ltr">
                    {formatMoney(totals.remaining, f.clientCurrency, currencies)}
                  </strong>
                </>
              )}
            </span>
            <span className={`flc-load__pct flc-load__pct--${tone}`}>
              {t('flights.ops.paidPct').replace('{pct}', formatNumber(pct, 0))}
            </span>
          </div>
          <div className="flc-load__bar">
            <div
              className={`flc-load__fill flc-load__fill--${tone}`}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
        </div>
        <div className="flc-acts">
          <button
            type="button"
            className="flc-act flc-act--whatsapp"
            title={t('whatsapp.send')}
            aria-label={`${t('whatsapp.send')} ${f.clientName}`}
            onClick={() => onWhatsApp(f)}
          >
            <Msi name="chat" size={16} />
          </button>
          <button
            type="button"
            className="flc-act flc-act--invoice"
            title={t('invoice.generate')}
            aria-label={`${t('invoice.generate')} ${f.clientName}`}
            onClick={() => onPrintInvoice(f)}
          >
            <Msi name="receipt_long" size={16} />
          </button>
          {mayModify && (
            <button
              type="button"
              className="flc-act flc-act--edit"
              title={t('common.edit')}
              aria-label={`${t('common.edit')} ${f.clientName}`}
              onClick={() => onEdit(f)}
            >
              <Msi name="edit" size={16} />
            </button>
          )}
          {mayModify && (
            <button
              type="button"
              className={`flc-act ${f.archived ? 'flc-act--restore' : 'flc-act--archive'}`}
              title={t(f.archived ? 'flight.restore' : 'flight.archive')}
              aria-label={t(f.archived ? 'flight.restore' : 'flight.archive')}
              onClick={() => onToggleArchive(f)}
            >
              <Msi name={f.archived ? 'unarchive' : 'archive'} size={16} />
            </button>
          )}
          {mayModify && (
            <button
              type="button"
              className="flc-act flc-act--delete"
              title={t('common.delete')}
              aria-label={`${t('common.delete')} ${f.clientName}`}
              onClick={() => onDelete(f)}
            >
              <Msi name="delete" size={16} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
