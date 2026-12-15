import { useEffect, useRef, useState } from 'react';
import type { Employee, AgencyInfo } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { setAgencyInfo } from '@/features/settings/settingsSlice';
import { fetchNotifications } from '@/features/notifications/notificationsSlice';
import { authUpdateCompanyLogo } from '@/features/auth/authSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { authedFetch, type ServerUser } from '@/shared/api/client';
import { agencyEmailDomain } from '@/shared/utils/messaging/agencyEmail';
import { uploadCompanyLogo, removeCompanyLogo } from '@/shared/utils/media/companyLogo';
import { resolveUploadUrl } from '@/shared/config';
import {
  Modal,
  TextField,
  PhoneCountryFields,
  EmailDomainField,
  IconAlert,
  IconBriefcase,
  IconBuilding,
  IconImage,
  IconTrash,
  Spinner,
} from '@/shared/components/ui';
import { PositionRoleField } from './PositionRoleField';
import './agencyProfile.css';
import '@/features/airlines/components/airlines.css';
import '@/features/employees/components/employeeAuth.css';

interface EmployeeEditProfileProps {
  open: boolean;
  employee: Employee;
  /** Editing your own profile (uses /auth/profile) vs an admin editing anyone. */
  isMe: boolean;
  /** Include the agency information editor (logo + branding) in the same modal. */
  includeAgency?: boolean;
  onClose: () => void;
  onSaved: (updated: Employee) => void;
}

/**
 * Edit-profile modal. Self-service ("Edit my profile") uses the own-profile
 * endpoint; admins editing a colleague use the scoped admin account route.
 * Email stays on the constant agency domain; the server forces it on save.
 * When `includeAgency` is set (the admin's own profile) the agency branding
 * and contact fields are merged into the same editor.
 */
export function EmployeeEditProfile({
  open,
  employee,
  isMe,
  includeAgency = false,
  onClose,
  onSaved,
}: EmployeeEditProfileProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const agency = useAppSelector((s) => s.settings.agency);
  const user = useAppSelector((s) => s.auth.user);

  const [fullName, setFullName] = useState(employee.fullName || '');
  const [email, setEmail] = useState(employee.email || '');
  const [position, setPosition] = useState(employee.position || '');
  const [defaultCountryCode, setDefaultCountryCode] = useState(
    employee.defaultCountryCode || '',
  );
  const [phone, setPhone] = useState(employee.phone || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [agencyDraft, setAgencyDraft] = useState<AgencyInfo>(agency);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoRemoving, setLogoRemoving] = useState(false);
  const [logoError, setLogoError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  /** Once the user edits the email manually, stop auto-filling from the name. */
  const emailTouchedRef = useRef(false);

  useEffect(() => {
    if (open) {
      setFullName(employee.fullName || '');
      setEmail(employee.email || '');
      setPosition(employee.position || '');
      setDefaultCountryCode(employee.defaultCountryCode || '');
      setPhone(employee.phone || '');
      setAgencyDraft(agency);
      setLogoError('');
      setError(null);
      emailTouchedRef.current = false;
    }
  }, [open, employee]);

  const domain = agencyEmailDomain(agency?.name || 'agency');
  const logoUrl = resolveUploadUrl(
    agency.logoUrl?.trim() || user?.company?.logoUrl?.trim() || '',
  );

  const setAgencyField = (key: keyof AgencyInfo, value: string) => {
    setAgencyDraft((d) => ({ ...d, [key]: value }));
  };

  const handleLogoPick = async (file: File) => {
    setLogoUploading(true);
    setLogoError('');
    const result = await uploadCompanyLogo(file);
    if (result.ok && result.logoUrl) {
      dispatch(setAgencyInfo({ logoUrl: result.logoUrl }));
      dispatch(authUpdateCompanyLogo(result.logoUrl));
      setAgencyDraft((d) => ({ ...d, logoUrl: result.logoUrl }));
    } else {
      setLogoError(result.error || 'Upload failed');
    }
    setLogoUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleLogoRemove = async () => {
    setLogoRemoving(true);
    setLogoError('');
    const result = await removeCompanyLogo();
    if (result.ok) {
      dispatch(setAgencyInfo({ logoUrl: '' }));
      dispatch(authUpdateCompanyLogo(''));
      setAgencyDraft((d) => ({ ...d, logoUrl: '' }));
    } else {
      setLogoError(result.error || 'Remove failed');
    }
    setLogoRemoving(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    if (!fullName.trim() || !email.trim()) {
      setError(t('validation.required'));
      return;
    }

    setSaving(true);
    try {
      const body = {
        name: fullName.trim(),
        email: email.trim(),
        position: position.trim() || undefined,
        phone: phone.trim() || undefined,
        defaultCountryCode: defaultCountryCode || undefined,
      };
      const res = isMe
        ? await authedFetch('PUT', '/auth/profile', body)
        : await authedFetch('PUT', `/auth/users/${employee._id}`, body);
      if (!res.ok) {
        setError(
          res.code === 'CONFLICT_ERROR' || res.code === 'DUPLICATE_KEY'
            ? t('employeeAuth.errors.emailExists')
            : t('auth.genericError'),
        );
        return;
      }
      const u = res.user as ServerUser | undefined;
      onSaved({
        ...employee,
        fullName: u?.fullName || fullName.trim(),
        email: u?.email || email,
        position: u?.position ?? position,
        phone: u?.phone ?? phone,
        defaultCountryCode,
      });
      if (includeAgency) {
        // Single-phone rule: the agency's WhatsApp number IS the profile phone.
        // Keep phone + whatsapp + country code in sync so notification contact
        // resolution (`whatsapp || phone`) always yields the current number.
        dispatch(
          setAgencyInfo({
            ...agencyDraft,
            defaultCountryCode,
            phone,
            whatsapp: phone,
          }),
        );
      }
      // The bell is only populated on login/WS init — refetch so the WhatsApp
      // contact buttons reflect the phone that was just saved.
      dispatch(fetchNotifications());
      onClose();
    } catch {
      setError(t('auth.genericError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size={includeAgency ? 'lg' : 'md'}
      title={t(isMe ? 'employeeProfile.editMyProfile' : 'employeeProfile.editProfile')}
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
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('employee.fullNamePlaceholder')}
              />
            </div>
            <PositionRoleField
              label={t('employee.position')}
              value={position}
              onChange={setPosition}
              hint={t('common.optional')}
            />
            <PhoneCountryFields
              countryValue={defaultCountryCode}
              onCountryChange={setDefaultCountryCode}
              phoneValue={phone}
              onPhoneChange={setPhone}
              countryLabel={t('employee.defaultCountryCode')}
              noneOptionLabel={t('employee.defaultCountryCodeNone')}
              phoneLabel={t('employee.phone')}
              phonePlaceholder={t('form.clientPhonePlaceholder')}
              countryHint={t('common.optional')}
              phoneHint={t('common.optional')}
            />
            <div className="al-form__full">
              <EmailDomainField
                label={t('employee.email')}
                domain={`@${domain}`}
                value={email.includes('@') ? email.split('@')[0] : email}
                onChange={(local) => {
                  emailTouchedRef.current = true;
                  setEmail(local.trim() ? `${local}@${domain}` : '');
                }}
                placeholder={t('employee.emailPlaceholder')}
                required
              />
            </div>
          </div>
        </section>

        {includeAgency && (
          <section className="al-form__section">
            <h4 className="al-form__section-title">
              <IconBuilding className="icon--sm" />
              {t('settings.agencySection')}
            </h4>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleLogoPick(file);
              }}
            />
            <div className="ap-logo-card">
              <div className="ap-logo">
                {logoUrl ? (
                  <img src={logoUrl} alt={agencyDraft.name} width={64} height={64} decoding="async" />
                ) : (
                  <span className="ap-logo__placeholder">
                    {(agencyDraft.logoText || agencyDraft.name || '??').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="ap-logo__meta">
                <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={logoUploading}
                    onClick={() => fileRef.current?.click()}
                  >
                    {logoUploading ? (
                      <Spinner className="icon--sm" />
                    ) : (
                      <IconImage className="icon--sm" />
                    )}
                    {logoUploading
                      ? t('common.loading')
                      : logoUrl
                        ? t('settings.changeLogo')
                        : t('settings.uploadLogo')}
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      disabled={logoRemoving}
                      onClick={() => void handleLogoRemove()}
                    >
                      {logoRemoving ? (
                        <Spinner className="icon--sm" />
                      ) : (
                        <IconTrash className="icon--sm" />
                      )}
                      {logoRemoving ? t('common.loading') : t('settings.removeLogo')}
                    </button>
                  )}
                </div>
                {logoError && (
                  <p style={{ color: 'var(--color-danger)', fontSize: 'var(--text-xs)', marginTop: 'var(--space-1)' }}>
                    {logoError}
                  </p>
                )}
              </div>
            </div>

            <div className="ap-form-grid">
              <TextField
                label={t('agencyProfile.name')}
                required
                value={agencyDraft.name}
                onChange={(e) => setAgencyField('name', e.target.value)}
              />
              <TextField
                label={t('agencyProfile.logoText')}
                value={agencyDraft.logoText ?? ''}
                onChange={(e) => setAgencyField('logoText', e.target.value)}
                maxLength={4}
              />
              <TextField
                label={t('agencyProfile.subtitle')}
                value={agencyDraft.subtitle ?? ''}
                onChange={(e) => setAgencyField('subtitle', e.target.value)}
                maxLength={120}
              />
              <div className="ap-form-grid__full">
                <TextField
                  label={t('agencyProfile.address')}
                  value={agencyDraft.address ?? ''}
                  onChange={(e) => setAgencyField('address', e.target.value)}
                />
              </div>
              <TextField
                label={t('agencyProfile.email')}
                type="email"
                value={agencyDraft.email ?? ''}
                onChange={(e) => setAgencyField('email', e.target.value)}
                dir="ltr"
              />
              <div className="ap-form-grid__full">
                <TextField
                  label={t('agencyProfile.website')}
                  value={agencyDraft.website ?? ''}
                  onChange={(e) => setAgencyField('website', e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>
          </section>
        )}

        {error && (
          <p className="emp-alert emp-alert--error">
            <IconAlert className="icon--sm" />
            {error}
          </p>
        )}

        <div className="al-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={saving} className="btn btn--primary">
            <IconBriefcase className="icon--sm" />
            {saving ? t('auth.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}