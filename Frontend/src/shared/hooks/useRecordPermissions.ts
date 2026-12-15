import { useMemo } from 'react';
import { useAppSelector } from '@/shared/store/hooks';
import { canModifyRecord, isAdmin } from '@/shared/utils/auth/permissions';

/**
 * Resolves the signed-in user's own Employee id. Since the backend merged the
 * login accounts into the employees collection, the auth `uid` (JWT `sub`) IS
 * the Employee._id — no directory lookup is needed. Returns null for
 * superadmin/platform accounts that have no tenant employee row.
 */
export function useMyEmployeeId(): string | null {
  const user = useAppSelector((s) => s.auth.user);
  return useMemo(() => {
    if (!user) return null;
    if (user.role === 'superadmin') return null;
    return user.uid;
  }, [user]);
}

/**
 * Record-ownership helpers for list/detail UIs: hide or disable edit/delete
 * affordances on records the signed-in user may not modify. UX nicety only —
 * the backend independently enforces the same rule with 403 responses.
 */
export function useRecordPermissions() {
  const user = useAppSelector((s) => s.auth.user);
  const myEmployeeId = useMyEmployeeId();
  return {
    user,
    /** True only for the fixed admin role. */
    admin: isAdmin(user),
    myEmployeeId,
    /** Whether this user may edit/delete a record with the given owner id. */
    canModify: (ownerEmployeeId: string | null | undefined) =>
      canModifyRecord(user, myEmployeeId, ownerEmployeeId),
  };
}
