import { verifySessionToken, isJwtConfigured, normalizeAccountRole } from '../../modules/auth/services/jwt.js';
import { readSessionCookie } from '../../utils/sessionCookie.js';
import { validateCookieCsrf } from '../../utils/csrf.js';
import Employee from '../../modules/employees/models/Employee.js';
import Company, { DEFAULT_COMPANY_ID } from '../../modules/companies/models/Company.js';
import { hasActiveSubscription } from '../../modules/platform/services/subscriptionAccess.js';
import { env } from '../../config/env.js';
import { sendError } from '../responses.js';
import { hasActiveSession } from '../../modules/auth/services/sessionService.js';

/**
 * Authentication middleware (MongoDB-backed sessions).
 *
 * Reads either an explicit non-browser Bearer credential or the browser's
 * HttpOnly session cookie, then verifies it with JWT_SECRET. Both transports
 * use the same persisted session and revocation checks; no User-Agent sniffing
 * or token promotion is used.
 *
 * Multi-tenancy: after verifying the token, the middleware re-loads the
 * account (an Employee doc — accounts live in the `employees` collection)
 * AND their company from the database on every request. This guarantees that
 *   - deactivated accounts are cut off immediately (not at token expiry),
 *   - deactivated companies are cut off immediately,
 *   - role changes apply to live sessions,
 * and it injects `req.auth.companyId`, which every data route MUST use to
 * scope its queries. Superadmin accounts have companyId === null and only
 * get access to platform-level routes (see requireSuperadmin).
 *
 * `legacy` mode mirrors the old Apps Script contract: auth failures return
 * HTTP 200 with `{ ok: false, authRequired: true }` so the existing frontend
 * transport (cloudSync / hotelPhotos) keeps working unchanged.
 * Non-legacy mode returns a proper 401.
 */
export function requireAuth({ legacy = false } = {}) {
  return async function authMiddleware(req, res, next) {
    // Automated-tests-only escape hatch (NODE_ENV=test); forbidden everywhere
    // else. Enforced by the fail-closed boot guard (config/guards/authGuard.js).
    // Scoped to the default SilverTours tenant so test flows keep working.
    if (env.auth.authDisabled()) {
      req.auth = {
        uid: 'test-user',
        email: 'test@example.com',
        name: 'Test User',
        role: 'admin',
        companyId: DEFAULT_COMPANY_ID,
      };
      return next();
    }

    if (!isJwtConfigured()) {
      return respondAuthFailure(res, legacy);
    }

    const header = req.headers.authorization || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const cookie = bearer ? '' : readSessionCookie(req);
    const token = bearer || cookie;

    const decoded = verifySessionToken(token);
    if (
      !decoded || typeof decoded.sub !== 'string' || !decoded.sub ||
      typeof decoded.sid !== 'string' || !decoded.sid ||
      decoded.principalType !== 'employee' ||
      !Number.isSafeInteger(decoded.sessionVersion) || decoded.sessionVersion < 0
    ) {
      return respondAuthFailure(res, legacy);
    }

    if (cookie && !validateCookieCsrf(req, decoded.sid)) {
      return sendError(res, 403, 'CSRF validation failed', { code: 'CSRF_INVALID' });
    }

    // Fresh account + tenant lookup (DB is the source of truth, not the token).
    // Accounts live in the `employees` collection — one record per person.
    const user = await Employee.findById(decoded.sub)
      .select('role active companyId sessionVersion')
      .lean()
      .catch(() => null);
    if (!user || user.active === false) {
      return respondAuthFailure(res, legacy);
    }

    const currentCompanyId = user.companyId ? String(user.companyId) : null;
    if ((decoded.companyId || null) !== currentCompanyId) {
      return respondAuthFailure(res, legacy);
    }

    const currentSessionVersion = Number.isSafeInteger(user.sessionVersion) && user.sessionVersion >= 0
      ? user.sessionVersion
      : 0;
    if (decoded.sessionVersion !== currentSessionVersion) {
      return respondAuthFailure(res, legacy);
    }

    // The indexed session lookup is necessary for single-device logout. Missing
    // records (including pre-rollout JWTs) and revoked/expired sessions fail closed.
    const sessionActive = await hasActiveSession({
      sessionId: decoded.sid,
      employeeId: decoded.sub,
      principalType: decoded.principalType,
      sessionVersion: decoded.sessionVersion,
      companyId: currentCompanyId,
    });
    if (!sessionActive) return respondAuthFailure(res, legacy);

    let companyId = null;
    if (user.companyId) {
      const company = await Company.findById(user.companyId)
        .select('active')
        .lean()
        .catch(() => null);
      if (!company || company.active === false) {
        // Deactivated tenant: same wire shape as an auth failure so clients
        // sign out cleanly.
        return respondAuthFailure(res, legacy, 'COMPANY_DEACTIVATED', 'This company account has been deactivated');
      }
      if (!(await hasActiveSubscription(String(user.companyId)))) {
        return respondAuthFailure(res, legacy, 'NO_ACTIVE_SUBSCRIPTION', 'This agency has no active subscription');
      }
      companyId = String(user.companyId);
    }

    req.auth = {
      uid: decoded.sub,
      sessionId: decoded.sid,
      principalType: decoded.principalType,
      sessionVersion: decoded.sessionVersion,
      authMethod: cookie ? 'cookie' : 'bearer',
      email: decoded.email || null,
      name: decoded.name || '',
      role: normalizeAccountRole(user.role),
      /** Tenant scope for every query; null only for superadmins. */
      companyId,
    };
    return next();
  };
}

/**
 * Role-based access control. Guards a route so only authenticated users whose
 * resolved role is one of the allowed roles may continue. Returns 403 FORBIDDEN
 * otherwise.
 */
export function requireRole(...allowedRoles) {
  return function roleMiddleware(req, res, next) {
    const role = req.auth?.role;
    if (allowedRoles.includes(role)) return next();
    return sendError(res, 403, 'Insufficient role permissions', { code: 'FORBIDDEN' });
  };
}

/**
 * Platform-level guard for the Super Admin surface (/api/superadmin/*).
 * Only the superadmin role passes; company admins/staff get 404-style 403.
 */
export function requireSuperadmin() {
  return function superadminMiddleware(req, res, next) {
    if (req.auth?.role === 'superadmin' && !req.auth?.companyId) return next();
    return sendError(res, 403, 'Superadmin access required', { code: 'FORBIDDEN' });
  };
}

function respondAuthFailure(res, legacy, code = 'LOGIN_REQUIRED', error = 'Login required') {
  return sendError(res, legacy ? 200 : 401, error, {
    code,
    authRequired: true,
  });
}
