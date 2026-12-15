import { Link } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppSelector } from '@/shared/store/hooks';
import { useTheme } from '@/features/theme/useTheme';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import '@/features/dashboard/components/dashboardOps.css';
import '@/shared/components/layout/home.css';
import '@/shared/components/layout/appChrome.css';
import { Msi } from '@/shared/components/ui';

interface AppHeaderProps {
  /** Mobile-only hamburger that opens the shared sidebar drawer. */
  onMenuClick?: () => void;
}

/**
 * The shared mission-console header. It reuses the dashboard's palette and
 * utility classes, so every page renders the same chrome. The physical
 * left-* offsets are mirrored under `html[dir='rtl']` in appChrome.css so the
 * header follows the app language. The hamburger is mobile-only.
 */
export function AppHeader({ onMenuClick }: AppHeaderProps) {
  const { t, lang, changeLanguage } = useI18n();
  const { cycleMode } = useTheme();
  const agency = useAppSelector((s) => s.settings.agency);
  const user = useAppSelector((s) => s.auth.user);

  return (
    <div className="dash-root app-chrome-root">
      <header className="fixed top-0 left-64 right-0 z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.4)] border-b border-white/5">
        <div className="h-16 w-full px-6 flex items-center justify-between gap-space-md">
          <div className="flex items-center gap-3">
            {onMenuClick && (
              <button
                type="button"
                onClick={onMenuClick}
                aria-label={t('home.menu')}
                className="app-chrome-header__menu rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest transition-colors"
              >
                <Msi name="menu" cls="text-[18px]" />
              </button>
            )}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant font-code-telemetry text-xs">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              <span className="tracking-wider">{agency.name} // {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date())}</span>
            </div>
            <span className="text-xs font-code-telemetry text-on-surface-variant hidden md:inline">{user?.displayName || user?.email || t('chrome.agencyDashboard')}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => changeLanguage(lang === 'en' ? 'ar' : 'en')}
              className="h-9 px-3 py-1.5 rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center gap-1 font-code-telemetry text-xs transition-colors"
            >
              <span>EN</span>
              <span className="text-outline">|</span>
              <span>عربي</span>
            </button>

            <button type="button" aria-label={t('chrome.toggleTheme')} onClick={cycleMode} className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest transition-colors">
              <Msi name="dark_mode" cls="text-[18px]" />
            </button>

            <NotificationBell />

            <Link to="/bookings" className="h-9 inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-primary-container to-secondary-container text-white font-headline-sm text-xs font-semibold shadow-[0_4px_20px_-2px_rgba(2,132,199,0.35)] hover:scale-[1.02] active:scale-[0.98] transition-all text-center">
              <Msi name="add_circle" cls="text-[16px] inline-block" />
              <span className="inline-block">{t('nav.newBooking')}</span>
            </Link>
          </div>
        </div>
      </header>
    </div>
  );
}