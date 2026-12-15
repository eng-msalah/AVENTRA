/**
 * Login accounts, tenant (company) context and the signed-in user.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/**
 * Role of a login account. Fixed two-tier model:
 *   admin — full access to everything;
 *   staff — SalesPerson: only sees/edits/deletes records they are personally
 *           responsible for (bookedById / createdById = own Employee id).
 * The backend treats any unknown/legacy role as `staff` (fail-closed).
 */
export type UserRole = 'admin' | 'staff' | 'superadmin';

/**
 * The company (tenant) a session belongs to, as returned by
 * `POST /api/auth/login`. Branding on the authenticated shell comes from here
 * and from the per-company settings singleton.
 */
export interface AuthCompany {
  id: string;
  name: string;
  logoText?: string;
  logoUrl?: string;
}

/**
 * The signed-in user, as returned by `POST /api/auth/login` and
 * `GET /api/auth/me` on the MongoDB backend. All login accounts live in the
 * `users` collection; admins create salesperson accounts from the
 * Employee accounts page. Platform superadmins carry `companyId: null`.
 */
export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified?: boolean;
  role: UserRole;
  /** Tenant this account belongs to (null for platform superadmins). */
  companyId: string | null;
  /** Company summary captured at login time. */
  company: AuthCompany | null;
}
