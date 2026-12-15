import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Client } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addClient } from '@/features/clients/clientsSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { clientProfileLink, findDuplicatePhoneClient, normalizePhoneE164 } from '@/shared/utils/clientProfile';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { COUNTRIES, countryByCode } from '@/shared/utils/geo/countries';
import { Modal, SelectField, TextField } from '@/shared/components/ui';

export function NewClientModal({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const allClients = useAppSelector((s) => s.clients.clients);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('');

  const selectedCountry = useMemo(
    () => (countryCode ? countryByCode(countryCode) : undefined),
    [countryCode],
  );
  const dialCode = selectedCountry ? `+${selectedCountry.dial}` : '';
  const nationality = selectedCountry
    ? lang === 'ar'
      ? selectedCountry.nameAr
      : selectedCountry.nameEn
    : '';

  const duplicatePhoneClient = useMemo(
    () => findDuplicatePhoneClient(allClients, phone, countryCode),
    [allClients, phone, countryCode],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || duplicatePhoneClient) return;
    const created: Client = {
      _id: generateObjectId(),
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
      defaultCountryCode: dialCode || undefined,
      phoneNormalized: phone.trim() ? normalizePhoneE164(phone, countryCode) : undefined,
      nationality: nationality || undefined,
      createdAt: new Date().toISOString(),
    };
    dispatch(addClient(created));
    onClose();
    navigate(clientProfileLink(created._id, created.fullName));
  };

  return (
    <Modal open title={t('clients.newClientTitle')} onClose={onClose} size="sm">
      <p className="cld-modal-hint">{t('clients.newClientHint')}</p>
      <form onSubmit={submit} className="cld-modal-form">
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
        {duplicatePhoneClient && <p className="field__error">{t('client.quickAddError')}</p>}
        <div className="cld-modal-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={!!duplicatePhoneClient || !fullName.trim()}
          >
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
