import Employee from '../../modules/employees/models/Employee.js';

/**
 * Fixed two-tier role helpers (Admin vs SalesPerson).
 *
 * There is no granular permission system: `role === 'admin'` gets full access;
 * every other authenticated role is a SalesPerson whose data access is scoped
 * to records they are personally responsible for. Unknown/legacy roles are
 * treated as salesperson (fail-closed).
 */

/** True when the request carries full admin access. */
export function isAdminRole(req) {
  return req?.auth?.role === 'admin';
}

/**
 * Resolves the signed-in user's own Employee document. Login accounts live in
 * the `employees` collection, so the account id IS the employee id — this is a
 * direct `_id` lookup, not a `userId` link. Returns the lean employee document
 * or null when the account has none (a superadmin or a deleted record).
 */
export async function employeeForAuthUser(userId) {
  if (!userId) return null;
  return Employee.findById(userId).lean();
}

/**
 * Resolves the requesting user's ownership context: `{ isAdmin, employeeId,
 * employee, companyId }`. The employee id is the request's own account id
 * (employee and account are the same document).
 *
 * `companyId` is the tenant scope injected by requireAuth (from the session
 * JWT + fresh DB lookup) — every company-scoped query must filter on it.
 */
export async function ownershipContext(req) {
  const isAdmin = isAdminRole(req);
  const employee = await employeeForAuthUser(req?.auth?.uid);
  return {
    isAdmin,
    employee,
    employeeId: employee ? String(employee._id) : null,
    companyId: req?.auth?.companyId || null,
  };
}