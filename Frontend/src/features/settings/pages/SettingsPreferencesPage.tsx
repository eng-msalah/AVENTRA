import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { setBaseCurrency, setLanguage } from '@/features/settings/settingsSlice';
import type { ThemeMode } from '@/features/theme/themeSlice';
import { useTheme } from '@/features/theme/useTheme';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { LANGUAGE_NAMES, type Language } from '@/shared/i18n';
import { SelectField } from '@/shared/components/ui';

export default function SettingsPreferencesPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const baseCurrency = useAppSelector((s) => s.settings.baseCurrency);
  const { mode: theme, setMode } = useTheme();
  const currencies = useCurrencies();

  return (
    <section className="card st-card">
      <div>
        <h3 className="st-card__title">{t('settings.preferences')}</h3>
        <p className="st-card__hint">{t('settings.preferencesHint')}</p>
      </div>
      <div className="st-form-grid">
        <SelectField
          label={t('settings.baseCurrency')}
          hint={t('settings.baseCurrencyHint')}
          value={baseCurrency}
          onChange={(e) => dispatch(setBaseCurrency(e.target.value))}
        >
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} — {c.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('settings.language')}
          hint={t('settings.languageHint')}
          value={lang}
          onChange={(e) => dispatch(setLanguage(e.target.value as Language))}
        >
          {(['ar', 'en'] as Language[]).map((l) => (
            <option key={l} value={l}>
              {LANGUAGE_NAMES[l]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('settings.theme')}
          hint={t('settings.themeHint')}
          value={theme}
          onChange={(e) => setMode(e.target.value as ThemeMode)}
        >
          {(['system', 'light', 'dark'] as ThemeMode[]).map((m) => (
            <option key={m} value={m}>
              {t(
                m === 'system'
                  ? 'settings.themeSystem'
                  : m === 'light'
                    ? 'settings.themeLight'
                    : 'settings.themeDark',
              )}
            </option>
          ))}
        </SelectField>
      </div>
    </section>
  );
}
