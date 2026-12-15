import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  setDefaultCountryCode,
  setWhatsAppDelaySeconds,
  MIN_WHATSAPP_DELAY,
} from '@/features/settings/settingsSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { COUNTRY_CODES } from '@/shared/utils/messaging/whatsapp';
import { SelectField, NumberField } from '@/shared/components/ui';
import '@/features/messages/components/whatsapp.css';

export function WhatsAppSettings() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const defaultCountryCode = useAppSelector((s) => s.settings.defaultCountryCode);
  const whatsappDelaySeconds = useAppSelector((s) => s.settings.whatsappDelaySeconds);

  return (
    <section className="card wa-card">
      <div>
        <h3 className="wa-card__title">
          {t('settings.whatsapp')}
        </h3>
        <p className="wa-card__hint">{t('settings.whatsappHint')}</p>
      </div>

      <div className="wa-grid">
        <SelectField
          label={t('settings.defaultCountryCode')}
          hint={t('settings.defaultCountryCodeHint')}
          value={defaultCountryCode}
          onChange={(e) => dispatch(setDefaultCountryCode(e.target.value))}
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.id} value={c.code}>
              {c.label}
            </option>
          ))}
        </SelectField>
        <NumberField
          label={t('settings.whatsappDelay')}
          hint={t('settings.whatsappDelayHint').replace(
            '{min}',
            String(MIN_WHATSAPP_DELAY),
          )}
          value={whatsappDelaySeconds}
          min={MIN_WHATSAPP_DELAY}
          onChange={(e) => dispatch(setWhatsAppDelaySeconds(Number(e.target.value)))}
        />
      </div>
    </section>
  );
}