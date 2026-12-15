import jwt from 'jsonwebtoken';
import { logger } from '../../../utils/logger.js';
import { env } from '../../../config/env.js';

/**
 * JWT helpers for the MongoDB-backed session (see modules/auth/routes/authRoutes.js).
 *
 * Tokens are signed with JWT_SECRET. The secret must be set for anything other
 * than the AUTH_DISABLED dev/test hook to work.
 *
 * Multi-tenant payloads carry `companyId` (the tenant every request will be
 * scoped to). Superadmin accounts belong to no company: their companyId is
 * null and they may only use the platform-level /api/superadmin surface.
 *
 * Login accounts live in the `employees` collection (one employee = one
 * account); the JWT `sub` is the Employee document id, so every employee id
 * doubles as both the account id and the ownership key on bookings/services.
 */

export function getJwtSecret() {
  return env.auth.jwtSecret();
}

export function isJwtConfigured() {
  return getJwtSecret().length > 0;
}

/**
 * Fail-closed account role normalization. Only the explicit `admin` and
 * `superadmin` roles are honored; a missing/unknown/legacy role (`agency`,
 * `delivery`, blank, …) resolves to `staff` so restricted surfaces (e.g. the
 * Admin Dashboard, admin-only routes) never open up by accident.
 */
export function normalizeAccountRole(role) {
  return role === 'admin' || role === 'superadmin' ? role : 'staff';
}

/** Signs an independently revocable session token for an employee account. */
export function signSessionToken(user, { sessionId, sessionVersion } = {}) {
  const secret = getJwtSecret();
  const expiresIn = env.auth.jwtExpiresIn();
  if (!sessionId || !Number.isSafeInteger(sessionVersion) || sessionVersion < 0) {
    throw new TypeError('A session id and valid session version are required');
  }
  return jwt.sign(
    {
      sub: String(user._id),
      sid: sessionId,
      principalType: 'employee',
      sessionVersion,
      email: user.email,
      name: user.fullName || user.name || '',
      role: normalizeAccountRole(user.role),
      companyId: user.companyId ? String(user.companyId) : null,
    },
    secret,
    { expiresIn },
  );
}

/**
 * Verifies a Bearer JWT. Returns the decoded payload or null when missing,
 * malformed, expired or when no JWT_SECRET is configured.
 */
export function verifySessionToken(token) {
  const secret = getJwtSecret();
  if (!token || !secret) return null;
  try {
    return jwt.verify(token, secret);
  } catch (err) {
    logger.warn({ err }, 'JWT verification failed');
    return null;
  }
}

/** True when the payload belongs to the platform-level superadmin role. */
export function isSuperadminPayload(decoded) {
  return decoded?.role === 'superadmin';
}

/** User shape returned to the frontend (never includes the password hash). */
export function toUserJson(user) {
  if (!user) return null;
  return {
    _id: String(user._id),
    email: user.email,
    name: user.fullName || user.name || '',
    fullName: user.fullName || user.name || '',
    position: user.position || undefined,
    phone: user.phone || undefined,
    role: normalizeAccountRole(user.role),
    active: user.active !== false,
    companyId: user.companyId ? String(user.companyId) : null,
  };
}
