import type { AuthUser } from '@/shared/types';

/**
 * Fixed two-tier permission gates (Admin vs SalesPerson).
 *
 * The backend is the source of truth — it filters list results and rejects
 * forbidden writes with 403. These helpers only drive UI affordances (hiding
 * dead-end buttons, gating admin-only pages) and must stay consistent with
 * the server rules:
 *
 *   admin  — full access to everything;
 *   staff  — SalesPerson: may modify only records they are personally
 *            responsible for (bookedById / createdById = own Employee id);
 *            reference data is read-only for them.
 */

/** True for the fixed admin role; any other/legacy role is a salesperson. */
export function isAdmin(user: AuthUser | null | undefined): boolean {
  return user?.role === 'admin';
}

/** True when the signed-in user is a restricted salesperson account. */
export function isSalesperson(user: AuthUser | null | undefined): boolean {
  return !!user && !isAdmin(user);
}

/**
 * Coarse page/action gate kept for existing call sites: admins pass every
 * permission; salespersons pass user-scoped ones (anything not prefixed
 * with `admin:`). `admin:*` permissions cover admin-only management screens.
 */
export function hasPermission(
  user: AuthUser | null | undefined,
  permission: string,
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return !permission.startsWith('admin:');
}

/**
 * Whether the signed-in user may edit/delete a record owned by
 * `ownerEmployeeId` (a bookedById / createdById value). Admins always can;
 * salespersons only when it matches their own linked Employee id.
 */
export function canModifyRecord(
  user: AuthUser | null | undefined,
  myEmployeeId: string | null | undefined,
  ownerEmployeeId: string | null | undefined,
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return !!myEmployeeId && !!ownerEmployeeId && ownerEmployeeId === myEmployeeId;
}
