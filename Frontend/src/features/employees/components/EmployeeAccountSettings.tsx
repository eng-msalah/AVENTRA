import { useEffect, useState } from 'react';
import type { Employee } from '@/shared/types';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { authedFetch } from '@/shared/api/client';
import { agencyEmailDomain } from '@/shared/utils/messaging/agencyEmail';
import { useBranding } from '@/shared/hooks/useBranding';
import { EmailDomainField, IconAlert, IconCheck, SelectField, Spinner, TextField } from '@/shared/components/ui';
import './employeeAuth.css';

/**
 * Account-settings card for ONE employee (rendered on the employee profile
 * page for admins). Edits the login-account fields the backend allows:
 * name / email (forced to the constant agency domain) / role / active status,
 * plus a password reset. The All-accounts table on the staff directory still
 * lists every account; this is the per-person settings view.
 */
export default function EmployeeAccountSettings({
  employee,
  onSaved,
}: {
  employee: Employee;
  /** Called after a successful save so the parent can propagate the updated role/position into Redux + UI. */
  onSaved?: (updated: Employee) => void;
}) {
  const { t } = useI18n();
  const agency = useAppSelector((s) => s.settings.agency);
  const brand = useBranding();

  const [fullName, setFullName] = useState(employee.fullName || '');
  const [emailLocal, setEmailLocal] = useState(
    (employee.email || '').includes('@') ? (employee.email || '').split('@')[0] : employee.email || '',
  );
  const [role, setRole] = useState(employee.role || 'staff');
  const [active, setActive] = useState(employee.active !== false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const domain = agencyEmailDomain(agency?.name || 'agency');
  const email = emailLocal.trim() ? `${emailLocal.trim()}@${domain}` : '';

  useEffect(() => {
    setFullName(employee.fullName || '');
    const e = employee.email || '';
    setEmailLocal(e.includes('@') ? e.split('@')[0] : e);
    setRole(employee.role || 'staff');
    setActive(employee.active !== false);
    setError(null);
    setSuccess(null);
  }, [employee]);

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    setSuccess(null);
    if (!email) {
      setError(t('validation.required'));
      return;
    }
    setSaving(true);
    try {
      const res = await authedFetch('PUT', `/auth/users/${employee._id}`, {
        name: fullName.trim(),
        email,
        role,
        active,
      });
      if (!res.ok) {
        setError(
          res.code === 'CONFLICT_ERROR' || res.code === 'DUPLICATE_KEY'
            ? t('employeeAuth.errors.emailExists')
            : t('auth.genericError'),
        );
        return;
      }
      if (onSaved) {
        const u = res.user as { fullName?: string; email?: string; position?: string; role?: string; active?: boolean } | undefined;
        onSaved({
          ...employee,
          fullName: u?.fullName || fullName.trim(),
          email: u?.email ?? email,
          position: u?.position ?? employee.position,
          role: u?.role ?? role,
          active: u?.active ?? active,
        });
      }
      setSuccess(t('employeeAuth.accounts.updated'));
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    const newPassword = window.prompt(t('employeeAuth.accounts.resetPasswordPrompt'));
    if (!newPassword) return;
    if (newPassword.length < 8) {
      setError(t('employeeAuth.errors.passwordTooShort'));
      return;
    }
    setError(null);
    setSuccess(null);
    setResetting(true);
    try {
      const res = await authedFetch('POST', `/auth/users/${employee._id}/password`, { newPassword });
      if (!res.ok) {
        setError(t('auth.genericError'));
        return;
      }
      setSuccess(t('employeeAuth.accounts.passwordReset'));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="emp-card emp-settings">
      <div className="emp-card__head">
        {brand.logoUrl ? (
          <img src={brand.logoUrl} alt={brand.name} width={42} height={42} decoding="async" className="emp-settings__logo" />
        ) : (
          <span className="emp-settings__logo emp-settings__logo--text">{brand.logoText}</span>
        )}
        <div>
          <h2 className="emp-card__title">{t('employeeAuth.accounts.settingsTitle')}</h2>
          <p className="emp-settings__brand-name">{brand.name}</p>
        </div>
      </div>

      {error && (
        <p className="emp-alert emp-alert--error">
          <IconAlert className="icon--sm" />
          {error}
        </p>
      )}
      {success && (
        <p className="emp-alert emp-alert--success">
          <IconCheck className="icon--sm" />
          {success}
        </p>
      )}

      <div className="emp-form-row">
        <TextField
          label={t('employeeAuth.fields.name')}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <SelectField
          label={t('employeeAuth.fields.role')}
          className="input"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="admin">{t('employeeAuth.role.admin')}</option>
          <option value="staff">{t('employeeAuth.role.staff')}</option>
        </SelectField>
      </div>

      <div className="emp-form-row">
        <EmailDomainField
          label={t('employeeAuth.fields.email')}
          domain={`@${domain}`}
          value={emailLocal}
          onChange={setEmailLocal}
        />
        <label className="field">
          <span className="field-label">{t('employeeAuth.fields.status')}</span>
          <div className="seg-pill emp-settings__status">
            <button
              type="button"
              className={`seg-pill__btn ${active ? 'seg-pill__btn--active' : ''}`}
              onClick={() => setActive(true)}
            >
              {t('employeeAuth.status.active')}
            </button>
            <button
              type="button"
              className={`seg-pill__btn ${!active ? 'seg-pill__btn--active' : ''}`}
              onClick={() => setActive(false)}
            >
              {t('employeeAuth.status.inactive')}
            </button>
          </div>
        </label>
      </div>

      <div className="emp-form-actions">
        <button
          type="button"
          className="emp-btn"
          onClick={handleResetPassword}
          disabled={resetting}
        >
          {resetting ? (
            <>
              <Spinner className="icon--sm" />
              {t('auth.saving')}
            </>
          ) : (
            t('employeeAuth.accounts.resetPassword')
          )}
        </button>
        <button type="button" className="emp-btn emp-btn--primary" onClick={handleSave} disabled={saving}>
          {saving ? (
          <>
            <Spinner className="icon--sm" />
            {t('auth.saving')}
          </>
        ) : (
          t('common.save')
        )}
        </button>
      </div>
    </div>
  );
}