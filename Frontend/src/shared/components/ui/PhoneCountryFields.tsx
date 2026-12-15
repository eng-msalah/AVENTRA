import { useI18n } from '@/shared/hooks/useI18n';
import { COUNTRIES, countryByCode, countryByDial } from '@/shared/utils/geo/countries';
import { SelectField, TextField } from './Field';

interface PhoneCountryFieldsProps {
  /** Stored dial prefix, e.g. "+20" ('' when no country is selected). */
  countryValue: string;
  /** Receives the stored dial prefix ("+20") or '' when cleared. */
  onCountryChange: (dialPrefix: string) => void;
  phoneValue: string;
  onPhoneChange: (phone: string) => void;
  /** Pre-translated labels for each field. */
  countryLabel: string;
  noneOptionLabel: string;
  phoneLabel: string;
  phonePlaceholder?: string;
  phoneRequired?: boolean;
  phoneError?: string;
  countryHint?: string;
  phoneHint?: string;
}

/**
 * Client-style country + phone entry shared by every record form (hotel,
 * employee, provider, airline, car): pick a country by its localized name and
 * the dial code is derived and shown read-only next to the local number —
 * mirroring the Client form/edit modal. The stored value stays the dial
 * prefix ("+20"), so no data migration is needed.
 */
export function PhoneCountryFields({
  countryValue,
  onCountryChange,
  phoneValue,
  onPhoneChange,
  countryLabel,
  noneOptionLabel,
  phoneLabel,
  phonePlaceholder,
  phoneRequired,
  phoneError,
  countryHint,
  phoneHint,
}: PhoneCountryFieldsProps) {
  const { t, lang } = useI18n();
  const selectedCode = countryValue ? (countryByDial(countryValue)?.code ?? '') : '';
  const dialPreview = selectedCode ? `+${countryByCode(selectedCode)!.dial}` : '';

  return (
    <>
      <SelectField
        label={countryLabel}
        value={selectedCode}
        onChange={(e) =>
          onCountryChange(e.target.value ? `+${countryByCode(e.target.value)!.dial}` : '')
        }
        hint={countryHint}
      >
        <option value="">{noneOptionLabel}</option>
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            {lang === 'ar' ? c.nameAr : c.nameEn}
          </option>
        ))}
      </SelectField>
      <TextField
        label={t('clientProfile.defaultCountryCode')}
        value={dialPreview}
        disabled
        dir="ltr"
      />
      <TextField
        label={phoneLabel}
        value={phoneValue}
        onChange={(e) => onPhoneChange(e.target.value)}
        placeholder={phonePlaceholder}
        dir="ltr"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required={phoneRequired}
        error={phoneError}
        hint={phoneHint}
      />
    </>
  );
}
