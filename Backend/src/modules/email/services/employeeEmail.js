import Settings from '../../settings/models/Settings.js';
import Company from '../../companies/models/Company.js';
import Employee from '../../employees/models/Employee.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';

/**
 * Employee email policy.
 *
 * Employee login emails are globally unique (DB unique index on
 * `employees.email`) AND follow a constant pattern per company:
 * `<local>@<agencySlug>.com`, where `<agencySlug>` derives from the
 * company's `settings.agency.name` (e.g. "Silver Tours" → `silvertours.com`).
 *
 * The server is the authority: every create/update through the auth routes
 * rebuilds the address onto the company's domain, and creates auto-suffix the
 * local part (ahmed@, ahmed2@, ...) so they never collide. Profiles can still
 * edit the local part; the domain part is always forced.
 */

/** Slug used for the domain label: lowercase, alphanumeric only ("Silver Tours" → "silvertours"). */
export function slugifyDomain(name) {
  if (!name) return '';
  return String(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

/** Local part from a name: lowercase, dots for gaps ("Ahmed Ali" → "ahmed.ali"). */
export function slugifyLocal(name) {
  if (!name) return '';
  return String(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.]+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

/**
 * The constant email domain for a company, e.g. `silvertours.com`.
 * Falls back from `settings.agency.name` to `company.name` to `agency`.
 */
export async function agencyEmailDomain(companyId) {
  let slug = '';
  // companyId arrives as a hex string from routes but as an ObjectId instance
  // when read off a document (e.g. updateUserProfile reads the user's own
  // companyId). Normalize both to the 24-char hex string before resolving.
  const cidStr = companyId != null ? String(companyId) : '';
  if (isObjectIdHex(cidStr)) {
    const cid = toObjectId(cidStr);
    const settings = await Settings.findOne({ companyId: cid }).lean().catch(() => null);
    slug = slugifyDomain(settings?.agency?.name);
    if (!slug) {
      const company = await Company.findById(cid).select('name').lean().catch(() => null);
      slug = slugifyDomain(company?.name);
    }
  }
  if (!slug) slug = 'agency';
  if (/^\d/.test(slug)) slug = `a${slug}`;
  return `${slug}.com`;
}

/**
 * Resolves the local part for an employee email: takes the submitted email's
 * local part when present, otherwise builds one from the full name.
 */
export function emailLocalPart(email, fullName = '') {
  if (email) {
    const at = String(email).indexOf('@');
    const local = at > 0 ? String(email).slice(0, at) : String(email);
    const clean = slugifyLocal(local);
    if (clean) return clean;
  }
  return slugifyLocal(fullName) || 'user';
}

/**
 * Builds a unique employee email on the company's constant domain.
 *
 *   base    = <local>@<agencySlug>.com
 *   taken   → <local>2@, <local>3@, ... (up to a guard cap)
 *
 * Returns the final address. Multiple companies with the same agency name can
 * still race; the DB unique index backstops that with a 409.
 */
export async function resolveAgencyEmail({ companyId, fullName = '', email, excludeId }) {
  const local = emailLocalPart(email, fullName);
  const domain = await agencyEmailDomain(companyId);
  const base = `${local}@${domain}`.toLowerCase();
  let candidate = base;
  let suffix = 2;
  for (let guard = 0; guard < 200; guard++) {
    const filter = { email: candidate };
    if (excludeId) filter._id = { $ne: excludeId };
    const exists = await Employee.exists(filter);
    if (!exists) return candidate;
    candidate = `${local}${suffix}@${domain}`.toLowerCase();
    suffix++;
  }
  return base;
}