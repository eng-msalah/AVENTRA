import { Fragment, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { logout } from '@/features/auth/authSlice';
import { useTheme } from '@/features/theme/useTheme';
import { useI18n } from '@/shared/hooks/useI18n';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { SHELL_DESKTOP_QUERY } from '@/shared/hooks/breakpoints';
import {
  IconBell,
  IconBuilding,
  IconClose,
  IconDashboard,
  IconHistory,
  IconHub,
  IconLog,
  IconMenu,
  IconMoon,
  IconSettings,
  IconShield,
  IconSun,
  IconTerminal,
  IconUser,
  IconUsers,
  IconWallet,
} from '@/shared/components/ui';
import SuperAdminNotifications from './SuperAdminNotifications';
import SuperAdminSearch from './SuperAdminSearch';
import './shell.css';

interface NavItem {
  key: string;
  to: string;
  icon: ReactNode;
  reasonKey?: string;
}

const coreLinks: NavItem[] = [
  { key: 'sa.overview', to: '/superadmin/overview', icon: <IconDashboard className="icon--sm" /> },
  { key: 'spa.navDashboard', to: '/superadmin/dashboard', icon: <IconTerminal className="icon--sm" /> },
  { key: 'sa.agencies', to: '/superadmin/agencies', icon: <IconBuilding className="icon--sm" /> },
  { key: 'spa.navUsers', to: '#', icon: <IconUsers className="icon--sm" />, reasonKey: 'ui01.reason.navUsers' },
  { key: 'spa.navBilling', to: '#', icon: <IconWallet className="icon--sm" />, reasonKey: 'ui01.reason.navBilling' },
];

const govLinks: NavItem[] = [
  { key: 'spa.navHealth', to: '/superadmin/health', icon: <IconShield className="icon--sm" /> },
  { key: 'spa.navAudit', to: '/superadmin/audit', icon: <IconHistory className="icon--sm" /> },
  { key: 'spa.navAnnounce', to: '/superadmin/announcements', icon: <IconBell className="icon--sm" /> },
  { key: 'spa.navSettings', to: '/superadmin/platform-settings', icon: <IconSettings className="icon--sm" /> },
];

/**
 * Super Admin shell — the shared platform-console chrome (fixed left
 * sidebar with System Core / Governance nav + engine status footer, and the
 * sticky top header with search, language, theme, notifications and profile).
 *
 * Extracted from the Platform Overview page so the Overview and the Global
 * Operations Deck (dashboard) render inside the exact same frame. Scoped
 * dark-M3 palette is applied by `.spa-root` (see shell.css); page content is
 * rendered under `<main class="spa-main">`.
 */
export default function SuperAdminShell({ children }: { children: ReactNode }) {
  const { t, lang, changeLanguage } = useI18n();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const { resolvedTheme: theme, setMode } = useTheme();
  const [navOpen, setNavOpen] = useState(false);
  const desktop = useMediaQuery(SHELL_DESKTOP_QUERY);

  useEffect(() => {
    if (!navOpen) return;
    if (desktop) {
      setNavOpen(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen, desktop]);

  return (
    <div className="spa-root">
      {navOpen && !desktop && (
        <div className="spa-backdrop" onClick={() => setNavOpen(false)} aria-hidden />
      )}
      {/* ── Sidebar ── */}
      <aside id="spa-nav-drawer" className={`spa-side${navOpen ? ' spa-side--open' : ''}`}>
        <div className="spa-side__top">
          <div className="spa-brand">
            <span className="spa-brand__logo">
              <IconHub className="icon--sm" />
            </span>
            <div className="spa-brand__text">
              <span className="spa-brand__name">{t('app.name')}</span>
              <span className="spa-brand__sub">{t('spa.brandSub')}</span>
            </div>
            <button
              type="button"
              data-drawer-close
              aria-label={t('common.close')}
              onClick={() => setNavOpen(false)}
              className="spa-brand__close"
            >
              <IconClose className="icon--sm" />
            </button>
          </div>

          <nav className="spa-nav" aria-label={t('sa.navAria')}>
            <div className="spa-nav__group">
              <span className="spa-nav__cap">{t('spa.groupCore')}</span>
              {coreLinks.map((l) =>
                l.to === '#' ? (
                  <Fragment key={l.key}>
                    <span
                      className="spa-nav__link spa-nav__link--muted"
                      aria-disabled="true"
                      title={`${t(l.key)}: ${t(l.reasonKey ?? '')}`}
                      aria-describedby={`ui01-nav-${l.key}`}
                      data-unavailable="true"
                    >
                      {l.icon}
                      {t(l.key)}
                    </span>
                    <span id={`ui01-nav-${l.key}`} className="sa-sr-only">
                      {t(l.reasonKey ?? '')}
                    </span>
                  </Fragment>
                ) : (
                  <NavLink
                    key={l.key}
                    to={l.to}
                    end={l.to === '/superadmin/overview'}
                    onClick={() => setNavOpen(false)}
                    className={({ isActive }) => `spa-nav__link ${isActive ? 'spa-nav__link--active' : ''}`}
                  >
                    {l.icon}
                    {t(l.key)}
                  </NavLink>
                ),
              )}
            </div>
            <div className="spa-nav__group">
              <span className="spa-nav__cap">{t('spa.groupGov')}</span>
              {govLinks.map((l) =>
                l.to === '#' ? (
                  <Fragment key={l.key}>
                    <span
                      className="spa-nav__link spa-nav__link--muted"
                      aria-disabled="true"
                      title={`${t(l.key)}: ${t(l.reasonKey ?? '')}`}
                      aria-describedby={`ui01-nav-${l.key}`}
                      data-unavailable="true"
                    >
                      {l.icon}
                      {t(l.key)}
                    </span>
                    <span id={`ui01-nav-${l.key}`} className="sa-sr-only">
                      {t(l.reasonKey ?? '')}
                    </span>
                  </Fragment>
                ) : (
                  <NavLink
                    key={l.key}
                    to={l.to}
                    onClick={() => setNavOpen(false)}
                    className={({ isActive }) => `spa-nav__link ${isActive ? 'spa-nav__link--active' : ''}`}
                  >
                    {l.icon}
                    {t(l.key)}
                  </NavLink>
                ),
              )}
            </div>
          </nav>
        </div>

        <div className="spa-engine">
          <div className="spa-engine__row">
            <span className="spa-engine__label">
              <span className="spa-live__dot" />
              {t('spa.engine')}
            </span>
            <span className="spa-engine__ms">{t('spa.engineMs')}</span>
          </div>
          <div className="spa-engine__mesh">{t('spa.mesh')}</div>
          <div className="spa-engine__bar">
            <span className="spa-engine__fill" />
          </div>
          <div className="spa-engine__foot">
            <span>{t('spa.clusterSync')}</span>
            <span>99.98%</span>
          </div>
        </div>
      </aside>

      {/* ── Body ── */}
      <div className="spa-body">
        <header className="spa-header">
          <div className="spa-header__left">
            <button
              type="button"
              className="spa-menu-btn"
              aria-label={t('home.menu')}
              aria-expanded={navOpen}
              aria-controls="spa-nav-drawer"
              onClick={() => setNavOpen((o) => !o)}
            >
              <IconMenu className="icon--sm" />
            </button>
            <span className="spa-role">
              <IconShield className="icon--xs" />
              {t('sa.role')}
            </span>
            <SuperAdminSearch />
          </div>

          <div className="spa-header__right">
            <span className="spa-health">
              <span className="spa-live__dot" />
              {t('spa.healthBadge')}
            </span>

            <div className="spa-lang" role="group" aria-label={t('sa.language')}>
              <button
                type="button"
                className={`spa-lang__opt ${lang === 'en' ? 'spa-lang__opt--active' : ''}`}
                onClick={() => changeLanguage('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={`spa-lang__opt ${lang === 'ar' ? 'spa-lang__opt--active' : ''}`}
                onClick={() => changeLanguage('ar')}
              >
                AR
              </button>
            </div>

            <button
              type="button"
              className="spa-icon-btn"
              onClick={() => setMode(theme === 'dark' ? 'light' : 'dark')}
              title={t('sa.theme')}
              aria-label={t('sa.theme')}
            >
              {theme === 'dark' ? <IconSun className="icon--sm" /> : <IconMoon className="icon--sm" />}
            </button>

            <SuperAdminNotifications />

            <div className="spa-profile">
              <span className="spa-profile__avatar">
                <IconUser className="icon--sm" />
              </span>
              <div className="spa-profile__text">
                <span className="spa-profile__name">{user?.displayName || t('sa.role')}</span>
                <span className="spa-profile__role">{t('spa.profileRole')}</span>
              </div>
            </div>

            <button
              type="button"
              className="spa-icon-btn"
              onClick={() => void dispatch(logout())}
              title={t('sa.signOut')}
              aria-label={t('sa.signOut')}
            >
              <IconLog className="icon--sm" />
            </button>
          </div>
        </header>

        <main className="spa-main">{children}</main>
      </div>
    </div>
  );
}
