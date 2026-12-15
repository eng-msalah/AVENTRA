import { useEffect, useState } from 'react';
import type { ExcursionProvider } from '@/shared/types';
import { useAppDispatch } from '@/shared/store/hooks';
import { addProvider, updateProvider } from '@/features/providers/providersSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  emptyProviderFormValues,
  providerToFormValues,
  validateProviderForm,
  formValuesToProvider,
  type ProviderFormValues,
  type ProviderFormErrors,
} from '@/shared/utils/validation';
import { formatDate } from '@/shared/utils/format';
import {
  Modal,
  TextField,
  TextAreaField,
  PhoneCountryFields,
  IconBuilding,
  IconCalendar,
  IconClose,
  IconFileText,
} from '@/shared/components/ui';
import { ProviderBannerArt } from './ProviderBannerArt';
import './providers.css';

interface ProviderFormProps {
  open: boolean;
  editing: ExcursionProvider | null;
  onClose: () => void;
}

export function ProviderForm({ open, editing, onClose }: ProviderFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();

  const [values, setValues] = useState<ProviderFormValues>(emptyProviderFormValues);
  const [errors, setErrors] = useState<ProviderFormErrors>({});

  useEffect(() => {
    if (open) {
      setValues(editing ? providerToFormValues(editing) : emptyProviderFormValues);
      setErrors({});
    }
  }, [open, editing]);

  const clearError = (key: keyof ProviderFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const set = <K extends keyof ProviderFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateProviderForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const provider = formValuesToProvider(values, editing ?? undefined);
    if (editing) {
      dispatch(updateProvider(provider));
    } else {
      dispatch(addProvider(provider));
    }
    onClose();
  };

  const banner = (
    <div className="pv-form-banner">
      <div className="pv-form-banner__content">
        <p className="pv-form-banner__eyebrow">
          <IconCalendar className="pv-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'provider.formTitle.edit' : 'provider.formTitle.add')}
          <span className="pv-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="pv-form-banner__title">{t('provider.planHeader')}</h3>
        <p className="pv-form-banner__sub">{t('provider.bannerSub')}</p>
      </div>
      <ProviderBannerArt className="pv-form-banner__art" />
      <button
        type="button"
        onClick={onClose}
        className="pv-form-banner__close"
        aria-label={t('common.close')}
      >
        <IconClose className="icon--md" />
      </button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      className="pv-form-modal"
      header={banner}
      title={t(editing ? 'provider.formTitle.edit' : 'provider.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="pv-form">
        <section className="pv-form__section">
          <h4 className="pv-form__section-title">
            <IconBuilding className="icon--sm" />
            {t('provider.section.details')}
          </h4>
          <div className="pv-form__grid">
            <div className="pv-form__full">
              <TextField
                label={t('provider.providerName')}
                required
                value={values.providerName}
                onChange={(e) => set('providerName', e.target.value)}
                error={errors.providerName ? t(errors.providerName) : undefined}
                placeholder={t('provider.providerNamePlaceholder')}
              />
            </div>
            <TextField
              label={t('provider.contactPerson')}
              value={values.contactPerson}
              onChange={(e) => set('contactPerson', e.target.value)}
              hint={t('common.optional')}
            />
            <PhoneCountryFields
              countryValue={values.defaultCountryCode}
              onCountryChange={(value) => set('defaultCountryCode', value)}
              phoneValue={values.contactPhone}
              onPhoneChange={(value) => set('contactPhone', value)}
              countryLabel={t('provider.defaultCountryCode')}
              noneOptionLabel={t('provider.defaultCountryCodeNone')}
              phoneLabel={t('provider.contactPhone')}
              phonePlaceholder={t('form.clientPhonePlaceholder')}
              countryHint={t('common.optional')}
              phoneHint={t('common.optional')}
              phoneError={errors.contactPhone ? t(errors.contactPhone) : undefined}
            />
          </div>
        </section>

        <section className="pv-form__section">
          <h4 className="pv-form__section-title">
            <IconFileText className="icon--sm" />
            {t('provider.section.notes')}
          </h4>
          <TextAreaField
            label={t('provider.notes')}
            placeholder={t('provider.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        <div className="pv-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn btn--primary">
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
