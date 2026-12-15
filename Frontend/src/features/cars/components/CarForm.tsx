import { useEffect, useMemo, useState } from 'react';
import type { Car, Employee } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addCar, updateCar } from '@/features/cars/carsSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { useSavedValues } from '@/features/savedValues/useSavedValues';
import { formatDate } from '@/shared/utils/format';
import {
  emptyCarFormValues,
  carToFormValues,
  validateCarForm,
  formValuesToCar,
  type CarFormValues,
  type CarFormErrors,
} from '@/shared/utils/validation';
import {
  Modal,
  TextField,
  TextAreaField,
  AutocompleteInput,
  PhoneCountryFields,
  IconCar,
  IconCalendar,
  IconClose,
} from '@/shared/components/ui';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import { CarFormBannerArt } from './CarFormBannerArt';
import './cars.css';

interface CarFormProps {
  open: boolean;
  editing: Car | null;
  onClose: () => void;
}

export function CarForm({ open, editing, onClose }: CarFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const saved = useSavedValues();
  const employees = useAppSelector((s) => s.employees.employees);

  const activeEmployees = useMemo(
    () => employees.filter((e) => !e.archived),
    [employees],
  );

  const [values, setValues] = useState<CarFormValues>(emptyCarFormValues);
  const [errors, setErrors] = useState<CarFormErrors>({});

  useEffect(() => {
    if (open) {
      setValues(editing ? carToFormValues(editing) : emptyCarFormValues);
      setErrors({});
    }
  }, [open, editing]);

  const clearError = (key: keyof CarFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const set = <K extends keyof CarFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
  };

  const handleDriverChange = (employee: Employee | null) => {
    setValues((v) => ({
      ...v,
      driverEmployeeId: employee?._id ?? '',
      driverName: employee?.fullName ?? v.driverName,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateCarForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const car = formValuesToCar(values, editing ?? undefined);
    saved.remember('carModels', [values.carType]);
    saved.remember('driverNames', [values.driverName]);
    if (editing) {
      dispatch(updateCar(car));
    } else {
      dispatch(addCar(car));
    }
    onClose();
  };

  const banner = (
    <div className="cr-form-banner">
      <div className="cr-form-banner__content">
        <p className="cr-form-banner__eyebrow">
          <IconCalendar className="cr-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'cars.formTitle.edit' : 'cars.formTitle.add')}
          <span className="cr-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="cr-form-banner__title">{t('cars.planHeader')}</h3>
        <p className="cr-form-banner__sub">{t('cars.bannerSub')}</p>
      </div>
      <CarFormBannerArt />
      <button
        type="button"
        onClick={onClose}
        className="cr-form-banner__close"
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
      className="cr-form-modal"
      header={banner}
      title={t(editing ? 'cars.formTitle.edit' : 'cars.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="cr-form">
        <div className="cr-form__grid">
          <AutocompleteInput
            label={t('cars.carType')}
            required
            value={values.carType}
            onChange={(value) => set('carType', value)}
            suggestions={saved.carModels}
            placeholder={t('cars.carTypePlaceholder')}
            error={errors.carType ? t(errors.carType) : undefined}
          />
          <TextField
            label={t('cars.plateNumber')}
            value={values.plateNumber}
            onChange={(e) => set('plateNumber', e.target.value)}
            placeholder={t('cars.plateNumberPlaceholder')}
            hint={t('common.optional')}
          />
          <EmployeeSelectField
            label={t('cars.defaultDriver')}
            value={values.driverEmployeeId}
            employees={activeEmployees}
            fallbackName={values.driverName}
            onChange={handleDriverChange}
            hint={t('common.optional')}
          />
          <PhoneCountryFields
            countryValue={values.defaultCountryCode}
            onCountryChange={(value) => set('defaultCountryCode', value)}
            phoneValue={values.driverPhone}
            onPhoneChange={(value) => set('driverPhone', value)}
            countryLabel={t('cars.defaultCountryCode')}
            noneOptionLabel={t('cars.defaultCountryCodeNone')}
            phoneLabel={t('cars.driverPhone')}
            phonePlaceholder={t('cars.driverPhonePlaceholder')}
            countryHint={t('common.optional')}
            phoneHint={t('common.optional')}
            phoneError={errors.driverPhone ? t(errors.driverPhone) : undefined}
          />
        </div>

        <section className="cr-form__section">
          <h4 className="cr-form__section-title">
            <IconCar className="icon--sm" />
            {t('cars.notes')}
          </h4>
          <TextAreaField
            label={t('cars.notes')}
            placeholder={t('cars.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        <div className="cr-form__footer">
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
