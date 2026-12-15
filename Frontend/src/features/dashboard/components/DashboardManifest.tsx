import type { RefObject } from 'react';
import { Link } from 'react-router-dom';
import type { Booking, CurrencyCode } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { getBookingPaymentState } from '@/features/dashboard/dashboardData';
import {
  AVATAR_CLASSES,
  PAYMENT_STYLES,
  formatDate,
  formatMoney,
  stayNights,
} from '@/features/dashboard/dashboardView';
import { Msi } from '@/shared/components/ui';

export type DashboardMenuPos = { top: number; right: number };

interface DashboardManifestProps {
  pageBookings: Booking[];
  filteredCount: number;
  syncStatus: string;
  baseCurrency: CurrencyCode;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  openMenu: string | null;
  menuPos: DashboardMenuPos | null;
  menuRef: RefObject<HTMLDivElement>;
  onToggleMenu: (id: string, trigger: HTMLElement) => void;
  onCloseMenu: () => void;
  onPrintInvoice: (booking: Booking) => void;
}

export function DashboardManifest({
  pageBookings,
  filteredCount,
  syncStatus,
  baseCurrency,
  page,
  totalPages,
  onPageChange,
  openMenu,
  menuPos,
  menuRef,
  onToggleMenu,
  onCloseMenu,
  onPrintInvoice,
}: DashboardManifestProps) {
  const { t } = useI18n();
  const fmt = (amount: number | null, currency: string) =>
    formatMoney(amount, currency, t('dashboard.console.ratesUnavailable'));

  return (
    <div className="p-6 bg-surface-container-low shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col gap-5 border border-white/5 rounded-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary border border-white/5">
            <Msi name="receipt_long" cls="text-[20px]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline-sm text-headline-sm font-semibold text-white">
                {t('dashboard.console.recentManifest')}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-secondary/10 text-secondary font-code-telemetry text-[10px] font-semibold uppercase">
                {filteredCount} {t('common.bookingsCount')}
              </span>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {t('dashboard.console.manifestSubtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container border border-white/5 text-xs font-code-telemetry text-on-surface-variant">
            <Msi name="autorenew" cls="text-[15px] text-secondary" />
            <span>{t('chrome.backendSync').replace('{status}', syncStatus)}</span>
          </div>
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-high hover:bg-surface-container-highest border border-white/5 text-secondary hover:text-white font-code-telemetry text-xs font-semibold transition-all"
          >
            <span>{t('dashboard.console.viewAllBookings')}</span>
            <Msi name="arrow_forward" cls="text-[16px]" />
          </Link>
        </div>
      </div>

      <div className="dash-console-wrap w-full overflow-x-auto rounded-2xl border border-white/5">
        <table className="dash-console-table w-full text-left font-body-md text-sm border-collapse min-w-[850px]">
          <thead>
            <tr className="bg-surface-container font-label-caps text-[10px] uppercase text-on-surface-variant tracking-wider border-b border-white/5">
              <th className="py-3.5 px-4 rounded-l-xl">{t('dashboard.console.colGuest')}</th>
              <th className="py-3.5 px-4">{t('dashboard.console.colDestination')}</th>
              <th className="py-3.5 px-4">{t('dashboard.console.colDates')}</th>
              <th className="py-3.5 px-4">{t('dashboard.console.colChannel')}</th>
              <th className="py-3.5 px-4">{t('dashboard.console.colPayment')}</th>
              <th className="py-3.5 px-4 text-right">{t('dashboard.console.colTotal')}</th>
              <th className="py-3.5 px-4 text-center rounded-r-xl">
                {t('dashboard.console.colAction')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 bg-surface-container-low/60">
            {pageBookings.map((booking, rowIndex) => {
              const paymentState = getBookingPaymentState(booking);
              const paymentStyle = PAYMENT_STYLES[paymentState];
              const initials =
                booking.clientName
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0] || '')
                  .join('')
                  .toUpperCase() || '--';
              const bookingRef = `#${booking.bookingNumber || booking._id.slice(-8).toUpperCase()}`;
              return (
                <tr key={booking._id} className="hover:bg-surface-container transition-colors">
                  <td
                    className="py-3.5 px-4"
                    data-label={t('dashboard.console.colGuest')}
                    data-primary="true"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full ${AVATAR_CLASSES[rowIndex % AVATAR_CLASSES.length]} flex items-center justify-center font-code-telemetry font-bold text-xs`}
                      >
                        {initials}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-white font-medium text-sm truncate">
                          {booking.clientName || t('dashboard.console.unnamedClient')}
                        </span>
                        <span className="font-code-telemetry text-xs text-secondary font-semibold">
                          {bookingRef}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4" data-label={t('dashboard.console.colDestination')}>
                    <div className="flex flex-col">
                      <span className="text-white font-medium text-sm">
                        {booking.hotelName || t('dashboard.console.unspecifiedProperty')}
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        {booking.roomType ||
                          t('dashboard.console.roomsGuests')
                            .replace('{rooms}', String(booking.rooms))
                            .replace('{guests}', String(booking.guests))}
                      </span>
                    </div>
                  </td>
                  <td
                    className="py-3.5 px-4 font-code-telemetry text-xs"
                    data-label={t('dashboard.console.colDates')}
                  >
                    <span className="text-white font-medium">
                      {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}
                    </span>
                    <span className="block text-on-surface-variant text-[11px]">
                      {t('dashboard.console.nightsGuests')
                        .replace('{nights}', String(stayNights(booking.checkIn, booking.checkOut)))
                        .replace('{guests}', String(booking.guests))}
                    </span>
                  </td>
                  <td className="py-3.5 px-4" data-label={t('dashboard.console.colChannel')}>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-white">
                        {booking.bookingSource || t('dashboard.console.unspecified')}
                      </span>
                      <span className="text-[10px] text-on-surface-variant">
                        {t('dashboard.console.bookedBy').replace(
                          '{name}',
                          booking.bookedBy || '—',
                        )}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4" data-label={t('dashboard.console.colPayment')}>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${paymentStyle.status} text-xs font-code-telemetry font-medium border`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${paymentStyle.dot}`} />
                      {t(paymentStyle.labelKey)}
                    </span>
                  </td>
                  <td
                    className="py-3.5 px-4 text-right font-code-telemetry font-bold text-white text-sm"
                    data-label={t('dashboard.console.colTotal')}
                  >
                    {fmt(booking.totalAmount, booking.totalCurrency)}
                  </td>
                  <td
                    className="py-3.5 px-4 text-center"
                    data-label={t('dashboard.console.colAction')}
                    data-actions="true"
                  >
                    <div className="relative inline-block">
                      <button
                        type="button"
                        data-dash-menu-trigger
                        aria-label={t('dashboard.console.actionMenu')}
                        aria-expanded={openMenu === booking._id}
                        onClick={(e) => onToggleMenu(booking._id, e.currentTarget)}
                        className="w-8 h-8 rounded-full hover:bg-surface-container-highest text-on-surface-variant hover:text-white inline-flex items-center justify-center transition-colors"
                      >
                        <Msi name="more_vert" cls="text-[18px] inline-block" />
                      </button>
                      {openMenu === booking._id && menuPos && (
                        <div
                          ref={menuRef}
                          className="dash-menu"
                          style={{ position: 'fixed', top: menuPos.top, right: menuPos.right }}
                        >
                          <Link to="/bookings" className="dash-menu__item" onClick={onCloseMenu}>
                            <Msi name="visibility" />
                            {t('dashboard.console.viewBooking')}
                          </Link>
                          <button
                            type="button"
                            className="dash-menu__item"
                            onClick={() => {
                              onCloseMenu();
                              onPrintInvoice(booking);
                            }}
                          >
                            <Msi name="download" />
                            {t('dashboard.console.downloadInvoice')}
                          </button>
                          <Link to="/clients" className="dash-menu__item" onClick={onCloseMenu}>
                            <Msi name="person" />
                            {t('dashboard.console.openGuestProfile')}
                          </Link>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {pageBookings.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                  {t('dashboard.console.noFilterMatch')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 font-code-telemetry text-xs text-on-surface-variant">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-secondary" />
          <span>
            {syncStatus === 'offline'
              ? t('dashboard.console.offlineData')
              : t('dashboard.console.backendData')}{' '}
            ·{' '}
            {t('dashboard.console.showing')
              .replace('{shown}', String(pageBookings.length))
              .replace('{total}', String(filteredCount))}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden md:inline">
            {t('dashboard.console.amountsNote').replace('{currency}', baseCurrency)}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={t('dashboard.console.prevPage')}
              disabled={page === 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="w-7 h-7 rounded-lg bg-surface-container hover:bg-surface-container-high border border-white/5 flex items-center justify-center text-on-surface-variant hover:text-white transition-colors disabled:opacity-40"
            >
              <Msi name="chevron_left" cls="text-[16px]" />
            </button>
            <span className="px-2 font-medium text-white">{page}</span>
            <button
              type="button"
              aria-label={t('dashboard.console.nextPage')}
              disabled={page === totalPages}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              className="w-7 h-7 rounded-lg bg-surface-container hover:bg-surface-container-high border border-white/5 flex items-center justify-center text-on-surface-variant hover:text-white transition-colors disabled:opacity-40"
            >
              <Msi name="chevron_right" cls="text-[16px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
