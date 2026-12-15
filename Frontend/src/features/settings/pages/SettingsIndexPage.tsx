import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useTheme } from '@/features/theme/useTheme';
import { setAgencyInfo, setDefaultCountryCode } from '@/features/settings/settingsSlice';
import type { AgencyInfo } from '@/shared/types';
import { COUNTRY_CODES } from '@/shared/utils/messaging/whatsapp';
import { LANGUAGE_NAMES } from '@/shared/i18n';
import { MsiWithoutDataIcon as Msi } from '@/shared/components/ui';
import './settingsConsole.css';

const BENTO = [
  {
    to: '/settings/currencies',
    icon: 'payments',
    titleKey: 'settings.currencies',
    descKey: 'settings.currencyDesc',
    adminOnly: true,
  },
  {
    to: '/settings/terms',
    icon: 'gavel',
    titleKey: 'settings.termsSection',
    descKey: 'settings.termsDesc',
    adminOnly: true,
  },
  {
    to: '/settings/whatsapp',
    icon: 'chat',
    titleKey: 'settings.whatsapp',
    descKey: 'settings.whatsappDesc',
    adminOnly: true,
  },
  {
    to: '/settings/preferences',
    icon: 'palette',
    titleKey: 'settings.preferences',
    descKey: 'settings.preferencesDesc',
    adminOnly: false,
  },
  {
    to: '/settings/cities',
    icon: 'location_city',
    titleKey: 'settings.cities',
    descKey: 'settings.citiesHint',
    adminOnly: true,
  },
];

interface Draft {
  name: string;
  subtitle: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  address: string;
  dcc: string;
}

type SaveState = 'idle' | 'saving' | 'saved';

export default function SettingsIndexPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const agency = useAppSelector((s) => s.settings.agency);
  const baseCurrency = useAppSelector((s) => s.settings.baseCurrency);
  const defaultCountryCode = useAppSelector((s) => s.settings.defaultCountryCode);
  const markup = useAppSelector((s) => s.settings.hotelMarkup);
  const whatsappDelaySeconds = useAppSelector((s) => s.settings.whatsappDelaySeconds);
  const { mode: theme } = useTheme();
  const isAdmin = useAppSelector((s) => s.auth.user?.role) === 'admin';
  const cityCount = useAppSelector((s) => s.cities.cities.length);
  const terms = useAppSelector((s) => s.settings.termsAndConditions);

  const [draft, setDraft] = useState<Draft>(() => ({
    name: agency.name || '',
    subtitle: agency.subtitle || '',
    phone: agency.phone || '',
    whatsapp: agency.whatsapp || '',
    email: agency.email || '',
    website: agency.website || '',
    address: agency.address || '',
    dcc: defaultCountryCode,
  }));
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const dirtyFields = useMemo(() => {
    const changed: string[] = [];
    if (draft.name !== agency.name) changed.push('settings.agencyLegalName');
    if (draft.subtitle !== (agency.subtitle || '')) changed.push('settings.tagline');
    if (draft.phone !== (agency.phone || '')) changed.push('settings.contactPhone');
    if (draft.whatsapp !== (agency.whatsapp || '')) changed.push('settings.whatsappNumber');
    if (draft.email !== (agency.email || '')) changed.push('settings.billingEmail');
    if (draft.website !== (agency.website || '')) changed.push('settings.websiteDomain');
    if (draft.address !== (agency.address || '')) changed.push('settings.hqAddress');
    if (draft.dcc !== defaultCountryCode) changed.push('settings.dialingRegion');
    return changed;
  }, [draft, agency, defaultCountryCode]);

  const dirty = dirtyFields.length > 0;
  const showBar = dirty || saveState !== 'idle';
  const markupSuffix = markup.mode === 'percentage' ? '%' : baseCurrency;
  const themeKey =
    theme === 'system'
      ? 'settings.themeSystem'
      : theme === 'light'
        ? 'settings.themeLight'
        : 'settings.themeDark';
  const clauseCount = terms.en.split(/\n+/).filter(Boolean).length;

  const setField = (patch: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...patch }));

  const persist = (next: Draft) => {
    const agencyPatch: Partial<AgencyInfo> = {
      name: next.name,
      subtitle: next.subtitle,
      phone: next.phone,
      whatsapp: next.whatsapp,
      email: next.email,
      website: next.website,
      address: next.address,
      defaultCountryCode: next.dcc,
    };
    dispatch(setAgencyInfo(agencyPatch));
    dispatch(setDefaultCountryCode(next.dcc));
  };

  const handleSave = () => {
    if (saveState !== 'idle') return;
    setSaveState('saving');
    window.setTimeout(() => {
      persist(draft);
      setSaveState('saved');
      window.setTimeout(() => setSaveState('idle'), 1200);
    }, 700);
  };

  const handleDiscard = () => {
    setDraft({
      name: agency.name || '',
      subtitle: agency.subtitle || '',
      phone: agency.phone || '',
      whatsapp: agency.whatsapp || '',
      email: agency.email || '',
      website: agency.website || '',
      address: agency.address || '',
      dcc: defaultCountryCode,
    });
    setSaveState('idle');
  };

  const renderBadge = (field: string) =>
    dirtyFields.includes(field) ? (
      <span className="setc-field__badge">{t('settings.modified')}</span>
    ) : null;

  const sections = BENTO.filter((b) => !b.adminOnly || isAdmin);
  const targetList = dirtyFields.map((k) => t(k)).join(' & ');

  return (
    <>
      {/* CARD 1: Agency Profile & Document Contact */}
      <section className="setc-card">
        <div className="setc-card__head">
          <div>
            <div className="setc-card__title-row">
              <Msi name="corporate_fare" size={22} cls="setc-card__title-icon" />
              <h2 className="setc-card__title">{t('settings.agencyFormTitle')}</h2>
            </div>
            <p className="setc-card__hint">{t('settings.agencyFormHint')}</p>
          </div>
          <span className="setc-card__hook">{t('settings.agencyHook')}</span>
        </div>

        <form
          className="setc-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          {/* Legal name */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">
                {t('settings.agencyLegalName')}
                <span className="setc-field__required">*</span>
              </label>
              {renderBadge('settings.agencyLegalName')}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input"
                value={draft.name}
                onChange={(e) => setField({ name: e.target.value })}
              />
              <Msi name="edit_note" cls="setc-field__icon setc-field__icon--tertiary" />
            </div>
            <p className="setc-field__hint">{t('settings.agencyLegalNameHint')}</p>
          </div>

          {/* Tagline */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.tagline')}</label>
              {renderBadge('settings.tagline') || (
                <span className="setc-field__side">{t('settings.taglineSide')}</span>
              )}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input"
                value={draft.subtitle}
                onChange={(e) => setField({ subtitle: e.target.value })}
              />
              <Msi name="campaign" cls="setc-field__icon" />
            </div>
            <p className="setc-field__hint">{t('settings.taglineHint')}</p>
          </div>

          {/* Official contact phone */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.contactPhone')}</label>
              {renderBadge('settings.contactPhone') || (
                <span className="setc-field__side setc-field__side--primary">
                  {t('settings.phoneSide')}
                </span>
              )}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input setc-field__input--secondary"
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={draft.phone}
                onChange={(e) => setField({ phone: e.target.value })}
              />
              <Msi name="call" cls="setc-field__icon setc-field__icon--tertiary" />
            </div>
            <p className="setc-field__hint">{t('settings.phoneHint')}</p>
          </div>

          {/* WhatsApp number */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.whatsappNumber')}</label>
              {renderBadge('settings.whatsappNumber')}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input setc-field__input--secondary"
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={draft.whatsapp}
                onChange={(e) => setField({ whatsapp: e.target.value })}
              />
              <Msi name="chat" cls="setc-field__icon setc-field__icon--secondary" />
            </div>
            <p className="setc-field__hint">{t('settings.whatsappNumberHint')}</p>
          </div>

          {/* Billing email */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.billingEmail')}</label>
              {renderBadge('settings.billingEmail')}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input"
                dir="ltr"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={draft.email}
                onChange={(e) => setField({ email: e.target.value })}
              />
              <Msi name="receipt_long" cls="setc-field__icon" />
            </div>
            <p className="setc-field__hint">{t('settings.billingEmailHint')}</p>
          </div>

          {/* Website domain */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.websiteDomain')}</label>
              {renderBadge('settings.websiteDomain')}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input"
                dir="ltr"
                type="url"
                inputMode="url"
                autoComplete="url"
                value={draft.website}
                onChange={(e) => setField({ website: e.target.value })}
              />
              <Msi name="language" cls="setc-field__icon" />
            </div>
            <p className="setc-field__hint">{t('settings.websiteDomainHint')}</p>
          </div>

          {/* Dialing region */}
          <div className="setc-field">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.dialingRegion')}</label>
              {renderBadge('settings.dialingRegion')}
            </div>
            <div className="setc-field__input-wrap">
              <select
                className="setc-field__input setc-field__input--secondary"
                value={draft.dcc}
                onChange={(e) => setField({ dcc: e.target.value })}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <Msi name="unfold_more" cls="setc-field__icon" />
            </div>
            <p className="setc-field__hint">{t('settings.dialingRegionHint')}</p>
          </div>

          {/* HQ address (full width) */}
          <div className="setc-field setc-field--wide">
            <div className="setc-field__top">
              <label className="setc-field__label">{t('settings.hqAddress')}</label>
              {renderBadge('settings.hqAddress') || (
                <span className="setc-field__side">{t('settings.hqAddressSide')}</span>
              )}
            </div>
            <div className="setc-field__input-wrap">
              <input
                className="setc-field__input"
                value={draft.address}
                onChange={(e) => setField({ address: e.target.value })}
              />
              <Msi name="location_city" cls="setc-field__icon" />
            </div>
            <p className="setc-field__hint">{t('settings.hqAddressHint')}</p>
          </div>
        </form>
      </section>

      {/* CARD 2: Live Document Footer Preview */}
      <section className="setc-card setc-card--preview">
        <div className="setc-card__head">
          <div>
            <div className="setc-card__title-row">
              <Msi name="visibility" size={22} cls="setc-card__title-icon" />
              <h2 className="setc-card__title">{t('settings.previewTitle')}</h2>
            </div>
            <p className="setc-card__hint">{t('settings.previewHint')}</p>
          </div>
        </div>

        <div className="setc-preview">
          <div className="setc-preview__head">
            <span className="setc-preview__spec">
              <Msi name="receipt" />
              <span>{t('settings.previewSpec')}</span>
            </span>
            <span className="setc-preview__buffer">{t('settings.previewBuffer')}</span>
          </div>
          <div className="setc-preview__doc">
            <div className="setc-preview__name-row">
              <span className="setc-preview__name">{draft.name || t('settings.agencyName')}</span>
            </div>
            {draft.subtitle && <p className="setc-preview__tagline">{draft.subtitle}</p>}
            <div className="setc-preview__grid">
              <div className="setc-preview__row setc-preview__row--call">
                <Msi name="call" />
                <span>{draft.phone || '—'}</span>
              </div>
              <div className="setc-preview__row setc-preview__row--chat">
                <Msi name="chat" />
                <span>{draft.whatsapp || '—'}</span>
              </div>
              <div className="setc-preview__row setc-preview__row--mail">
                <Msi name="mail" />
                <span>{draft.email || '—'}</span>
              </div>
              <div className="setc-preview__row">
                <Msi name="language" />
                <span>{draft.website || '—'}</span>
              </div>
            </div>
            <div className="setc-preview__addr">
              <span className="setc-preview__addr-line">{draft.address || t('settings.agencyAddress')}</span>
              <span className="setc-preview__addr-line setc-preview__addr-line--strong">
                {draft.dcc} · {baseCurrency}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* CARD 3: Next sections (bento launchers) */}
      <section className="setc-bento">
        {sections.map(
          ({ to, icon, titleKey, descKey }) => (
            <div className="setc-bento__card" key={to}>
              <div>
                <div className="setc-bento__head">
                  <div className="setc-bento__title-row">
                    <span className="setc-bento__icon">
                      <Msi name={icon} />
                    </span>
                    <h3 className="setc-bento__title">{t(titleKey)}</h3>
                  </div>
                  {to === '/settings/currencies' && (
                    <span className="setc-bento__chip">{baseCurrency}</span>
                  )}
                  {to === '/settings/whatsapp' && (
                    <span className="setc-bento__chip">{defaultCountryCode}</span>
                  )}
                  {to === '/settings/preferences' && (
                    <span className="setc-bento__chip">{t(themeKey)}</span>
                  )}
                  {to === '/settings/cities' && (
                    <span className="setc-bento__chip">{String(cityCount)}</span>
                  )}
                </div>
                <p className="setc-bento__desc">{t(descKey)}</p>
                <div className="setc-bento__stats">
                  {to === '/settings/currencies' && (
                    <>
                      <span className="setc-bento__stat">
                        <span className="setc-bento__stat-dot" />
                        {baseCurrency}
                      </span>
                      <span className="setc-bento__stat">
                        <span className="setc-bento__stat-dot setc-bento__stat-dot--secondary" />
                        {markup.value}
                        {markupSuffix}
                      </span>
                    </>
                  )}
                  {to === '/settings/whatsapp' && (
                    <>
                      <span className="setc-bento__stat">
                        <span className="setc-bento__stat-dot" />
                        {defaultCountryCode}
                      </span>
                      <span className="setc-bento__stat">
                        <span className="setc-bento__stat-dot setc-bento__stat-dot--secondary" />
                        {whatsappDelaySeconds}s
                      </span>
                    </>
                  )}
                  {to === '/settings/preferences' && (
                    <>
                      <span className="setc-bento__stat">
                        <span className="setc-bento__stat-dot" />
                        {LANGUAGE_NAMES[lang]}
                      </span>
                      <span className="setc-bento__stat">
                        <span className="setc-bento__stat-dot setc-bento__stat-dot--secondary" />
                        {t(themeKey)}
                      </span>
                    </>
                  )}
                  {to === '/settings/terms' && (
                    <span className="setc-bento__stat">
                      <span className="setc-bento__stat-dot" />
                      {clauseCount} {t('settings.termsClauses')}
                    </span>
                  )}
                  {to === '/settings/cities' && (
                    <span className="setc-bento__stat">
                      <span className="setc-bento__stat-dot" />
                      {cityCount}
                    </span>
                  )}
                </div>
              </div>
              <div className="setc-bento__foot">
                <span className="setc-bento__meta">
                  {to === '/settings/currencies'
                    ? `${baseCurrency} · ${markup.mode === 'percentage' ? t('hotel.markupPercentage') : t('hotel.markupFixedMode')}`
                    : '\u00A0'}
                </span>
                <Link
                  to={to}
                  className="setc-bento__cta"
                >
                  <span>
                    {to === '/settings/currencies'
                      ? t('settings.adjustMarkup')
                      : t('settings.configure')}
                  </span>
                  <Msi name="arrow_forward" cls="setc-bento__cta-icon" />
                </Link>
              </div>
            </div>
          ),
        )}
      </section>

      {/* Sticky bottom save bar */}
      {showBar && (
        <aside className={`setc-savebar${saveState === 'saved' ? ' setc-savebar--saved' : ''}`}>
          <div className="setc-savebar__inner">
            <div className="setc-savebar__left">
              <span className="setc-savebar__ping" />
              <div className="setc-savebar__copy">
                <div className="setc-savebar__title">
                  <span>{t('settings.unsaved')}</span>
                  <span className="setc-savebar__mutation">
                    {dirtyFields.length} {t('settings.pendingMutation')}
                  </span>
                </div>
                <span className="setc-savebar__target">
                  {t('settings.saveTarget').replace('{list}', targetList)}
                </span>
              </div>
            </div>
            <div className="setc-savebar__actions">
              <button
                type="button"
                className="setc-btn setc-btn--ghost"
                onClick={handleDiscard}
                disabled={saveState === 'saving'}
              >
                {t('settings.discard')}
              </button>
              <button
                type="button"
                className="setc-btn setc-btn--save"
                onClick={handleSave}
                disabled={saveState !== 'idle'}
              >
                {saveState === 'saving' ? (
                  <>
                    <Msi name="sync" cls="setc-btn__spin" />
                    <span>{t('settings.saving')}</span>
                  </>
                ) : saveState === 'saved' ? (
                  <>
                    <Msi name="verified" />
                    <span>{t('settings.savedFlash')}</span>
                  </>
                ) : (
                  <>
                    <Msi name="check_circle" />
                    <span>{t('settings.save')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}