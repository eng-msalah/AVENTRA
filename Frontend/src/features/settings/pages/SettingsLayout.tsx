import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppSelector } from '@/shared/store/hooks';
import { MsiWithoutDataIcon as Msi } from '@/shared/components/ui';
import './settings.css';
import './settingsConsole.css';

const RAIL = [
  {
    to: '/settings',
    end: true,
    key: 'settings.agencyProfile',
    icon: 'business_center',
    adminOnly: false,
  },
  { to: '/settings/preferences', key: 'settings.preferences', icon: 'tune', adminOnly: false },
  { to: '/settings/cities', key: 'settings.cities', icon: 'location_city', adminOnly: true },
  {
    to: '/settings/currencies',
    key: 'settings.currencies',
    icon: 'currency_exchange',
    adminOnly: true,
  },
  { to: '/settings/terms', key: 'settings.termsSection', icon: 'gavel', adminOnly: true },
  { to: '/settings/whatsapp', key: 'settings.whatsapp', icon: 'chat', adminOnly: true },
];

export default function SettingsLayout() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const isAdmin = useAppSelector((s) => s.auth.user?.role) === 'admin';
  const agency = useAppSelector((s) => s.settings.agency);
  const baseCurrency = useAppSelector((s) => s.settings.baseCurrency);
  const defaultCountryCode = useAppSelector((s) => s.settings.defaultCountryCode);
  const whatsappDelaySeconds = useAppSelector((s) => s.settings.whatsappDelaySeconds);
  const markup = useAppSelector((s) => s.settings.hotelMarkup);
  const cityCount = useAppSelector((s) => s.cities.cities.length);

  const visibleSections = RAIL.filter((s) => !s.adminOnly || isAdmin);
  const markupSuffix = markup.mode === 'percentage' ? '%' : baseCurrency;
  const markupPct = markup.mode === 'percentage' ? Math.min(100, Math.max(0, markup.value)) : 0;

  const railChip = (key: string): string | undefined => {
    if (key === 'settings.currencies') return baseCurrency;
    if (key === 'settings.whatsapp') return defaultCountryCode;
    if (key === 'settings.cities') return String(cityCount);
    return undefined;
  };

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth + 1) return;
    const active = nav.querySelector<HTMLElement>('.setc-nav__link--active');
    if (!active) return;
    const rect = nav.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    active.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [pathname]);

  return (
    <div className="setc-page">
      <header className="setc-header">
        <div>
          <div className="setc-telemetry setc-telemetry--id">
            <span className="setc-telemetry__dot" />
            <span>AGENCY // {agency.name || baseCurrency}</span>
          </div>
          <div className="setc-title-row">
            <h1 className="setc-title">{t('settings.title')}</h1>
            <span className="setc-code">CONFIG // 01-SYS</span>
          </div>
          <p className="setc-subtitle">{t('settings.consoleSubtitle')}</p>
        </div>
      </header>

      <div className="setc-grid">
        {/* LEFT RAIL: sticky configuration navigator */}
        <aside className="setc-rail">
          <div className="setc-rail-inner">
            <div className="setc-rail__panel">
              <div className="setc-rail__label-row">
                <span className="setc-rail__label">{t('settings.configNode')}</span>
                <span className="setc-rail__count">
                  {visibleSections.length} {t('settings.sectors')}
                </span>
              </div>
              <nav ref={navRef} className="setc-nav" aria-label={t('settings.title')}>
                {visibleSections.map(({ to, end, key, icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `setc-nav__link ${isActive ? 'setc-nav__link--active' : ''}`
                    }
                  >
                    <span className="setc-nav__main">
                      <Msi name={icon} size={18} />
                      <span className="setc-nav__text">{t(key)}</span>
                    </span>
                    {railChip(key) && <span className="setc-nav__chip">{railChip(key)}</span>}
                  </NavLink>
                ))}
              </nav>
            </div>

            {/* Quick agency metric inset (real state only) */}
            <div className="setc-meta">
              <div className="setc-meta__head">
                <span className="setc-meta__label">{t('settings.operationalSnapshot')}</span>
                <span className="setc-meta__flag">{baseCurrency}</span>
              </div>
              <div className="setc-meta__rows">
                <div className="setc-meta__row">
                  <span className="setc-meta__row-label">{t('settings.baseCurrencyStat')}</span>
                  <span className="setc-meta__row-value">{baseCurrency}</span>
                </div>
                <div className="setc-meta__row">
                  <span className="setc-meta__row-label">{t('settings.globalMarkup')}</span>
                  <span className="setc-meta__row-value">
                    {markup.value}
                    {markupSuffix}
                  </span>
                </div>
                <div className="setc-meta__row">
                  <span className="setc-meta__row-label">{t('settings.whatsappDelayStat')}</span>
                  <span className="setc-meta__row-value">{whatsappDelaySeconds}s</span>
                </div>
              </div>
              {markup.mode === 'percentage' && (
                <>
                  <div className="setc-meta__bar">
                    <div className="setc-meta__bar-fill" style={{ width: `${markupPct}%` }} />
                  </div>
                  <div className="setc-meta__foot">
                    <span>
                      {markup.mode === 'percentage'
                        ? t('hotel.markupPercentage')
                        : t('hotel.markupFixedMode')}
                    </span>
                    <span>{t('settings.markupApplied')}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>

        {/* RIGHT WORKSPACE */}
        <div className="setc-workspace">
          <Outlet />
        </div>
      </div>
    </div>
  );
}