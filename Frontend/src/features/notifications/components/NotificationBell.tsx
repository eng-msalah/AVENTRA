import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { normalizePhoneForWhatsApp, buildWhatsAppLink, buildBookingRecipient } from '@/shared/utils/messaging/whatsapp';
import { buildReminderSummary, buildReminderWithTemplates } from '@/shared/utils/messaging/reminderMessage';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { normalizeDate } from '@/shared/utils/dateNormalize';
import { useNotificationsWs } from '@/features/notifications/useNotificationsWs';
import {
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearPastNotifications,
} from '@/features/notifications/notificationsSlice';
import {
  IconArrowRight, IconBell, IconBuilding, IconCalendar, IconCheck, IconClock, IconClose,
  IconHistory, IconMoon, IconPlane, IconTrash, IconUser, IconUsers, IconWhatsApp,
} from '@/shared/components/ui';
import type { Notification } from '@/shared/types';

type NotificationCategory = 'all' | 'bookings' | 'settlements' | 'flights' | 'system';
const NOTIFICATION_CATEGORIES: NotificationCategory[] = ['all', 'bookings', 'settlements', 'flights', 'system'];

function categoryOf(notification: Notification): Exclude<NotificationCategory, 'all'> {
  const type = notification.type.toLowerCase();
  if (type.includes('settlement') || type.includes('payment')) return 'settlements';
  if (type.includes('flight')) return 'flights';
  if (type.includes('transfer') || type.includes('excursion') || type.includes('trip') || type.includes('booking') || type.includes('check_in') || type.includes('check-in')) return 'bookings';
  return 'system';
}

function notificationCheckIn(notification: Notification): string | null {
  const booking = typeof notification.bookingId === 'object' ? notification.bookingId : null;
  const date = booking?.checkIn || notification.checkIn || '';
  return date ? normalizeDate(date) : null;
}

function formatNotificationAge(createdAt: string, locale: string): string {
  const timestamp = Date.parse(createdAt);
  if (!Number.isFinite(timestamp)) return '';
  const minutes = Math.round((timestamp - Date.now()) / 60_000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'narrow' });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour');
  return formatter.format(Math.round(hours / 24), 'day');
}

function formatNotificationAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function formatShortDate(value: string | null | undefined, locale: string): string {
  if (!value) return '';
  const normalized = normalizeDate(value) || value;
  const d = new Date(`${normalized.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}

function nightsBetween(checkIn?: string | null, checkOut?: string | null): number | null {
  if (!checkIn || !checkOut) return null;
  const a = new Date(`${checkIn.slice(0, 10)}T00:00:00`);
  const b = new Date(`${checkOut.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  const n = Math.round((b.getTime() - a.getTime()) / 86400000);
  return n > 0 ? n : null;
}

export function NotificationBell() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const notifications = useAppSelector((s) => s.notifications.notifications);
  const unreadCount = useAppSelector((s) => s.notifications.unreadCount);
  const notificationsLoading = useAppSelector((s) => s.notifications.loading);
  const notificationsError = useAppSelector((s) => s.notifications.error);
  const connectionStatus = useAppSelector((s) => s.notifications.connectionStatus);

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<NotificationCategory>('all');
  const wrapRef = useRef<HTMLDivElement>(null);
  const counts = useMemo(() => ({
    all: notifications.length,
    bookings: notifications.filter((item) => categoryOf(item) === 'bookings').length,
    settlements: notifications.filter((item) => categoryOf(item) === 'settlements').length,
    flights: notifications.filter((item) => categoryOf(item) === 'flights').length,
    system: notifications.filter((item) => categoryOf(item) === 'system').length,
  }), [notifications]);
  const visibleNotifications = useMemo(
    () => category === 'all' ? notifications : notifications.filter((item) => categoryOf(item) === category),
    [notifications, category],
  );

  useNotificationsWs();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const handleMarkRead = useCallback((id: string) => { void dispatch(markNotificationRead(id)); }, [dispatch]);
  const handleMarkAllRead = useCallback(() => { void dispatch(markAllNotificationsRead()); }, [dispatch]);
  const handleClearPast = useCallback(() => {
    if (!window.confirm(t('notifications.clearPastConfirm'))) return;
    void dispatch(clearPastNotifications());
  }, [dispatch, t]);
  const handleDelete = useCallback((id: string) => { void dispatch(deleteNotification(id)); }, [dispatch]);

  const liveLabel = connectionStatus === 'connected' ? (t('notifications.liveGatewaySync') || 'Live Gateway Sync')
    : connectionStatus === 'reconnecting' ? (t('notifications.reconnecting') || 'Reconnecting...')
    : connectionStatus === 'connecting' ? (t('notifications.connecting') || 'Connecting...')
    : (t('notifications.disconnected') || 'Disconnected');

  return (
    <div ref={wrapRef} className="notif-bell-wrap">
      <button
        className="home-hicon home-hicon--bordered home-header__bell"
        title={t('home.notifications')}
        aria-label={t('home.notifications')}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <IconBell className="icon--md" />
        {unreadCount > 0 && <span className="home-hicon__badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-dropdown" role="menu" aria-label={t('home.notifications')}>
          <div className="notif-dropdown__head">
            <div className="notif-dropdown__identity">
              <span className="notif-dropdown__brand-icon"><IconBell /></span>
              <div className="notif-dropdown__heading-copy">
                <span className="notif-dropdown__title">{t('home.notifications')}</span>
                {unreadCount > 0 && <span className="notif-dropdown__unread-count">{unreadCount} {t('notifications.new')}</span>}
              </div>
            </div>
            <div className="notif-dropdown__head-actions">
              {unreadCount > 0 && (
                <button type="button" className="notif-dropdown__mark-all" onClick={handleMarkAllRead} title={t('notifications.markAllRead')}>
                  <IconCheck className="icon--xs" />
                  <span className="notif-dropdown__action-label">{t('notifications.markRead') || 'Mark read'}</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button type="button" className="notif-dropdown__clear-past" onClick={handleClearPast} title={t('notifications.clearPast')}>
                  <IconHistory className="icon--xs" />
                  <span className="notif-dropdown__action-label">{t('notifications.clearPast')}</span>
                </button>
              )}
              <button type="button" className="notif-dropdown__close" onClick={() => setOpen(false)} aria-label={t('common.close')}>
                <IconClose className="icon--sm" />
              </button>
            </div>
          </div>

          <div className="notif-dropdown__filters" role="tablist" aria-label={t('home.notifications')}>
            {NOTIFICATION_CATEGORIES.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={category === key}
                className={`notif-dropdown__filter${category === key ? ' notif-dropdown__filter--active' : ''}`}
                onClick={() => setCategory(key)}
              >
                <span>{t(`notifications.filter.${key}`)}</span>
                <span className="notif-dropdown__filter-count">{counts[key]}</span>
              </button>
            ))}
          </div>

          <div className="notif-dropdown__list">
            {notificationsError && <div className="notif-dropdown__empty" role="alert">{t('notifications.loadError')}</div>}
            {notifications.length === 0 && notificationsLoading && <div className="notif-dropdown__empty" role="status">{t('notifications.loading')}</div>}
            {notifications.length === 0 && !notificationsLoading && !notificationsError && <div className="notif-dropdown__empty">{t('notifications.empty')}</div>}
            {notifications.length > 0 && visibleNotifications.length === 0 && <div className="notif-dropdown__empty">{t('notifications.filterEmpty')}</div>}
            {visibleNotifications.map((n) => (
              <NotificationRow
                key={n._id}
                notification={n}
                onMarkRead={handleMarkRead}
                onDelete={handleDelete}
              />
            ))}
          </div>

          <div className="notif-dropdown__foot">
            <span className={`notif-dropdown__live notif-dropdown__live--${connectionStatus}`}>
              <span className="notif-dropdown__live-dot" />
              {liveLabel}
            </span>
            <Link to="/bookings" className="notif-dropdown__footer-link" onClick={() => setOpen(false)}>
              <span>{t('notifications.viewAllActivity')}</span>
              <IconArrowRight className="icon--xs" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationRow({ notification: n, onMarkRead, onDelete }: { notification: Notification; onMarkRead: (id: string) => void; onDelete: (id: string) => void; }) {
  const { t, lang } = useI18n();
  const waDeps = useWhatsAppDeps();
  const locale = lang === 'ar' ? 'ar' : 'en';
  const category = categoryOf(n);
  const booking = typeof n.bookingId === 'object' ? n.bookingId : null;
  const bookingId = booking?._id || (typeof n.bookingId === 'string' ? n.bookingId : n.recordType === 'bookings' ? n.recordId : undefined);
  const hotelName = booking?.hotelName || n.hotelName || '';
  const clientName = booking?.clientName || n.clientName || '';
  const bookingNumber = booking?.bookingNumber || n.bookingNumber || n.recordNumber || '';
  const checkIn = booking?.checkIn || n.checkIn || n.scheduledDate || '';
  const checkOut = booking?.checkOut || '';
  const bookedBy = booking?.bookedBy || '';
  const guests = booking?.guests;
  const rooms = booking?.rooms;
  const nights = nightsBetween(checkIn, checkOut);
  const total = typeof booking?.totalAmount === 'number' && booking.totalCurrency
    ? formatNotificationAmount(booking.totalAmount, booking.totalCurrency)
    : null;

  const templates = useAppSelector((s) => s.messages.templates);
  const reminderMessage = useMemo(() => {
    if (n.type !== 'check_in_reminder') return '';
    const snap = { clientName, hotelName, checkIn: checkIn || undefined, bookingNumber: bookingNumber || undefined, booking: booking ? {
      bookingNumber: booking.bookingNumber ?? null, hotelName: booking.hotelName ?? null, hotelBookingNo: booking.hotelBookingNo ?? null,
      bookedBy: booking.bookedBy ?? null, checkIn: booking.checkIn ?? null, checkOut: booking.checkOut ?? null, rooms: booking.rooms ?? null,
      guests: booking.guests ?? null, totalAmount: booking.totalAmount ?? null, totalCurrency: booking.totalCurrency ?? null, amountPaid: booking.amountPaid ?? null,
    } : null };
    return buildReminderWithTemplates(templates, snap, lang);
  }, [n.type, templates, clientName, hotelName, checkIn, bookingNumber, booking, lang]);

  const whatsappLink = useMemo(() => {
    if (category !== 'bookings') return null;
    const phone = n.employeePhone || '';
    const cc = n.employeeCountryCode || '';
    const normalized = normalizePhoneForWhatsApp(phone, cc);
    const msg = reminderMessage || `Booking update: ${bookingNumber} - ${clientName} - ${hotelName}`.trim();
    if (normalized) return buildWhatsAppLink(normalized, msg);
    if (n.whatsappLink) return n.whatsappLink;
    const agNorm = normalizePhoneForWhatsApp(n.agencyPhone || '', n.agencyCountryCode || '');
    if (agNorm) return buildWhatsAppLink(agNorm, msg);
    return n.agencyWhatsappLink || null;
  }, [category, n, reminderMessage, bookingNumber, clientName, hotelName]);

  const typeLabel = n.type === 'check_in_reminder' ? (t('notifications.reminder') || 'Check-in Reminder')
    : t(`notifications.created.${n.recordType || 'bookings'}`) || n.title;

  const title = n.type === 'check_in_reminder'
    ? (() => {
        const ci = notificationCheckIn(n);
        const today = new Date(); const t0 = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
        let urgency = '';
        if (ci) {
          const diffDays = Math.round((new Date(ci+'T00:00:00').getTime() - new Date(t0+'T00:00:00').getTime()) / 86400000);
          if (diffDays === 0) urgency = t('notifications.checkInToday');
          else if (diffDays === 1) urgency = t('notifications.checkInTomorrow');
          else if (diffDays > 1) urgency = t('notifications.checkInInDays').replace('{count}', String(diffDays));
          else urgency = t('notifications.checkInDaysAgo').replace('{count}', String(Math.abs(diffDays)));
        }
        return urgency ? `${urgency} ? ${clientName || t('notifications.reminder')}` : (clientName || n.title);
      })()
    : `${typeLabel}${clientName ? ` ? ${clientName}` : ''}`;

  const summary = n.type === 'check_in_reminder'
    ? buildReminderSummary({ clientName, hotelName, checkIn: checkIn || undefined, bookingNumber: bookingNumber || undefined, booking: booking as any }, lang)
    : n.body;

  const icon = category === 'flights' ? <IconPlane className="icon--md" />
    : category === 'system' ? <IconBell className="icon--md" />
    : <IconCalendar className="icon--md" />;

  const age = formatNotificationAge(n.createdAt, locale);
  const checkInLabel = formatShortDate(checkIn, locale);

  return (
    <div
      className={`notif-item${n.read ? '' : ' notif-item--unread'}`}
      role="menuitem"
      tabIndex={0}
      onClick={() => { if (!n.read) onMarkRead(n._id); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!n.read) onMarkRead(n._id); } }}
    >
      {!n.read && <span className="notif-item__accent" aria-hidden="true" />}
      <div className="notif-item__layout">
        <div className={`notif-item__icon notif-item__icon--${category}`}>{icon}</div>
        <div className="notif-item__body">
          <div className="notif-item__topline">
            <div className="notif-item__heading">
              <span className="notif-item__title">{title}</span>
              <span className={`notif-item__kind notif-item__kind--${category}`}>{typeLabel}</span>
            </div>
            <div className="notif-item__time-state">
              {age && <span className="notif-item__time">{age}</span>}
              {!n.read && <span className="notif-item__unread-dot" aria-label={t('notifications.new')} />}
            </div>
          </div>

          <div className="notif-item__meta-row">
            {hotelName && <span className="notif-item__meta-pill"><IconBuilding className="icon--xs" /><span>{hotelName}</span></span>}
            {checkInLabel && <span className="notif-item__meta-pill"><IconCalendar className="icon--xs" /><span>{t('notifications.checkIn')}: {checkInLabel}</span></span>}
            {typeof guests === 'number' && guests > 0 && <span className="notif-item__meta-pill"><IconUsers className="icon--xs" /><span>{guests} {guests === 1 ? (t('common.guest') || 'Guest') : (t('common.guests') || 'Guests')}</span></span>}
            {typeof nights === 'number' && <span className="notif-item__meta-pill"><IconMoon className="icon--xs" /><span>{nights} {nights === 1 ? (t('common.night') || 'Night') : (t('common.nights') || 'Nights')}</span></span>}
          </div>

          <div className="notif-item__details">
            {bookingNumber && <span className="notif-item__detail">{t('notifications.bookingRef')}: <strong>{bookingNumber}</strong></span>}
            {checkInLabel && <span className="notif-item__detail">{t('notifications.checkIn')}: <strong>{checkInLabel}</strong></span>}
            {bookedBy && <span className="notif-item__detail">{t('notifications.bookedBy')}: <strong>{bookedBy}</strong></span>}
            {!bookingNumber && !checkInLabel && !bookedBy && summary && <span className="notif-item__detail">{summary}</span>}
          </div>

          <div className="notif-item__bottom">
            <div className="notif-item__bottom-left">
              {total && <span className="notif-item__amount-chip">{t('bookings.total') || 'Booking Total'}: <strong>{total}</strong></span>}
              {!total && summary && (bookingNumber || checkInLabel || bookedBy) && <span className="notif-item__summary">{summary}</span>}
              {bookingId && (
                <Link className="notif-item__link" to={`/bookings?booking=${encodeURIComponent(String(bookingId))}`} onClick={(e) => e.stopPropagation()}>
                  {t('common.openBooking') || 'Open booking'}
                </Link>
              )}
            </div>
            <div className="notif-item__actions">
              {whatsappLink && (
                <button className="notif-item__btn notif-item__btn--whatsapp" onClick={(e) => { e.stopPropagation(); window.open(whatsappLink, '_blank', 'noopener,noreferrer'); }} title={t('notifications.sendReminderToEmployee')} aria-label={t('notifications.sendReminderToEmployee')}>
                  <IconWhatsApp className="icon--xs" />
                </button>
              )}
              {!n.read && (
                <button className="notif-item__btn notif-item__btn--read" onClick={(e) => { e.stopPropagation(); onMarkRead(n._id); }} title={t('notifications.markRead')} aria-label={t('notifications.markRead')}>
                  <IconCheck className="icon--xs" />
                </button>
              )}
              <button className="notif-item__btn notif-item__btn--delete" onClick={(e) => { e.stopPropagation(); onDelete(n._id); }} title={t('notifications.delete')} aria-label={t('notifications.delete')}>
                <IconTrash className="icon--xs" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
