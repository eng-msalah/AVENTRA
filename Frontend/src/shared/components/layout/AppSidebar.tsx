import { Link, NavLink } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { logout } from '@/features/auth/authSlice';
import { useBranding } from '@/shared/hooks/useBranding';
import '@/features/dashboard/components/dashboardOps.css';
import '@/shared/components/layout/appChrome.css';
import { Msi } from '@/shared/components/ui';

/* Icons + i18n keys + routing for the full app nav, rendered in
   the dashboard sidebar's exact utility classes (DashboardPage.tsx aside). */
interface NavItem {
  to: string;
  labelKey: string;
  icon: string;
  end?: boolean;
  adminOnly?: boolean;
}

const NAV_OPERATIONS: NavItem[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: 'space_dashboard', end: true },
  { to: '/bookings', labelKey: 'nav.bookings', icon: 'book_online' },
  { to: '/transfers', labelKey: 'nav.transfers', icon: 'commute' },
  { to: '/cars', labelKey: 'nav.cars', icon: 'directions_car', adminOnly: true },
  { to: '/excursions', labelKey: 'nav.excursions', icon: 'explore' },
  { to: '/flights', labelKey: 'nav.flights', icon: 'flight' },
  { to: '/hotels', labelKey: 'nav.hotels', icon: 'hotel' },
  { to: '/clients', labelKey: 'nav.clients', icon: 'group' },
  { to: '/inquiries', labelKey: 'nav.inquiries', icon: 'forum' },
];

const NAV_MANAGEMENT: NavItem[] = [
  { to: '/providers', labelKey: 'nav.providers', icon: 'storefront', adminOnly: true },
  { to: '/airlines', labelKey: 'nav.airlines', icon: 'flight_takeoff', adminOnly: true },
  { to: '/employees', labelKey: 'nav.employees', icon: 'badge', adminOnly: true },
  { to: '/reports', labelKey: 'nav.reports', icon: 'receipt_long' },
  { to: '/converter', labelKey: 'nav.converter', icon: 'currency_exchange' },
  { to: '/email-templates', labelKey: 'emailTemplates.title', icon: 'mail', adminOnly: true },
  { to: '/whatsapp-templates', labelKey: 'whatsappTemplates.title', icon: 'chat', adminOnly: true },
  { to: '/settings', labelKey: 'nav.settings', icon: 'settings' },
];

const NAV_LINK = 'flex items-center gap-3 px-3 py-2 rounded-xl font-code-telemetry text-xs transition-all';
const NAV_ACTIVE = 'bg-surface-container-high text-secondary shadow-[inset_0_1px_0_rgba(79,219,200,0.2)] font-semibold';
const NAV_IDLE = 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container';

interface AppSidebarProps {
  /** Drawer variant �?" only mounted by the shared shell on small screens. */
  mobile?: boolean;
  onClose?: () => void;
  /** Desktop icon-only state. Ignored by the mobile drawer. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

/**
 * The single app sidebar — the operations dashboard's own `<aside>`
 * (DashboardPage.tsx) extracted, so it looks identical on every page.
 * It reuses the dashboard's `.dash-root` utility classes inside a
 * neutralized `.dash-root.app-chrome-root` wrapper (as AppHeader does).
 */
export function AppSidebar({
  mobile,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: AppSidebarProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const agency = useAppSelector((s) => s.settings.agency);
  const syncStatus = useAppSelector((s) => s.sync.status);
  const brand = useBranding();

  const isAdmin = user?.role === 'admin';
  const isCollapsed = !mobile && collapsed;
  const operations = NAV_OPERATIONS.filter((item) => !item.adminOnly || isAdmin);
  const management = NAV_MANAGEMENT.filter((item) => !item.adminOnly || isAdmin);
  const syncLabel = t('chrome.backendSync').replace('{status}', syncStatus);

  const renderLinks = (items: NavItem[]) =>
    items.map(({ to, labelKey, icon, end }) => (
      <NavLink
        key={to}
        to={to}
        end={end}
        onClick={onClose}
        title={t(labelKey)}
        aria-label={t(labelKey)}
        className={({ isActive }) =>
          `app-chrome-sidebar__link ${NAV_LINK} ${isActive ? NAV_ACTIVE : NAV_IDLE}`
        }
      >
        <Msi name={icon} cls="app-chrome-sidebar__icon text-[18px]" />
        <span className="app-chrome-sidebar__label">{t(labelKey)}</span>
      </NavLink>
    ));

  return (
    <>
      {mobile && <div className="app-chrome-backdrop" onClick={onClose} aria-hidden />}
      <div className="dash-root app-chrome-root">
        <aside
          id={mobile ? 'app-sidebar-mobile' : 'app-sidebar'}
          className={`app-chrome-sidebar${mobile ? ' app-chrome-sidebar--mobile' : ''}${isCollapsed ? ' app-chrome-sidebar--collapsed' : ''} w-64 flex-shrink-0 bg-surface-container-lowest border-r border-white/5 flex flex-col justify-between fixed top-0 bottom-0 left-0 z-50 overflow-y-auto selection:bg-secondary selection:text-on-secondary`}
        >
        <div className="app-chrome-sidebar__body flex flex-col gap-6 p-4">
          <div className="app-chrome-sidebar__header flex items-center justify-between px-2 pt-2">
            <Link
              to="/"
              onClick={onClose}
              title={brand.name}
              className="app-chrome-sidebar__brand flex items-center gap-space-sm group"
            >
              <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] group-hover:scale-105 transition-transform">
                <Msi name="flight_takeoff" cls="text-secondary text-[22px]" />
              </div>
              <div className="app-chrome-sidebar__brand-copy flex flex-col">
                <span className="font-headline-sm text-headline-sm text-on-surface tracking-tight font-semibold leading-tight">{brand.name}</span>
                <span className="font-label-caps text-[9px] text-on-surface-variant uppercase tracking-wider">ENTERPRISE V4.2</span>
              </div>
            </Link>
            {mobile ? (
              <button
                type="button"
                data-drawer-close
                aria-label={t('common.close')}
                onClick={onClose}
                className="app-chrome-drawer__close rounded-lg hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-white transition-colors"
              >
                <Msi name="close" cls="text-[20px]" />
              </button>
            ) : (
              <span className="app-chrome-sidebar__status w-2 h-2 rounded-full bg-secondary animate-pulse" title={t('chrome.systemActive')} />
            )}
          </div>

          <div className="app-chrome-sidebar__section flex flex-col gap-1">
            <span className="app-chrome-sidebar__section-label px-3 font-label-caps text-[10px] text-outline uppercase tracking-wider font-semibold mb-1">{t('nav.operations')}</span>
            <nav className="flex flex-col gap-0.5">
              {renderLinks(operations)}
            </nav>
          </div>

          <div className="app-chrome-sidebar__section flex flex-col gap-1">
            <span className="app-chrome-sidebar__section-label px-3 font-label-caps text-[10px] text-outline uppercase tracking-wider font-semibold mb-1">{t('nav.management')}</span>
            <nav className="flex flex-col gap-0.5">
              {renderLinks(management)}
            </nav>
          </div>
        </div>

        <div className="app-chrome-sidebar__footer p-4 flex flex-col gap-3 border-t border-white/5 bg-surface-container-low">
          <div className="app-chrome-sidebar__footer-row flex items-center justify-between">
            <div className="app-chrome-sidebar__identity flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                <Msi name="person" cls="text-on-primary text-[18px]" />
              </div>
              <div className="app-chrome-sidebar__identity-copy flex flex-col text-left">
                <span className="font-code-telemetry text-xs text-on-surface font-semibold">{user?.displayName || user?.email || t('chrome.signedInAccount')}</span>
                <span className="font-label-caps text-[9px] text-secondary uppercase">{agency.name} // {user?.role || 'account'}</span>
              </div>
            </div>
            {!mobile && onToggleCollapse && (
              <button
                type="button"
                data-sidebar-toggle
                aria-expanded={!collapsed}
                aria-controls="app-sidebar"
                aria-label={t(collapsed ? 'chrome.expandMenu' : 'chrome.collapseMenu')}
                title={t(collapsed ? 'chrome.expandMenu' : 'chrome.collapseMenu')}
                onClick={onToggleCollapse}
                className="app-chrome-sidebar__toggle w-7 h-7 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-white transition-colors"
              >
                <Msi name={collapsed ? 'dock_to_right' : 'dock_to_left'} cls="text-[16px]" />
              </button>
            )}
          </div>
          <div
            className="app-chrome-sidebar__sync flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface-container font-code-telemetry text-[10px] text-on-surface-variant"
            title={syncLabel}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
            <span className="app-chrome-sidebar__sync-text">{syncLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              void dispatch(logout());
            }}
            aria-label={t('auth.logout')}
            title={t('auth.logout')}
            className="app-chrome-sidebar__logout flex items-center justify-center gap-2 px-3 py-2 rounded-xl font-code-telemetry text-xs text-on-surface-variant hover:text-white hover:bg-surface-container-high transition-all"
          >
            <Msi name="logout" cls="text-[18px]" />
            <span className="app-chrome-sidebar__label">{t('auth.logout')}</span>
          </button>
        </div>
      </aside>
      </div>
    </>
  );
}