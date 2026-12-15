import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { resolveUploadUrl } from '@/shared/config';

export interface Branding {
  /** Display name shown in the shell chrome (sidebar, home header, title). */
  name: string;
  /** Short monogram fallback when no logo image exists. */
  logoText: string;
  /** Company logo image URL when the tenant uploaded one. */
  logoUrl?: string;
}

/**
 * Resolves the visible brand for the current session: per-company settings
 * (agency singleton) win, then the company summary captured at login, then
 * the platform default (`app.name`).
 */
export function useBranding(): Branding {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const agency = useAppSelector((s) => s.settings.agency);

  const name =
    agency.name?.trim() || user?.company?.name?.trim() || t('app.name');
  const logoText = (
    agency.logoText?.trim() ||
    user?.company?.logoText?.trim() ||
    'ST'
  ).toUpperCase();
  const logoUrl =
    resolveUploadUrl(agency.logoUrl?.trim() || user?.company?.logoUrl?.trim()) || undefined;

  return { name, logoText, logoUrl };
}
