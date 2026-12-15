import { useEffect, useRef, useState } from 'react';
import type { EmailTemplate, TemplateKind } from '@/shared/types';
import { useAppDispatch } from '@/shared/store/hooks';
import { addEmailTemplate, updateEmailTemplate } from '@/features/emailTemplates/emailTemplatesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { formatDate } from '@/shared/utils/format';
import {
  BOOKING_PLACEHOLDERS,
  TRANSFER_PLACEHOLDERS,
  EXCURSION_PLACEHOLDERS,
  FLIGHT_PLACEHOLDERS,
} from '@/shared/utils/messaging/whatsapp';
import {
  Modal,
  SelectField,
  TextField,
  TextAreaField,
  IconMail,
  IconCalendar,
  IconClose,
  IconFileText,
} from '@/shared/components/ui';
import { EmailTemplateBannerArt } from './EmailTemplateBannerArt';
import './emailTemplates.css';

// Email templates only ship the booking/transfer/excursion/flight kinds
// (never 'reminder'), so the maps are partial over TemplateKind.
const KIND_LABELS: Partial<Record<TemplateKind, string>> = {
  booking: 'whatsapp.kindBooking',
  transfer: 'whatsapp.kindTransfer',
  excursion: 'whatsapp.kindExcursion',
  flight: 'whatsapp.kindFlight',
  both: 'whatsapp.kindBoth',
};

const KIND_PLACEHOLDERS: Partial<Record<TemplateKind, readonly string[]>> = {
  booking: BOOKING_PLACEHOLDERS,
  transfer: TRANSFER_PLACEHOLDERS,
  excursion: EXCURSION_PLACEHOLDERS,
  flight: FLIGHT_PLACEHOLDERS,
  both: [...BOOKING_PLACEHOLDERS, ...TRANSFER_PLACEHOLDERS, ...EXCURSION_PLACEHOLDERS, ...FLIGHT_PLACEHOLDERS],
};

interface EmailTemplateFormProps {
  open: boolean;
  editing: EmailTemplate | null;
  onClose: () => void;
}

interface FormValues {
  name: string;
  kind: TemplateKind;
  subject: string;
  body: string;
  subjectAr: string;
  bodyAr: string;
}

interface FormErrors {
  name?: string;
  subject?: string;
  body?: string;
}

const emptyValues: FormValues = {
  name: '',
  kind: 'booking',
  subject: '',
  body: '',
  subjectAr: '',
  bodyAr: '',
};

function toFormValues(tpl: EmailTemplate): FormValues {
  return {
    name: tpl.name,
    kind: tpl.kind ?? 'booking',
    subject: tpl.subject,
    body: tpl.body,
    subjectAr: tpl.subjectAr ?? '',
    bodyAr: tpl.bodyAr ?? '',
  };
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.name.trim()) errors.name = 'validation.required';
  if (!values.subject.trim()) errors.subject = 'validation.required';
  if (!values.body.trim()) errors.body = 'validation.required';
  return errors;
}

function toTemplate(values: FormValues, existing?: EmailTemplate): EmailTemplate {
  return {
    _id: existing?._id ?? generateObjectId(),
    name: values.name.trim(),
    kind: values.kind,
    subject: values.subject.trim(),
    body: values.body.trim(),
    subjectAr: values.subjectAr.trim() || undefined,
    bodyAr: values.bodyAr.trim() || undefined,
    archived: existing?.archived ?? false,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function EmailTemplateForm({ open, editing, onClose }: EmailTemplateFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();

  const [values, setValues] = useState<FormValues>(emptyValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [pendingCaret, setPendingCaret] = useState<number | null>(null);

  type TextFieldKey = 'subject' | 'body' | 'subjectAr' | 'bodyAr';

  const activeFieldRef = useRef<TextFieldKey>('body');
  const activeNodeRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const caretRef = useRef<{ key: TextFieldKey; pos: number }>({ key: 'body', pos: 0 });

  useEffect(() => {
    if (open) {
      setValues(editing ? toFormValues(editing) : emptyValues);
      setErrors({});
      activeFieldRef.current = 'body';
      activeNodeRef.current = null;
      caretRef.current = { key: 'body', pos: 0 };
    }
  }, [open, editing]);

  useEffect(() => {
    if (pendingCaret === null) return;
    const el = activeNodeRef.current;
    setPendingCaret(null);
    window.setTimeout(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(pendingCaret, pendingCaret);
      }
    }, 0);
  }, [pendingCaret]);

  const clearError = (key: keyof FormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const set = <K extends keyof FormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (key in errors) clearError(key as keyof FormErrors);
  };

  const fieldFocusProps = (key: TextFieldKey) => ({
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      activeFieldRef.current = key;
      activeNodeRef.current = e.currentTarget;
    },
    onSelect: (
      e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      const el = e.currentTarget;
      activeFieldRef.current = key;
      activeNodeRef.current = el;
      caretRef.current = { key, pos: el.selectionStart ?? el.value.length };
    },
    onClick: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const el = e.currentTarget;
      activeNodeRef.current = el;
      caretRef.current = { key, pos: el.selectionStart ?? el.value.length };
    },
  });

  const insertPlaceholder = (key: string) => {
    const token = `{${key}}`;
    const { key: fieldKey, pos } = caretRef.current;
    const value = values[fieldKey];
    const next = value.slice(0, pos) + token + value.slice(pos);
    set(fieldKey, next);
    const newPos = pos + token.length;
    caretRef.current = { key: fieldKey, pos: newPos };
    setPendingCaret(newPos);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const tpl = toTemplate(values, editing ?? undefined);
    if (editing) {
      dispatch(updateEmailTemplate(tpl));
    } else {
      dispatch(addEmailTemplate(tpl));
    }
    onClose();
  };

  const placeholders = KIND_PLACEHOLDERS[values.kind] ?? KIND_PLACEHOLDERS.booking ?? [];

  const banner = (
    <div className="et-form-banner">
      <div className="et-form-banner__content">
        <p className="et-form-banner__eyebrow">
          <IconCalendar className="et-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'emailTemplates.formTitle.edit' : 'emailTemplates.formTitle.add')}
          <span className="et-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="et-form-banner__title">{t('emailTemplates.section.details')}</h3>
      </div>
      <EmailTemplateBannerArt className="et-form-banner__art" />
      <button
        type="button"
        onClick={onClose}
        className="et-form-banner__close"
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
      className="et-form-modal"
      header={banner}
      title={t(editing ? 'emailTemplates.formTitle.edit' : 'emailTemplates.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="et-form">
        <section className="et-form__section">
          <h4 className="et-form__section-title">
            <IconMail className="icon--sm" />
            {t('emailTemplates.section.details')}
          </h4>
          <div className="et-form__grid">
            <div className="et-form__full">
              <TextField
                label={t('emailTemplates.name')}
                required
                value={values.name}
                onChange={(e) => set('name', e.target.value)}
                error={errors.name ? t(errors.name) : undefined}
                placeholder={t('emailTemplates.namePlaceholder')}
              />
            </div>
            <div className="et-form__full">
              <SelectField
                label={t('emailTemplates.kind')}
                value={values.kind}
                onChange={(e) => set('kind', e.target.value as TemplateKind)}
              >
                {(Object.keys(KIND_LABELS) as TemplateKind[]).map((k) => (
                  <option key={k} value={k}>{t(KIND_LABELS[k] ?? '')}</option>
                ))}
              </SelectField>
            </div>
          </div>
        </section>

        <section className="et-form__section">
          <h4 className="et-form__section-title">
            <IconFileText className="icon--sm" />
            English
          </h4>
          <div className="et-form__grid">
            <div className="et-form__full">
              <TextField
                label={t('emailTemplates.subject')}
                required
                value={values.subject}
                onChange={(e) => set('subject', e.target.value)}
                error={errors.subject ? t(errors.subject) : undefined}
                placeholder={t('emailTemplates.subjectPlaceholder')}
                {...fieldFocusProps('subject')}
              />
            </div>
            <div className="et-form__full">
              <TextAreaField
                label={t('emailTemplates.body')}
                required
                value={values.body}
                onChange={(e) => set('body', e.target.value)}
                error={errors.body ? t(errors.body) : undefined}
                placeholder={t('emailTemplates.bodyPlaceholder')}
                rows={8}
                {...fieldFocusProps('body')}
              />
            </div>
          </div>
        </section>

        <section className="et-form__section">
          <h4 className="et-form__section-title">
            <IconFileText className="icon--sm" />
            عربي
          </h4>
          <div className="et-form__grid">
            <div className="et-form__full">
              <TextField
                label={t('emailTemplates.subjectAr')}
                value={values.subjectAr}
                onChange={(e) => set('subjectAr', e.target.value)}
                placeholder={t('emailTemplates.subjectArPlaceholder')}
                dir="rtl"
                {...fieldFocusProps('subjectAr')}
              />
            </div>
            <div className="et-form__full">
              <TextAreaField
                label={t('emailTemplates.bodyAr')}
                value={values.bodyAr}
                onChange={(e) => set('bodyAr', e.target.value)}
                placeholder={t('emailTemplates.bodyArPlaceholder')}
                rows={8}
                dir="rtl"
                {...fieldFocusProps('bodyAr')}
              />
            </div>
          </div>
        </section>

        <section className="et-form__section">
          <h4 className="et-form__section-title">
            <IconFileText className="icon--sm" />
            {t('emailTemplates.section.placeholders')}
          </h4>
          <p className="et-form__hint">{t('emailTemplates.placeholderHint')}</p>
          <div className="et-form__placeholders">
            {placeholders.map((key) => (
              <button
                key={key}
                type="button"
                className="et-form__placeholder-tag"
                onClick={() => insertPlaceholder(key)}
              >
                <code>{`{${key}}`}</code>
                <span className="et-form__placeholder-desc">
                  {t(`emailTemplates.placeholders.${key}`)}
                </span>
              </button>
            ))}
          </div>
        </section>

        <div className="et-form__footer">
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
