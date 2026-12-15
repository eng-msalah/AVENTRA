import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useAppSelector } from '@/shared/store/hooks';
import { useMediaQuery, maxWidthTwin, BREAKPOINTS } from '@/shared/hooks/useMediaQuery';
import {
  buildDashboardSummary,
  type DashboardPeriod,
} from '@/features/dashboard/dashboardData';
import {
  buildFilteredBookings,
  buildPagedBookings,
  buildTotalPages,
} from '@/features/dashboard/dashboardView';
import { DashboardHeader } from '@/features/dashboard/components/DashboardHeader';
import { DashboardKpis } from '@/features/dashboard/components/DashboardKpis';
import { DashboardRevenueCard } from '@/features/dashboard/components/DashboardRevenueCard';
import { DashboardSideRail } from '@/features/dashboard/components/DashboardSideRail';
import {
  DashboardManifest,
  type DashboardMenuPos,
} from '@/features/dashboard/components/DashboardManifest';
import '@/features/dashboard/components/dashboardOps.css';

export default function DashboardPage() {
  const bookings = useAppSelector((state) => state.bookings.bookings);
  const baseCurrency = useAppSelector((state) => state.settings.baseCurrency);
  const rates = useAppSelector((state) => state.exchangeRates.data?.rates ?? {});
  const syncStatus = useAppSelector((state) => state.sync.status);

  const [period, setPeriod] = useState<DashboardPeriod>('Monthly');
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<DashboardMenuPos | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [channelFilter, setChannelFilter] = useState('all');
  const [propertyFilter, setPropertyFilter] = useState('all');
  const { printBookingInvoice } = useInvoices();
  const compactChart = useMediaQuery(maxWidthTwin(BREAKPOINTS.md));

  const dashboard = buildDashboardSummary(bookings, period, baseCurrency, rates);
  const filteredBookings = buildFilteredBookings(dashboard.bookings, channelFilter, propertyFilter);
  const totalPages = buildTotalPages(filteredBookings.length);
  const pageBookings = buildPagedBookings(filteredBookings, page);
  const channelOptions = [
    ...new Set(dashboard.bookings.map((booking) => booking.bookingSource?.trim() || 'Unspecified')),
  ].sort();
  const propertyOptions = [
    ...new Set(dashboard.bookings.map((booking) => booking.hotelName?.trim() || 'Unspecified')),
  ].sort();

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const closeMenu = useCallback(() => {
    setOpenMenu(null);
    setMenuPos(null);
  }, []);

  /* The manifest scrolls horizontally, so a popup anchored inside the table is
     clipped by that scroll box — the bottom row's menu is cut off entirely.
     Measuring the trigger and positioning the menu as `fixed` keeps it
     reachable on every row; it flips above the trigger near the viewport
     bottom. */
  const toggleMenu = useCallback(
    (id: string, trigger: HTMLElement) => {
      if (openMenu === id) {
        closeMenu();
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const MENU_HEIGHT = 176;
      const below = rect.bottom + 6;
      const top =
        below + MENU_HEIGHT > window.innerHeight
          ? Math.max(rect.top - 6 - MENU_HEIGHT, 8)
          : below;
      setMenuPos({ top, right: Math.max(window.innerWidth - rect.right, 8) });
      setOpenMenu(id);
    },
    [openMenu, closeMenu],
  );

  // Clamp the fixed-position row menu fully inside the viewport. Its trigger
  // lives inside the horizontally-scrolling manifest, so on narrow screens the
  // raw `right` offset can push the menu past the left edge. Measured after
  // layout (before paint) and corrected, so it is never shown off-screen.
  useLayoutEffect(() => {
    if (!openMenu || !menuPos) return;
    const el = menuRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const right = Math.min(menuPos.right, Math.max(vw - r.width - 8, 8));
    let top = menuPos.top;
    if (r.top < 8) top += 8 - r.top;
    else if (r.bottom > vh - 8) top -= r.bottom - (vh - 8);
    if (Math.abs(right - menuPos.right) >= 0.5 || Math.abs(top - menuPos.top) >= 0.5) {
      setMenuPos({ top, right });
    }
  }, [openMenu, menuPos]);

  // Dismiss the row menus / filter popover on an outside click, and whenever
  // the page scrolls (the fixed coordinates go stale).
  useEffect(() => {
    if (!openMenu && !filterOpen) return;
    const onDown = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('.dash-menu') || el.closest('[data-dash-menu-trigger]')) return;
      if (el.closest('[data-dash-filter-trigger]') || el.closest('.dash-filter')) return;
      setOpenMenu(null);
      setMenuPos(null);
      setFilterOpen(false);
    };
    const onScroll = () => {
      setOpenMenu(null);
      setMenuPos(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [openMenu, filterOpen]);

  return (
    <div className="dash-root">
      <DashboardHeader
        syncStatus={syncStatus}
        filterOpen={filterOpen}
        onToggleFilter={() => setFilterOpen((value) => !value)}
        channelFilter={channelFilter}
        onChannelFilterChange={(value) => {
          setChannelFilter(value);
          setPage(1);
        }}
        propertyFilter={propertyFilter}
        onPropertyFilterChange={(value) => {
          setPropertyFilter(value);
          setPage(1);
        }}
        channelOptions={channelOptions}
        propertyOptions={propertyOptions}
      />

      <DashboardKpis dashboard={dashboard} baseCurrency={baseCurrency} period={period} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <DashboardRevenueCard
          dashboard={dashboard}
          baseCurrency={baseCurrency}
          period={period}
          onPeriodChange={setPeriod}
          compactChart={compactChart}
        />
        <DashboardSideRail dashboard={dashboard} period={period} />
      </div>

      <DashboardManifest
        pageBookings={pageBookings}
        filteredCount={filteredBookings.length}
        syncStatus={syncStatus}
        baseCurrency={baseCurrency}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        openMenu={openMenu}
        menuPos={menuPos}
        menuRef={menuRef}
        onToggleMenu={toggleMenu}
        onCloseMenu={closeMenu}
        onPrintInvoice={printBookingInvoice}
      />
    </div>
  );
}
