import { useEffect, useState } from 'react';
import type { Airline } from '@/shared/types';
import { useAppDispatch } from '@/shared/store/hooks';
import { addAirline, updateAirline } from '@/features/airlines/airlinesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  emptyAirlineFormValues,
  airlineToFormValues,
  validateAirlineForm,
  formValuesToAirline,
  type AirlineFormValues,
  type AirlineFormErrors,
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
  IconPlane,
} from '@/shared/components/ui';
import { AirlineBannerArt } from './AirlineBannerArt';
import './airlines.css';

interface AirlineFormProps {
  open: boolean;
  editing: Airline | null;
  onClose: () => void;
}

export function AirlineForm({ open, editing, onClose }: AirlineFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();

  const [values, setValues] = useState<AirlineFormValues>(emptyAirlineFormValues);
  const [errors, setErrors] = useState<AirlineFormErrors>({});

  useEffect(() => {
    if (open) {
      setValues(editing ? airlineToFormValues(editing) : emptyAirlineFormValues);
      setErrors({});
    }
  }, [open, editing]);

  const clearError = (key: keyof AirlineFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const set = <K extends keyof AirlineFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateAirlineForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const airline = formValuesToAirline(values, editing ?? undefined);
    if (editing) {
      dispatch(updateAirline(airline));
    } else {
      dispatch(addAirline(airline));
    }
    onClose();
  };

  const banner = (
    <div className="al-form-banner">
      <div className="al-form-banner__content">
        <p className="al-form-banner__eyebrow">
          <IconCalendar className="al-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'airline.formTitle.edit' : 'airline.formTitle.add')}
          <span className="al-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="al-form-banner__title">{t('airline.planHeader')}</h3>
        <p className="al-form-banner__sub">{t('airline.bannerSub')}</p>
      </div>
      <AirlineBannerArt className="al-form-banner__art" />
      <button
        type="button"
        onClick={onClose}
        className="al-form-banner__close"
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
      className="al-form-modal"
      header={banner}
      title={t(editing ? 'airline.formTitle.edit' : 'airline.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="al-form">
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconBuilding className="icon--sm" />
            {t('airline.section.details')}
          </h4>
          <div className="al-form__grid">
            <div className="al-form__full">
              <TextField
                label={t('airline.airlineName')}
                required
                value={values.airlineName}
                onChange={(e) => set('airlineName', e.target.value)}
                error={errors.airlineName ? t(errors.airlineName) : undefined}
                placeholder={t('airline.airlineNamePlaceholder')}
              />
            </div>
            <TextField
              label={t('airline.contactPerson')}
              value={values.contactPerson}
              onChange={(e) => set('contactPerson', e.target.value)}
              hint={t('common.optional')}
            />
            <PhoneCountryFields
              countryValue={values.defaultCountryCode}
              onCountryChange={(value) => set('defaultCountryCode', value)}
              phoneValue={values.contactPhone}
              onPhoneChange={(value) => set('contactPhone', value)}
              countryLabel={t('airline.defaultCountryCode')}
              noneOptionLabel={t('airline.defaultCountryCodeNone')}
              phoneLabel={t('airline.contactPhone')}
              phonePlaceholder={t('form.clientPhonePlaceholder')}
              countryHint={t('common.optional')}
              phoneHint={t('common.optional')}
              phoneError={errors.contactPhone ? t(errors.contactPhone) : undefined}
            />
          </div>
        </section>

        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconFileText className="icon--sm" />
            {t('airline.section.notes')}
          </h4>
          <TextAreaField
            label={t('airline.notes')}
            placeholder={t('airline.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        <div className="al-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn btn--primary">
            <IconPlane className="icon--sm" />
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
