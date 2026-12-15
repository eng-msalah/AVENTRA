import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { NotificationToast } from '@/features/notifications/components/NotificationToast';
import { DownloadIndicator } from '@/shared/components/layout/DownloadIndicator';
import { AppHeader } from '@/shared/components/layout/AppHeader';
import { AppSidebar } from '@/shared/components/layout/AppSidebar';
import { AppFooter } from '@/shared/components/layout/AppFooter';
import { ConflictBanner } from '@/features/sync/components/ConflictBanner';
import { useHomeTheme } from '@/shared/hooks/useHomeTheme';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { useSidebarCollapsed } from '@/shared/hooks/useSidebarCollapsed';
import { SHELL_DESKTOP_QUERY } from '@/shared/hooks/breakpoints';
import '@/shared/components/layout/layout.css';

export default function Layout() {
  const { pathname } = useLocation();
  const { vars } = useHomeTheme();
  // The dashboard and all dark page ports share the same `.app-body` shell:
  // /, /clients, /clients/:clientId, /bookings, /inquiries, /reports,
  // /airlines, /flights, /providers, /converter, /transfers, /cars, /hotels
  // (+ /hotels/:hotelId), /email-templates, /whatsapp-templates, /employees
  // (+ /employees/me and /employees/:employeeId) and the whole /settings
  // console. The shared `.app-body` owns their dark edge-to-edge surface and
  // their centered content column.
  const consoleRoute = /^\/$|^\/clients(?:\/[^/]+)?$|^\/bookings$|^\/inquiries$|^\/reports$|^\/airlines$|^\/flights$|^\/excursions$|^\/providers$|^\/converter$|^\/transfers$|^\/cars$|^\/hotels(?:\/[^/]+)?$|^\/email-templates$|^\/whatsapp-templates$|^\/employees(?:\/[^/]+)?$|^\/settings(?:\/.*)?$/.test(pathname);
  const settingsRoute = pathname === '/settings' || pathname.startsWith('/settings/');
  const bodyClass = consoleRoute
    ? [
        'app-body',
        'app-body--console',
        settingsRoute && 'app-body--settings',
        pathname === '/converter' && 'app-body--narrow',
      ]
        .filter(Boolean)
        .join(' ')
    : 'app-body';
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktop = useMediaQuery(SHELL_DESKTOP_QUERY);
  const { collapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } =
    useSidebarCollapsed();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  // The drawer must never coexist with the fixed desktop sidebar: close it as
  // soon as the viewport crosses back to desktop.
  useEffect(() => {
    if (desktop) setMobileOpen(false);
  }, [desktop]);

  return (
    <div
      className={`app-shell${sidebarCollapsed ? ' app-shell--sidebar-collapsed' : ''}`}
      style={vars}
    >
      {/* Every route renders the same fixed chrome. ConflictBanner stays
          mounted on every route, sitting right under the fixed header. */}
      <AppHeader onMenuClick={() => setMobileOpen(true)} />

      <div className="app-topbar-area">
        <ConflictBanner />
      </div>

      <AppSidebar collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebarCollapsed} />

      <main className={bodyClass}>
        <Outlet />
        <AppFooter />
      </main>

      {mobileOpen && !desktop && (
        <AppSidebar mobile onClose={() => setMobileOpen(false)} />
      )}

      <NotificationToast />
      <DownloadIndicator />
    </div>
  );
}
