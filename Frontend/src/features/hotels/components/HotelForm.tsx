import { useEffect, useState } from 'react';
import type { Hotel } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addHotel, updateHotel } from '@/features/hotels/hotelsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  emptyHotelFormValues,
  hotelToFormValues,
  validateHotelForm,
  formValuesToHotel,
  type HotelFormValues,
  type HotelFormErrors,
} from '@/shared/utils/validation';
import { formatDate } from '@/shared/utils/format';
import { uploadHotelPhoto } from '@/shared/utils/media/hotelPhotos';
import { resolveUploadUrl } from '@/shared/config';
import {
  EGYPT_CITY_OTHER,
  isManagedCity,
} from '@/shared/utils/geo/egyptCities';
import {
  Modal,
  TextField,
  NumberField,
  SelectField,
  TextAreaField,
  PhoneCountryFields,
  IconBuilding,
  IconCalendar,
  IconClose,
  IconFileText,
  IconImage,
  IconMail,
  IconPercent,
  IconPlus,
  IconTrash,
  Spinner,
} from '@/shared/components/ui';
import { HotelBannerArt } from './HotelBannerArt';
import '@/features/airlines/components/airlines.css';
import './hotels.css';

interface HotelFormProps {
  open: boolean;
  editing: Hotel | null;
  onClose: () => void;
}

export function HotelForm({ open, editing, onClose }: HotelFormProps) {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const currencies = useCurrencies();
  const globalMarkup = useAppSelector((s) => s.settings.hotelMarkup);
  const cities = useAppSelector((s) => s.cities.cities);

  const [values, setValues] = useState<HotelFormValues>(emptyHotelFormValues);
  const [errors, setErrors] = useState<HotelFormErrors>({});
  const [cityOther, setCityOther] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setValues(editing ? hotelToFormValues(editing) : emptyHotelFormValues());
      setCityOther(!!editing?.city && !isManagedCity(editing.city, cities));
      setErrors({});
    }
  }, [open, editing]);

  const clearError = (key: keyof HotelFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const set = <K extends keyof HotelFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
  };

  const setPhoto = (index: number, key: 'id' | 'url' | 'caption', value: string) => {
    setValues((v) => {
      const photos = v.photos.map((p, idx) => (idx === index ? { ...p, [key]: value } : p));
      return { ...v, photos };
    });
  };

  const addPhoto = () => {
    setValues((v) => ({
      ...v,
      photos: [...v.photos, { id: '', url: '', caption: '' }],
    }));
  };

  const removePhoto = (index: number) => {
    setValues((v) => {
      const photos = v.photos.filter((_, idx) => idx !== index);
      return { ...v, photos };
    });
  };

  const handlePhotoFile = async (index: number, file: File) => {
    setUploadingIdx(index);
    const result = await uploadHotelPhoto(file);
    if (result.ok && result.url) {
      setPhoto(index, 'url', result.url);
      if (result.id) setPhoto(index, 'id', result.id);
    }
    setUploadingIdx(null);
  };

  const setEmail = (index: number, key: 'label' | 'address', value: string) => {
    setValues((v) => {
      const emails = v.emails.map((e, idx) => (idx === index ? { ...e, [key]: value } : e));
      return { ...v, emails };
    });
    setErrors((e) => {
      const key2 = `email_${index}` as keyof HotelFormErrors;
      if (!e[key2]) return e;
      const next = { ...e };
      delete next[key2];
      return next;
    });
  };

  const addEmail = () => {
    setValues((v) => ({
      ...v,
      emails: [...v.emails, { label: '', address: '' }],
    }));
  };

  const removeEmail = (index: number) => {
    setValues((v) => {
      const emails = v.emails.filter((_, idx) => idx !== index);
      return { ...v, emails };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateHotelForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const hotel = formValuesToHotel(values, editing ?? undefined);
    if (editing) {
      dispatch(updateHotel(hotel));
    } else {
      dispatch(addHotel(hotel));
    }
    onClose();
  };

  const markupLabel =
    globalMarkup.mode === 'percentage'
      ? `${globalMarkup.value}%`
      : `${globalMarkup.value.toLocaleString()} ${currencies.find((c) => c.code === 'EGP')?.code ?? 'EGP'}`;

  const banner = (
    <div className="al-form-banner">
      <div className="al-form-banner__content">
        <p className="al-form-banner__eyebrow">
          <IconCalendar className="al-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'hotel.formTitle.edit' : 'hotel.formTitle.add')}
          <span className="al-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="al-form-banner__title">{t('hotel.planHeader')}</h3>
        <p className="al-form-banner__sub">{t('hotel.bannerSub')}</p>
      </div>
      <HotelBannerArt className="al-form-banner__art" />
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
      title={t(editing ? 'hotel.formTitle.edit' : 'hotel.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="al-form">
        {/* Hotel details */}
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconBuilding className="icon--sm" />
            {t('hotel.section.details')}
          </h4>
          <div className="al-form__grid">
            <div className="al-form__full">
              <TextField
                label={t('hotel.hotelName')}
                required
                value={values.hotelName}
                onChange={(e) => set('hotelName', e.target.value)}
                placeholder={t('hotel.hotelNamePlaceholder')}
                error={errors.hotelName ? t(errors.hotelName) : undefined}
              />
            </div>
            <SelectField
              label={t('hotel.city')}
              value={cityOther ? EGYPT_CITY_OTHER : values.city}
              onChange={(e) => {
                const v = e.target.value;
                if (v === EGYPT_CITY_OTHER) {
                  setCityOther(true);
                  set('city', '');
                } else {
                  setCityOther(false);
                  set('city', v);
                }
              }}
              hint={t('common.optional')}
            >
              <option value="">{t('hotel.citySelectPlaceholder')}</option>
              {cities.map((c) => (
                <option key={c._id} value={c.nameEn}>
                  {lang === 'ar' && c.nameAr ? c.nameAr : c.nameEn}
                </option>
              ))}
              <option value={EGYPT_CITY_OTHER}>{t('hotel.cityOther')}</option>
            </SelectField>
            {cityOther && (
              <div className="al-form__full">
                <TextField
                  label={t('hotel.cityOther')}
                  value={values.city}
                  onChange={(e) => set('city', e.target.value)}
                  placeholder={t('hotel.cityPlaceholder')}
                  hint={t('common.optional')}
                />
              </div>
            )}
            <PhoneCountryFields
              countryValue={values.defaultCountryCode}
              onCountryChange={(value) => set('defaultCountryCode', value)}
              phoneValue={values.phone}
              onPhoneChange={(value) => set('phone', value)}
              countryLabel={t('hotel.defaultCountryCode')}
              noneOptionLabel={t('hotel.defaultCountryCodeNone')}
              phoneLabel={t('hotel.phone')}
              phonePlaceholder={t('form.clientPhonePlaceholder')}
              countryHint={t('common.optional')}
              phoneHint={t('common.optional')}
              phoneError={errors.phone ? t(errors.phone) : undefined}
            />
            <div className="al-form__full">
              <TextField
                label={t('hotel.contactPerson')}
                value={values.contactPerson}
                onChange={(e) => set('contactPerson', e.target.value)}
                placeholder={t('hotel.contactPersonPlaceholder')}
                hint={t('common.optional')}
              />
            </div>
          </div>
        </section>

        {/* Markup override */}
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconPercent className="icon--sm" />
            {t('hotel.section.markup')}
          </h4>
          <label className="ex-form__split-toggle">
            <input
              type="checkbox"
              checked={values.markupEnabled}
              onChange={(e) => setValues((v) => ({ ...v, markupEnabled: e.target.checked }))}
              className="ex-form__split-check"
            />
            <span className="ex-form__split-text">
              <span className="ex-form__split-title">{t('hotel.markupOverride')}</span>
              <span className="ex-form__split-hint">
                {t('hotel.markupOverrideHint').replace('{global}', markupLabel)}
              </span>
            </span>
          </label>

          {values.markupEnabled && (
            <div className="al-form__grid">
              <SelectField
                label={t('hotel.markupMode')}
                value={values.markupMode}
                onChange={(e) => set('markupMode', e.target.value)}
              >
                <option value="percentage">{t('hotel.markupPercentage')}</option>
                <option value="fixed">{t('hotel.markupFixedMode')}</option>
              </SelectField>
              <NumberField
                label={t('hotel.markupValue')}
                min={0}
                step="0.01"
                value={values.markupValue}
                onChange={(e) => set('markupValue', e.target.value)}
                hint={t('hotel.markupValueHint')}
                error={errors.markupValue ? t(errors.markupValue) : undefined}
              />
            </div>
          )}
        </section>

        {/* Photos */}
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconImage className="icon--sm" />
            {t('hotel.section.photos')}
          </h4>
          <p className="ht-form__hint">{t('hotel.photosHint')}</p>

          {values.photos.map((photo, idx) => (
            <div key={photo.id || idx} className="ht-photo-row">
              <div className="ht-photo-row__thumb">
                {photo.url ? (
                  <img src={resolveUploadUrl(photo.url)} alt="" width={48} height={48} loading="lazy" decoding="async" className="ht-photo-row__img" />
                ) : (
                  <IconImage className="ht-photo-row__placeholder" />
                )}
              </div>
              <div className="ht-photo-row__fields">
                <button
                  type="button"
                  className="ht-photo-row__upload"
                  disabled={uploadingIdx === idx}
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = 'image/*';
                    input.onchange = (e) => {
                      const file = (e.target as HTMLInputElement).files?.[0];
                      if (file) handlePhotoFile(idx, file);
                    };
                    input.click();
                  }}
                >
                  {uploadingIdx === idx ? (
                    <Spinner className="icon--sm" />
                  ) : null}
                  {uploadingIdx === idx ? t('hotel.photoUploading') : photo.url ? t('hotel.photoChange') : t('hotel.photoPick')}
                </button>
                <TextField
                  label={t('hotel.photoCaption')}
                  value={photo.caption}
                  onChange={(e) => setPhoto(idx, 'caption', e.target.value)}
                  placeholder={t('hotel.photoCaptionPlaceholder')}
                  hint={t('common.optional')}
                />
              </div>
              <button
                type="button"
                onClick={() => removePhoto(idx)}
                className="ht-photo-row__remove"
                aria-label={t('hotel.removePhoto')}
              >
                <IconTrash className="icon--sm" />
              </button>
            </div>
          ))}

          <button type="button" className="btn btn--secondary" onClick={addPhoto}>
            <IconPlus className="icon--sm" />
            {t('hotel.addPhoto')}
          </button>
        </section>

        {/* Emails */}
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconMail className="icon--sm" />
            {t('hotel.section.emails')}
          </h4>
          <p className="ht-form__hint">{t('hotel.emailsHint')}</p>

          {values.emails.map((email, idx) => (
            <div key={idx} className="ht-room-type">
              <div className="ht-room-type__head">
                <span className="ht-room-type__title">
                  {t('hotelEmail.subjectPrefix')} {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeEmail(idx)}
                  className="ht-room-type__remove"
                >
                  <IconTrash className="icon--sm" />
                  {t('hotel.removeEmail')}
                </button>
              </div>
              <div className="al-form__grid">
                <TextField
                  label={t('hotel.emailLabel')}
                  value={email.label}
                  onChange={(e) => setEmail(idx, 'label', e.target.value)}
                  placeholder={t('hotel.emailLabelPlaceholder')}
                  hint={t('hotelEmail.labelOptional')}
                />
                <TextField
                  label={t('hotel.emailAddress')}
                  value={email.address}
                  onChange={(e) => setEmail(idx, 'address', e.target.value)}
                  placeholder={t('hotel.emailAddressPlaceholder')}
                  dir="ltr"
                  inputMode="email"
                  error={errors[`email_${idx}` as keyof HotelFormErrors] ? t(errors[`email_${idx}` as keyof HotelFormErrors]!) : undefined}
                />
              </div>
            </div>
          ))}

          <button type="button" className="btn btn--secondary" onClick={addEmail}>
            <IconPlus className="icon--sm" />
            {t('hotel.addEmail')}
          </button>
        </section>

        {/* Notes */}
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconFileText className="icon--sm" />
            {t('hotel.section.notes')}
          </h4>
          <TextAreaField
            label={t('hotel.notes')}
            placeholder={t('hotel.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        <div className="al-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn btn--primary">
            <IconBuilding className="icon--sm" />
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
