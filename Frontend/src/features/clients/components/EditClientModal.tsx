import { useState, useMemo, type FormEvent } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import type { ClientProfile } from '@/shared/utils/clientProfile';
import { findDuplicatePhoneClient } from '@/shared/utils/clientProfile';
import { COUNTRIES, countryByCode, countryByDial, countryByName } from '@/shared/utils/geo/countries';
import { useAppSelector } from '@/shared/store/hooks';
import { Modal, SelectField, TextField } from '@/shared/components/ui';
import './clientProfile.css';

export interface ClientEditValues {
  fullName: string;
  phone: string;
  defaultCountryCode: string;
  nationality: string;
  companionName: string;
  companionNationality: string;
}

interface Props {
  client: ClientProfile;
  onClose: () => void;
  onSave: (values: ClientEditValues) => void;
}

function resolveInitialCountryCode(
  client: ClientProfile,
): string {
  if (client.defaultCountryCode) {
    const match = countryByDial(client.defaultCountryCode);
    if (match) return match.code;
  }
  if (client.nationality) {
    const match = countryByName(client.nationality);
    if (match) return match.code;
  }
  return '';
}

export function EditClientModal({ client, onClose, onSave }: Props) {
  const { t, lang } = useI18n();
  const allClients = useAppSelector((s) => s.clients.clients);
  const [fullName, setFullName] = useState(client.name);
  const [phone, setPhone] = useState(client.phone ?? '');
  const [countryCode, setCountryCode] = useState(resolveInitialCountryCode(client));
  const [companionName, setCompanionName] = useState(client.companionName ?? '');
  const [companionNationality, setCompanionNationality] = useState(
    client.companionNationality ?? '',
  );

  const selectedCountry = useMemo(() => countryByCode(countryCode), [countryCode]);
  const dialCode = selectedCountry ? `+${selectedCountry.dial}` : '';
  const nationality = selectedCountry ? (lang === 'ar' ? selectedCountry.nameAr : selectedCountry.nameEn) : '';

  const duplicatePhoneClient = useMemo(() => {
    if (!phone.trim()) return null;
    return findDuplicatePhoneClient(allClients, phone, countryCode, client.clientId);
  }, [allClients, phone, countryCode, client.clientId]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (duplicatePhoneClient) return;
    onSave({
      fullName,
      phone,
      defaultCountryCode: dialCode,
      nationality,
      companionName,
      companionNationality,
    });
  };

  return (
    <Modal
      open
      title={t('clientProfile.editTitle')}
      onClose={onClose}
      size="sm"
    >
      <p className="cp-edit-hint">{t('clientProfile.editHint')}</p>
      <form onSubmit={submit} className="cp-edit-form">
        <TextField
          label={t('clientProfile.fullName')}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          required
          autoFocus
        />
        <TextField
          label={t('clientProfile.phone')}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          dir="ltr"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
        />
        <SelectField
          label={t('clientProfile.country')}
          value={countryCode}
          onChange={(e) => setCountryCode(e.target.value)}
        >
          <option value="">{t('clientProfile.countryPlaceholder')}</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {lang === 'ar' ? c.nameAr : c.nameEn}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('clientProfile.defaultCountryCode')}
          value={dialCode}
          disabled
        />
        <TextField
          label={t('clientProfile.nationality')}
          value={nationality}
          disabled
        />
        <TextField
          label={t('clientProfile.travelingWith')}
          value={companionName}
          onChange={(e) => setCompanionName(e.target.value)}
        />
        <TextField
          label={t('clientProfile.companionNationality')}
          value={companionNationality}
          onChange={(e) => setCompanionNationality(e.target.value)}
        />

        <div className="cp-edit-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!!duplicatePhoneClient}
          >
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
