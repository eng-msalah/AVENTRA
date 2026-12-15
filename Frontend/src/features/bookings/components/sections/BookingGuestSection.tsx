import type { Dispatch, SetStateAction } from 'react';
import {
  AutocompleteInput,
  IconGlobe,
  IconImage,
  NumberField,
  Spinner,
  TextField,
} from '@/shared/components/ui';
import { resolveUploadUrl } from '@/shared/config';
import { useI18n } from '@/shared/hooks/useI18n';
import type { BookingFormErrors, BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingGuestSectionProps {
  values: BookingFormValues;
  errors: BookingFormErrors;
  onSet: SetBookingFormValue;
  setValues: Dispatch<SetStateAction<BookingFormValues>>;
  clearError: (key: keyof BookingFormErrors) => void;
  countrySuggestions: string[];
  passportUploading: boolean;
  onPassportPick: () => void;
  onClearPassportPhoto: () => void;
  onChildrenCount: (value: string) => void;
  onAgeChange: (index: number, value: string) => void;
}

export function BookingGuestSection({
  values,
  errors,
  onSet,
  setValues,
  clearError,
  countrySuggestions,
  passportUploading,
  onPassportPick,
  onClearPassportPhoto,
  onChildrenCount,
  onAgeChange,
}: BookingGuestSectionProps) {
  const { t } = useI18n();
  const childrenCount = Number(values.numberOfChildren) || 0;
  const companionEnabled = values.companionEnabled;

  return (
    <section className="ex-form__section">
      <h4 className="ex-form__section-title">
        <IconGlobe className="icon--sm" />
        {t('form.section.guest')}
      </h4>
      <div className="ex-form__grid">
        <NumberField
          label={t('form.childrenCount')}
          min={0}
          max={20}
          value={values.numberOfChildren}
          onChange={(e) => onChildrenCount(e.target.value)}
          hint={t('form.childrenCountHint')}
        />
      </div>

      {childrenCount > 0 && (
        <div className="ex-form__grid ex-form__grid--3">
          {values.childrenAges.map((age, idx) => (
            <NumberField
              key={idx}
              label={`${t('form.childAge')} ${idx + 1}`}
              min={0}
              max={17}
              value={age}
              onChange={(e) => onAgeChange(idx, e.target.value)}
              error={errors.childrenAges ? t(errors.childrenAges) : undefined}
            />
          ))}
        </div>
      )}

      <label className="ex-form__split-toggle">
        <input
          type="checkbox"
          checked={companionEnabled}
          onChange={(e) => {
            setValues((v) => ({ ...v, companionEnabled: e.target.checked }));
            clearError('companionName');
          }}
          className="ex-form__split-check"
        />
        <span className="ex-form__split-text">
          <span className="ex-form__split-title">
            {t('form.companionEnabled')}
          </span>
          <span className="ex-form__split-hint">{t('form.companionHint')}</span>
        </span>
      </label>

      {companionEnabled && (
        <div className="ex-form__split-panel">
          <div className="ex-form__grid">
            <TextField
              label={t('form.companionName')}
              required
              value={values.companionName}
              onChange={(e) => onSet('companionName', e.target.value)}
              error={errors.companionName ? t(errors.companionName) : undefined}
            />
            <AutocompleteInput
              label={t('form.companionNationality')}
              value={values.companionNationality}
              onChange={(value) => onSet('companionNationality', value)}
              suggestions={countrySuggestions}
              hint={t('common.optional')}
            />
          </div>
        </div>
      )}

      {/* Client passport / ID photo */}
      <div className="bk-form__passport">
        <span className="field-label">
          {t('form.passportPhoto')}
          <span className="field__hint">{t('form.passportPhotoHint')}</span>
        </span>
        {values.passportPhoto ? (
          <div className="bk-form__passport-row">
            <div className="bk-form__passport-thumb">
              <img
                src={resolveUploadUrl(values.passportPhoto)}
                alt=""
                width={80}
                height={80}
                loading="lazy"
                decoding="async"
                className="bk-form__passport-img"
              />
            </div>
            <div className="bk-form__passport-actions">
              <button
                type="button"
                className="ht-photo-row__upload"
                disabled={passportUploading}
                onClick={onPassportPick}
              >
                {passportUploading ? <Spinner className="icon--sm" /> : null}
                {passportUploading ? t('form.passportPhotoUploading') : t('form.passportPhotoChange')}
              </button>
              <button
                type="button"
                className="btn btn--ghost bk-form__passport-remove"
                onClick={onClearPassportPhoto}
              >
                {t('form.passportPhotoRemove')}
              </button>
            </div>
          </div>
        ) : (
          <div className="bk-form__passport-row">
            <div className="bk-form__passport-thumb bk-form__passport-thumb--empty">
              <IconImage className="bk-form__passport-placeholder" />
            </div>
            <div className="bk-form__passport-actions">
              <button
                type="button"
                className="ht-photo-row__upload"
                disabled={passportUploading}
                onClick={onPassportPick}
              >
                {passportUploading ? <Spinner className="icon--sm" /> : null}
                {passportUploading ? t('form.passportPhotoUploading') : t('form.passportPhotoPick')}
              </button>
            </div>
          </div>
        )}
        {errors.passportPhoto && (
          <span className="field__error">{t(errors.passportPhoto)}</span>
        )}
      </div>
    </section>
  );
}
