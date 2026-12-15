import { useEffect, useRef, useState } from 'react';
import type { Employee } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addEmployee, updateEmployee } from '@/features/employees/employeesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { employeeEmailSuggestion, agencyEmailDomain } from '@/shared/utils/messaging/agencyEmail';
import {
  emptyEmployeeFormValues,
  employeeToFormValues,
  validateEmployeeForm,
  formValuesToEmployee,
  type EmployeeFormValues,
  type EmployeeFormErrors,
} from '@/shared/utils/validation';
import { authedFetch } from '@/shared/api/client';
import { formatDate } from '@/shared/utils/format';
import {
  Modal,
  TextField,
  TextAreaField,
  EmailDomainField,
  PhoneCountryFields,
  ModernSelect,
  IconAlert,
  IconBriefcase,
  IconCalendar,
  IconClose,
  IconFileText,
  Spinner,
} from '@/shared/components/ui';
import { EmployeeBannerArt } from './EmployeeBannerArt';
import { PositionRoleField } from './PositionRoleField';
import '@/features/airlines/components/airlines.css';
import '@/features/employees/components/employeeAuth.css';

interface EmployeeFormProps {
  open: boolean;
  editing: Employee | null;
  onClose: () => void;
  /** Invoked after a new employee + login account was created successfully. */
  onAccountCreated?: () => void;
}

export function EmployeeForm({ open, editing, onClose, onAccountCreated }: EmployeeFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const agency = useAppSelector((s) => s.settings.agency);
  const employees = useAppSelector((s) => s.employees.employees);

  const [values, setValues] = useState<EmployeeFormValues>(emptyEmployeeFormValues());
  const [errors, setErrors] = useState<EmployeeFormErrors>({});
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /** Once the user edits the email manually, stop auto-generating from the name. */
  const emailTouchedRef = useRef(false);

  useEffect(() => {
    if (open) {
      setValues(editing ? employeeToFormValues(editing) : emptyEmployeeFormValues());
      setErrors({});
      setPassword('');
      setPasswordError(undefined);
      setFormError(null);
      emailTouchedRef.current = false;
    }
  }, [open, editing]);

  const clearError = (key: keyof EmployeeFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const set = <K extends keyof EmployeeFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (editing) {
      const nextErrors = validateEmployeeForm(values);
      // No duplicate emails allowed — compare against the directory (server
      // remains the authority and rejects duplicates as well).
      const target = values.email.trim().toLowerCase();
      const duplicated = employees.some(
        (e) => e._id !== editing._id && (e.email || '').trim().toLowerCase() === target,
      );
      if (duplicated) nextErrors.email = 'employeeAuth.errors.emailExists';
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;
      // Persist the change to the backend so it survives a reload / other
      // devices — previously the edit branch only updated local Redux, so the
      // position/role edit was silently dropped (no server write at all).
      setSubmitting(true);
      try {
        const res = await authedFetch('PUT', `/auth/users/${editing._id}`, {
          name: values.fullName.trim(),
          email: values.email.trim(),
          position: values.position.trim() || undefined,
          phone: values.phone.trim() || undefined,
          defaultCountryCode: values.defaultCountryCode || undefined,
        });
        if (!res.ok) {
          setFormError(
            res.code === 'CONFLICT_ERROR' || res.code === 'DUPLICATE_KEY'
              ? t('employeeAuth.errors.emailExists')
              : t('auth.genericError'),
          );
          return;
        }
        const u = res.user as { fullName?: string; email?: string; position?: string; phone?: string; defaultCountryCode?: string } | undefined;
        const updated = formValuesToEmployee(values, editing);
        if (u) {
          updated.fullName = u.fullName || updated.fullName;
          updated.email = u.email ?? updated.email;
          updated.position = u.position ?? updated.position;
          updated.phone = u.phone ?? updated.phone;
        }
        dispatch(updateEmployee(updated));
        onClose();
      } catch {
        setFormError(t('auth.genericError'));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const nextErrors = validateEmployeeForm(values);
    if (!values.email.trim()) nextErrors.email = 'validation.required';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (password.length < 8) {
      setPasswordError(t('employeeAuth.errors.passwordTooShort'));
      return;
    }
    setPasswordError(undefined);

    setSubmitting(true);
    try {
      const res = await authedFetch('POST', '/auth/users', {
        name: values.fullName.trim(),
        email: values.email.trim(),
        password,
        role: values.role,
        position: values.position.trim() || undefined,
        phone: values.phone.trim() || undefined,
        defaultCountryCode: values.defaultCountryCode || undefined,
        notes: values.notes.trim() || undefined,
      });
      if (!res.ok) {
        setFormError(
          res.code === 'CONFLICT_ERROR' || res.code === 'DUPLICATE_KEY'
            ? t('employeeAuth.errors.emailExists')
            : t('auth.genericError'),
        );
        return;
      }
      if (res.employee) {
        dispatch(addEmployee(res.employee as unknown as Employee));
      }
      onAccountCreated?.();
      onClose();
    } catch {
      setFormError(t('auth.genericError'));
    } finally {
      setSubmitting(false);
    }
  };

  const banner = (
    <div className="al-form-banner">
      <div className="al-form-banner__content">
        <p className="al-form-banner__eyebrow">
          <IconCalendar className="al-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'employee.formTitle.edit' : 'employee.formTitle.add')}
          <span className="al-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="al-form-banner__title">{t('employee.planHeader')}</h3>
        <p className="al-form-banner__sub">{t('employee.bannerSub')}</p>
      </div>
      <EmployeeBannerArt className="al-form-banner__art" />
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
      title={t(editing ? 'employee.formTitle.edit' : 'employee.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="al-form">
        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconBriefcase className="icon--sm" />
            {t('employee.section.details')}
          </h4>
          <div className="al-form__grid">
            <div className="al-form__full">
              <TextField
                label={t('employee.fullName')}
                required
                value={values.fullName}
                onChange={(e) => {
                  set('fullName', e.target.value);
                  // Auto-fill the constant-domain email preview until the
                  // user edits it manually. The server forces the domain anyway.
                  if (!editing && !emailTouchedRef.current) {
                    const suggestion = employeeEmailSuggestion(
                      e.target.value,
                      agency?.name || '',
                    );
                    if (suggestion) set('email', suggestion);
                  }
                }}
                placeholder={t('employee.fullNamePlaceholder')}
                error={errors.fullName ? t(errors.fullName) : undefined}
              />
            </div>
            <PositionRoleField
              label={t('employee.position')}
              value={values.position}
              onChange={(value) => set('position', value)}
              hint={t('common.optional')}
            />
            {!editing && (
              <div className="al-form__field">
                <label className="field-label" htmlFor="emp-permission-role">
                  {t('employee.permissionRole')}
                </label>
                <ModernSelect
                  id="emp-permission-role"
                  block
                  value={values.role}
                  onChange={(e) => {
                    const nextRole = e.target.value === 'admin' ? 'admin' : 'staff';
                    set('role', nextRole);
                    // Administrators get the position auto-set to "Admin" so the
                    // title always agrees with the access level.
                    if (nextRole === 'admin') set('position', 'Admin');
                  }}
                >
                  <option value="staff">{t('employee.permissionRole.staff')}</option>
                  <option value="admin">{t('employee.permissionRole.admin')}</option>
                </ModernSelect>
                <p className="field__hint">{t('employee.permissionRoleHint')}</p>
              </div>
            )}
            <PhoneCountryFields
              countryValue={values.defaultCountryCode}
              onCountryChange={(value) => set('defaultCountryCode', value)}
              phoneValue={values.phone}
              onPhoneChange={(value) => set('phone', value)}
              countryLabel={t('employee.defaultCountryCode')}
              noneOptionLabel={t('employee.defaultCountryCodeNone')}
              phoneLabel={t('employee.phone')}
              phonePlaceholder={t('form.clientPhonePlaceholder')}
              countryHint={t('common.optional')}
              phoneHint={t('common.optional')}
              phoneError={errors.phone ? t(errors.phone) : undefined}
            />
            <div className="al-form__full">
              <EmailDomainField
                label={t('employee.email')}
                domain={`@${agencyEmailDomain(agency?.name || 'agency')}`}
                value={values.email.includes('@') ? values.email.split('@')[0] : values.email}
                onChange={(local) => {
                  emailTouchedRef.current = true;
                  const domain = agencyEmailDomain(agency?.name || 'agency');
                  set('email', local.trim() ? `${local}@${domain}` : '');
                }}
                placeholder={t('employee.emailPlaceholder')}
                required={!editing}
                hint={editing ? t('common.optional') : t('employee.emailLoginHint')}
                error={errors.email ? t(errors.email) : undefined}
              />
            </div>
            {!editing && (
              <div className="al-form__full">
                <TextField
                  label={t('employee.password')}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  dir="ltr"
                  required
                  hint={t('employee.passwordHint')}
                  error={passwordError}
                />
              </div>
            )}
          </div>
        </section>

        <section className="al-form__section">
          <h4 className="al-form__section-title">
            <IconFileText className="icon--sm" />
            {t('employee.section.notes')}
          </h4>
          <TextAreaField
            label={t('employee.notes')}
            placeholder={t('employee.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        {formError && (
          <p className="emp-alert emp-alert--error">
            <IconAlert className="icon--sm" />
            {formError}
          </p>
        )}

        <div className="al-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={submitting} className="btn btn--primary">
            {submitting ? (
            <Spinner className="icon--sm" />
          ) : (
            <IconBriefcase className="icon--sm" />
          )}
            {submitting ? t('auth.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
