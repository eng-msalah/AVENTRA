import { useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAppDispatch } from '@/shared/store/hooks';
import { logout } from '@/features/auth/authSlice';
import type { ThemeMode } from '@/features/theme/themeSlice';
import { useTheme } from '@/features/theme/useTheme';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconBuilding,
  IconCheck,
  IconDashboard,
  IconGlobe,
  IconLock,
  IconLog,
  IconMenu,
  IconMonitor,
  IconMoon,
  IconSun,
  IconTrendUp,
  Popover,
} from '@/shared/components/ui';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import './superadmin.css';

const THEME_OPTIONS: ThemeMode[] = ['system', 'light', 'dark'];

/**
 * Platform Super Admin shell — global header (brand + identity + sign out),
 * a theme/language switcher and an in-panel nav between the Agency Reports
 * (the default landing page) and tenant-management pages. Standalone:
 * superadmins have no companyId and therefore no tenant Layout/sidebar.
 * Fully translated (AR/EN); `system` theme mode follows the OS preference
 * via useEffectiveTheme.
 */
export default function SuperAdminLayout() {
  const { t, lang, changeLanguage } = useI18n();
  const dispatch = useAppDispatch();
  const { mode: themeMode, setMode } = useTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = () => setMenuOpen(false);
  useClickOutside(menuOpen, menuWrapRef, closeMenu, menuRef);
  useCloseOnScroll(menuOpen, menuWrapRef, closeMenu, menuRef);

  const themeLabel = (m: ThemeMode) =>
    t(m === 'system' ? 'sa.themeSystem' : m === 'light' ? 'sa.themeLight' : 'sa.themeDark');
  const themeIcon = (m: ThemeMode) =>
    m === 'system' ? (
      <IconMonitor className="icon--sm" />
    ) : m === 'light' ? (
      <IconSun className="icon--sm" />
    ) : (
      <IconMoon className="icon--sm" />
    );

  return (
    <>
      <header className="sa-header">
        <div className="sa-header__inner">
          <div className="sa-header__brand">
            <span className="sa-header__logo">
              <IconLock className="icon--sm" />
            </span>
            <span className="sa-header__eyebrow">{t('sa.headerBrand')}</span>
          </div>
          <div className="sa-header__actions">
            <div className="sa-theme" role="group" aria-label={t('sa.theme')}>
              {THEME_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`sa-theme__opt ${themeMode === m ? 'sa-theme__opt--active' : ''}`}
                  onClick={() => setMode(m)}
                  aria-pressed={themeMode === m}
                  title={themeLabel(m)}
                >
                  {themeIcon(m)}
                  <span>{themeLabel(m)}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className="sa-lang"
              onClick={() => changeLanguage(lang === 'ar' ? 'en' : 'ar')}
              title={t('sa.language')}
              aria-label={t('sa.language')}
            >
              <IconGlobe className="icon--sm" />
              {lang === 'ar' ? 'EN' : 'AR'}
            </button>
            <span className="sa-header__role">{t('sa.role')}</span>
            <button
              type="button"
              className="btn btn--secondary sa-header__signout"
              onClick={() => void dispatch(logout())}
            >
              <IconLog className="icon--sm" />
              <span>{t('sa.signOut')}</span>
            </button>

            <div className="sa-menu" ref={menuWrapRef}>
              <button
                type="button"
                className="sa-menu__btn"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <IconMenu className="icon--sm" />
                <span>{t('sa.menu')}</span>
              </button>
              {menuOpen && (
                <Popover open={menuOpen} triggerRef={menuWrapRef} className="sa-menu__popover">
                  <div className="sa-menu__panel" ref={menuRef}>
                    <div className="sa-menu__label">{t('sa.theme')}</div>
                    <div className="sa-menu__group" role="group" aria-label={t('sa.theme')}>
                      {THEME_OPTIONS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`sa-menu__option ${themeMode === m ? 'sa-menu__option--active' : ''}`}
                          onClick={() => {
                            setMode(m);
                            setMenuOpen(false);
                          }}
                          aria-pressed={themeMode === m}
                        >
                          {themeIcon(m)}
                          <span>{themeLabel(m)}</span>
                          {themeMode === m && <IconCheck className="icon--sm sa-menu__check" />}
                        </button>
                      ))}
                    </div>
                    <div className="sa-menu__sep" />
                    <button
                      type="button"
                      className="sa-menu__option"
                      onClick={() => {
                        changeLanguage(lang === 'ar' ? 'en' : 'ar');
                        setMenuOpen(false);
                      }}
                    >
                      <IconGlobe className="icon--sm" />
                      <span>{t('sa.language')}</span>
                      <span className="sa-menu__value">{lang === 'ar' ? 'EN' : 'AR'}</span>
                    </button>
                    <div className="sa-menu__row">
                      <IconLock className="icon--sm" />
                      <span>{t('sa.role')}</span>
                    </div>
                    <div className="sa-menu__sep" />
                    <button
                      type="button"
                      className="sa-menu__option sa-menu__option--danger"
                      onClick={() => void dispatch(logout())}
                    >
                      <IconLog className="icon--sm" />
                      <span>{t('sa.signOut')}</span>
                    </button>
                  </div>
                </Popover>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="sa-page">
        <nav className="sa-nav" aria-label={t('sa.navAria')}>
          <NavLink
            to="/superadmin/overview"
            className={({ isActive }) =>
              `sa-nav__link ${isActive ? 'sa-nav__link--active' : ''}`
            }
          >
            <IconTrendUp className="icon--sm" />
            {t('sa.overview')}
          </NavLink>
          <NavLink
            to="/superadmin"
            end
            className={({ isActive }) =>
              `sa-nav__link ${isActive ? 'sa-nav__link--active' : ''}`
            }
          >
            <IconDashboard className="icon--sm" />
            {t('sa.reports')}
          </NavLink>
          <NavLink
            to="/superadmin/agencies"
            className={({ isActive }) =>
              `sa-nav__link ${isActive ? 'sa-nav__link--active' : ''}`
            }
          >
            <IconBuilding className="icon--sm" />
            {t('sa.agencies')}
          </NavLink>
          <NavLink
            to="/superadmin/platform-settings"
            className={({ isActive }) =>
              `sa-nav__link ${isActive ? 'sa-nav__link--active' : ''}`
            }
          >
            <IconMonitor className="icon--sm" />
            {t('sps.title') || 'Platform Settings'}
          </NavLink>
        </nav>

        <Outlet />
      </div>
    </>
  );
}