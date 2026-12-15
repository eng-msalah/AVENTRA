/**
 * Employee email policy (mirrors server/services/email/employeeEmail.js).
 *
 * Employee login emails follow a constant pattern per company:
 * `<local>@<agencySlug>.com`, where `<agencySlug>` derives from the agency
 * name (e.g. "Silver Tours" → `silvertours.com`). These helpers auto-fill the
 * form's preview; the server is the authority and forces the domain on save.
 */

/** Slug used for the domain label: lowercase, alphanumeric only ("Silver Tours" → "silvertours"). */
export function agencyDomainSlug(name: string): string {
  const base =
    (name || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '') || 'agency';
  return /^\d/.test(base) ? `a${base}` : base;
}

/** Local part built from an employee name ("Ahmed Ali" → "ahmed.ali"). */
export function employeeEmailLocal(fullName: string): string {
  return (fullName || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.]+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

/** Auto-generated preview: <name>@<agencyslug>.com ('' when no name yet). */
export function employeeEmailSuggestion(fullName: string, agencyName: string): string {
  const local = employeeEmailLocal(fullName);
  if (!local) return '';
  return `${local}@${agencyDomainSlug(agencyName)}.com`;
}

/** The bare constant domain, e.g. "silvertours.com". */
export function agencyEmailDomain(agencyName: string): string {
  return `${agencyDomainSlug(agencyName)}.com`;
}

/** The constant domain for display, e.g. "@silvertours.com". */
export function agencyEmailDomainPreview(agencyName: string): string {
  return `@${agencyEmailDomain(agencyName)}`;
}