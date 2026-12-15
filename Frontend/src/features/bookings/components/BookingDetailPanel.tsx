import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Booking, Currency, CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { formatMoney, formatDate } from '@/shared/utils/format';
import { clientProfileLink } from '@/shared/utils/clientProfile';
import { resolveUploadUrl } from '@/shared/config';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppSelector } from '@/shared/store/hooks';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { normalizePhoneForWhatsApp, buildWhatsAppLink } from '@/shared/utils/messaging/whatsapp';
import { buildReminderWithTemplates, reminderSnapFromBooking } from '@/shared/utils/messaging/reminderMessage';
import { mealPlanKey, isMealPlanOption } from '@/shared/utils/mealPlan';
import {
  IconWhatsApp,
  IconMail,
  IconFileText,
  IconEdit,
  IconTrash,
  IconBuilding,
  IconGlobe,
  IconWallet,
  IconBed,
  IconDoor,
  IconBriefcase,
  IconClock,
  IconCheckCircle,
  IconTrendUp,
  IconCar,
  IconDots,
  IconLock,
  DualMoney,
  Modal,
  StayBadge,
} from '@/shared/components/ui';
import './bookings.css';

interface DetailActions {
  onWhatsApp: (booking: Booking) => void;
  onEmail: (booking: Booking) => void;
  onInvoice: (booking: Booking) => void;
  onEdit: (booking: Booking) => void;
  onDelete: (booking: Booking) => void;
}

function nightsBetween(checkIn: string, checkOut: string): number | null {
  const a = new Date(`${checkIn}T00:00:00`).getTime();
  const b = new Date(`${checkOut}T00:00:00`).getTime();
  const d = Math.round((b - a) / 86400000);
  return Number.isFinite(d) && d >= 0 ? d : null;
}

function Chip({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="bk-detail__chip">
      {icon}
      {children}
    </span>
  );
}

function MoneyStat({
  label,
  value,
  sub,
  tone = '',
  accent = '',
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
  accent?: 'success' | 'danger' | '';
  icon?: ReactNode;
}) {
  return (
    <div className="bk-mstat">
      <div className="bk-mstat__head">
        <p className="bk-mstat__label">
          {label}
        </p>
        {icon && (
          <span
            className={`bk-mstat__icon ${accent ? `bk-mstat__icon--${accent}` : ''}`}
            aria-hidden
          >
            {icon}
          </span>
        )}
      </div>
      <p className={`bk-mstat__value ${tone}`} dir="ltr">
        {value}
      </p>
      {sub && (
        <p className="bk-mstat__sub" dir="ltr">
          ≈ {sub}
        </p>
      )}
    </div>
  );
}

export function BookingDetailContent({
  booking,
  base,
  rates,
  currencies,
  onWhatsApp,
  onEmail,
  onInvoice,
  onEdit,
  onDelete,
}: {
  booking: Booking;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
} & DetailActions) {
  const { t } = useI18n();
  const b = booking;
  const totals = bookingTotals(b, base, rates);
  // Ownership gate (UX only — the backend enforces the same rule with 403s).
  const { canModify } = useRecordPermissions();
  const mayModify = canModify(b.bookedById);
  const nights = nightsBetween(b.checkIn, b.checkOut);
  const paid = totals.remaining <= 0.001;
  const partial = b.amountPaid > 0;
  const statusKey = paid ? 'table.paidFull' : partial ? 'table.paidPartial' : 'table.unpaid';
  const statusCls = paid
    ? 'bk-detail__status--paid'
    : partial
      ? 'bk-detail__status--partial'
      : 'bk-detail__status--unpaid';

  const paidPct =
    b.totalAmount > 0
      ? Math.max(0, Math.min(100, (b.amountPaid / b.totalAmount) * 100))
      : 0;
  const paidBar = paid
    ? 'bk-detail__bar-fill--success'
    : partial
      ? 'bk-detail__bar-fill--warning'
      : 'bk-detail__bar-fill--danger';

  return (
    <div className="bk-detail">
      {/* Client banner */}
      <div className="bk-banner">
        <div className="bk-banner__inner">
          <div className="bk-banner__client">
            <div className="bk-banner__avatar">
              {b.clientName.charAt(0).toUpperCase()}
            </div>
            <div className="bk-banner__text">
              <Link to={clientProfileLink(b.clientId, b.clientName)} className="client-link">
                <p className="bk-banner__name">{b.clientName}</p>
              </Link>
              {b.clientPhone && (
                <p className="bk-banner__sub" dir="ltr">
                  {b.clientPhone}
                </p>
              )}
              <p className="bk-banner__sub">{b.hotelName}</p>
            </div>
          </div>
          <div className="bk-banner__side">
            <span
              className="bk-banner__number"
              dir="ltr"
            >
              {b.bookingNumber ?? '—'}
            </span>
            <span className="bk-banner__status">
              {t(statusKey)}
            </span>
            <StayBadge status={b.stayStatus} />
          </div>
        </div>
        <div className="bk-banner__stay-grid">
          {[
            { label: t('table.checkIn'), value: formatDate(b.checkIn) },
            { label: t('table.checkOut'), value: formatDate(b.checkOut) },
            { label: t('table.nights'), value: nights !== null ? String(nights) : '—' },
            { label: `${t('table.guests')} / ${t('table.rooms')}`, value: `${b.guests} / ${b.rooms}` },
          ].map((it) => (
            <div key={it.label} className="bk-banner__stay-item">
              <p className="bk-banner__stay-label">
                {it.label}
              </p>
              <p className="bk-banner__stay-value" dir="ltr">
                {it.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Stay chips */}
      {(b.hotelBookingNo ||
          b.bookingSource ||
          b.mealPlan ||
          b.roomType ||
          b.clientNationality ||
          b.bookedBy ||
          b.complimentaryPickup ||
          b.passportPhoto ||
          (b.stayStatus === 'Cancelled' && b.cancellationReason)) && (
        <div className="bk-detail__chips">
          {b.stayStatus === 'Cancelled' && b.cancellationReason && (
            <Chip icon={<IconClock className="icon--sm bk-detail__chip-icon" />}>
              {t('stayStatus.cancellationReason')}: <span dir="auto">{b.cancellationReason}</span>
            </Chip>
          )}
          {b.passportPhoto && (
            <span className="bk-detail__chip bk-detail__chip--photo">
              <img
                src={resolveUploadUrl(b.passportPhoto)}
                alt=""
                width={36}
                height={36}
                loading="lazy"
                decoding="async"
                className="bk-detail__chip-photo"
              />
            </span>
          )}
          {b.hotelBookingNo && (
            <Chip icon={<IconFileText className="icon--sm bk-detail__chip-icon" />}>
              <span dir="ltr">{t('table.hotelBookingNo')}: {b.hotelBookingNo}</span>
            </Chip>
          )}
          {b.bookingSource && (
            <Chip icon={<IconGlobe className="icon--sm bk-detail__chip-icon" />}>
              {t('table.bookingSource')}: <span dir="auto">{b.bookingSource}</span>
            </Chip>
          )}
          {b.mealPlan && (
            <Chip icon={<IconDoor className="icon--sm bk-detail__chip-icon" />}>
              <span dir="auto">
                {isMealPlanOption(b.mealPlan) ? t(mealPlanKey(b.mealPlan)) : b.mealPlan}
              </span>
            </Chip>
          )}
          {b.roomType && (
            <Chip icon={<IconBed className="icon--sm bk-detail__chip-icon" />}>
              <span dir="auto">{b.roomType}</span>
            </Chip>
          )}
          {b.clientNationality && (
            <Chip icon={<IconGlobe className="icon--sm bk-detail__chip-icon" />}>
              <span dir="auto">{b.clientNationality}</span>
            </Chip>
          )}
          {b.bookedBy && (
            <Chip icon={<IconBriefcase className="icon--sm bk-detail__chip-icon" />}>
              {t('table.bookedBy')}: {b.bookedBy}
            </Chip>
          )}
          {b.complimentaryPickup && (
            <Chip icon={<IconCar className="icon--sm bk-detail__chip-icon--success" />}>
              {t('bookings.pickupBadge')}
            </Chip>
          )}
        </div>
      )}

      {/* Payment + profit */}
      <div className="bk-detail__grid">
        <div className="bk-detail__panel">
          <div className="bk-detail__panel-head bk-detail__panel-head--between">
            <div className="bk-detail__panel-head">
              <IconWallet className="icon--sm bk-detail__panel-icon" />
              <p className="bk-detail__panel-label">
                {t('table.paymentProgress')}
              </p>
            </div>
            <span className="bk-detail__pct" dir="ltr">
              {Math.round(paidPct)}%
            </span>
          </div>
          <div className="bk-detail__bar">
            <div
              className={`bk-detail__bar-fill ${paidBar}`}
              style={{ width: `${paidPct}%` }}
            />
          </div>
          <div className="bk-detail__panel-foot">
            <span className={`bk-detail__status ${statusCls}`}>{t(statusKey)}</span>
            {totals.remaining > 0.001 && (
              <span className="bk-detail__remaining" dir="ltr">
                {t('table.remaining')}: {formatMoney(totals.remaining, b.totalCurrency, currencies)}
              </span>
            )}
          </div>
        </div>

        <div className="bk-detail__panel">
          <div className="bk-detail__panel-head">
            <IconTrendUp
              className={`icon--sm ${
                totals.profitBase < 0 ? 'bk-detail__panel-icon--danger' : 'bk-detail__panel-icon--success'
              }`}
            />
            <p className="bk-detail__panel-label">
              {t('table.profit')}
            </p>
          </div>
          <div className="bk-detail__dual">
            <DualMoney
              baseAmount={totals.profitBase}
              base={base}
              rates={rates}
              currencies={currencies}
            />
          </div>
          <p className="bk-detail__check">
            <IconCheckCircle
              className={`icon--sm ${
                paid ? 'bk-detail__panel-icon--success' : 'bk-detail__panel-icon--warning'
              }`}
            />
            <span className="bk-detail__check-name">{t(statusKey)}</span>
          </p>
        </div>
      </div>

      {/* Money grid */}
      <div className="bk-detail__money-grid">
        <MoneyStat
          label={t('table.totalAmount')}
          value={formatMoney(b.totalAmount, b.totalCurrency, currencies)}
          sub={formatMoney(totals.totalBase, base, currencies)}
          icon={<IconWallet className="icon--sm" />}
        />
        <MoneyStat
          label={t('table.amountPaid')}
          value={formatMoney(b.amountPaid, b.totalCurrency, currencies)}
          sub={formatMoney(totals.paidBase, base, currencies)}
          tone="bk-mstat__value--success"
          accent="success"
          icon={<IconCheckCircle className="icon--sm" />}
        />
        <MoneyStat
          label={t('table.remaining')}
          value={formatMoney(totals.remaining, b.totalCurrency, currencies)}
          sub={formatMoney(totals.remainingBase, base, currencies)}
          tone={totals.remaining > 0.001 ? 'bk-mstat__value--danger' : 'bk-mstat__value--success'}
          accent={totals.remaining > 0.001 ? 'danger' : 'success'}
          icon={<IconClock className="icon--sm" />}
        />
        <MoneyStat
          label={t('table.hotelCost')}
          value={formatMoney(b.hotelCost, b.hotelCostCurrency, currencies)}
          sub={formatMoney(totals.costBase, base, currencies)}
          icon={<IconBuilding className="icon--sm" />}
        />
      </div>

      {b.secretCode && (
        <div className="bk-detail__notes">
          <p className="bk-detail__notes-label">
            <IconLock className="icon--xs" style={{ verticalAlign: '-2px', marginRight: 4 }} />
            {t('form.secretCode')}
          </p>
          <p className="bk-detail__notes-text">
            {b.secretCode}
          </p>
        </div>
      )}

      {b.notes && (
        <div className="bk-detail__notes">
          <p className="bk-detail__notes-label">
            {t('table.notes')}
          </p>
          <p className="bk-detail__notes-text" dir="auto">
            {b.notes}
          </p>
        </div>
      )}

      {b.hotelEmailsSent && b.hotelEmailsSent.length > 0 && (
        <div className="bk-detail__emails">
          <p className="bk-detail__emails-label">
            {t('hotelEmail.logTitle')}
          </p>
          <ul className="bk-detail__emails-list">
            {b.hotelEmailsSent.map((e, i) => (
              <li key={i} className="bk-detail__emails-item">
                <span className="bk-detail__emails-item-date">{formatDate(e.preparedAt)}</span>
                <span className="bk-detail__emails-item-to">{e.toLabel || e.toEmail}</span>
                <span className="bk-detail__emails-item-subject">{e.subject}</span>
                <span className="bk-detail__emails-item-by">{e.preparedBy}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Footer actions: emphasized toolbar + full-width primary CTA */}
      <div className="bk-detail__actions">
        <div className="bk-detail__actions-bar">
          <div className="bk-card__actions-group bk-card__actions-group--primary">
            <button
              onClick={() => onWhatsApp(b)}
              className="ex-icon-btn ex-icon-btn--whatsapp"
              title={t('whatsapp.send')}
              aria-label={`${t('whatsapp.send')} ${b.clientName}`}
            >
              <IconWhatsApp className="icon--sm" />
            </button>
            <button
              onClick={() => onInvoice(b)}
              className="ex-icon-btn ex-icon-btn--invoice"
              title={t('invoice.generate')}
              aria-label={`${t('invoice.generate')} ${b.clientName}`}
            >
              <IconFileText className="icon--sm" />
            </button>
          </div>

          <div className="bk-card__actions-group bk-card__actions-group--secondary">
            <EmployeeReminderButton booking={b} />
            <button
              onClick={() => onEmail(b)}
              className="ex-icon-btn ex-icon-btn--email"
              title={t('hotelEmail.send')}
              aria-label={`${t('hotelEmail.send')} ${b.clientName}`}
            >
              <IconMail className="icon--sm" />
            </button>
            {mayModify && (
              <button
                onClick={() => onEdit(b)}
                className="ex-icon-btn ex-icon-btn--edit"
                title={t('common.edit')}
                aria-label={`${t('common.edit')} ${b.clientName}`}
              >
                <IconEdit className="icon--sm" />
              </button>
            )}
            {mayModify && <DetailMoreMenu t={t} onDelete={() => onDelete(b)} />}
          </div>
        </div>

        <button onClick={() => onInvoice(b)} className="btn btn--primary bk-detail__voucher-btn">
          <IconFileText className="icon--sm" />
          {t('bookings.generateVoucher')}
        </button>
      </div>
    </div>
  );
}

export function BookingDetailModal({
  open,
  booking,
  base,
  rates,
  currencies,
  onClose,
  onWhatsApp,
  onEmail,
  onInvoice,
  onEdit,
  onDelete,
}: {
  open: boolean;
  booking: Booking | null;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  onClose: () => void;
} & DetailActions) {
  const { t } = useI18n();
  if (!open || !booking) return null;
  return (
    <Modal open onClose={onClose} title={t('table.details')} size="lg">
      <BookingDetailContent
        booking={booking}
        base={base}
        rates={rates}
        currencies={currencies}
        onWhatsApp={onWhatsApp}
        onEmail={onEmail}
        onInvoice={onInvoice}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </Modal>
  );
}

/* ── Employee reminder button (WhatsApp to booked-by staff) ──── */

function EmployeeReminderButton({ booking }: { booking: Booking }) {
  const { t, lang } = useI18n();
  const employees = useAppSelector((s) => s.employees.employees);
  const agency = useAppSelector((s) => s.settings.agency);
  const templates = useAppSelector((s) => s.messages.templates);

  const employee = useMemo(
    () => (booking.bookedById ? employees.find((e) => e._id === booking.bookedById) : null),
    [booking.bookedById, employees],
  );

  const reminderMessage = useMemo(
    () => buildReminderWithTemplates(templates, reminderSnapFromBooking(booking), lang),
    [templates, booking, lang],
  );

  const whatsappUrl = useMemo(() => {
    // Linked employee → their own WhatsApp. Never falls back to the client.
    if (employee) {
      if (!employee.phone || !employee.defaultCountryCode) return null;
      const normalized = normalizePhoneForWhatsApp(employee.phone, employee.defaultCountryCode);
      if (!normalized) return null;
      return buildWhatsAppLink(normalized, reminderMessage);
    }
    // No linked staff → the agency is the booked-by entity; use its WhatsApp.
    const agencyPhone = agency?.whatsapp;
    const agencyCC = agency?.defaultCountryCode;
    if (!agencyPhone || !agencyCC) return null;
    const normalized = normalizePhoneForWhatsApp(agencyPhone, agencyCC);
    if (!normalized) return null;
    return buildWhatsAppLink(normalized, reminderMessage);
  }, [employee, agency, reminderMessage]);

  if (!whatsappUrl) return null;

  return (
    <button
      onClick={() => window.open(whatsappUrl, '_blank', 'noopener,noreferrer')}
      className="ex-icon-btn ex-icon-btn--remind"
      title={t('whatsapp.remindEmployee')}
      aria-label={`${t('whatsapp.remindEmployee')} ${booking.bookedBy}`}
    >
      <IconBriefcase className="icon--sm" />
    </button>
  );
}

/* ── Overflow menu: destructive action tucked away (matches card) ──── */

function DetailMoreMenu({
  onDelete,
  t,
}: {
  onDelete: () => void;
  t: (key: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="bk-card__menu" ref={menuRef}>
      <button
        type="button"
        className="ex-icon-btn bk-card__menu-btn"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('common.actions')}
        aria-label={t('common.actions')}
      >
        <IconDots className="icon--sm" />
      </button>

      {open && (
        <div className="bk-card__menu-list" role="menu">
          <button
            type="button"
            className="bk-card__menu-item bk-card__menu-item--danger"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onDelete();
            }}
          >
            <IconTrash className="icon--sm" />
            <span>{t('common.delete')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
