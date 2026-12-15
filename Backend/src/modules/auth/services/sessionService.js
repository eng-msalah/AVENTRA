import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import AuthSession from '../models/AuthSession.js';
import { signSessionToken } from './jwt.js';
import { isObjectIdHex } from '../../../database/helpers.js';

export const EMPLOYEE_PRINCIPAL_TYPE = 'employee';

function normalizedSessionVersion(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

/** Creates a persistent, independently revocable session before returning its JWT. */
export async function createLoginSession(user) {
  const sessionId = randomUUID();
  const sessionVersion = normalizedSessionVersion(user.sessionVersion);
  const token = signSessionToken(user, { sessionId, sessionVersion });
  const decoded = jwt.decode(token);
  if (!decoded || !Number.isFinite(decoded.exp)) {
    throw new Error('Could not determine session token expiry');
  }

  const issuedAt = new Date((decoded.iat || Math.floor(Date.now() / 1000)) * 1000);
  await AuthSession.create({
    sessionId,
    employeeId: user._id,
    principalType: EMPLOYEE_PRINCIPAL_TYPE,
    companyId: user.companyId || null,
    sessionVersion,
    issuedAt,
    expiresAt: new Date(decoded.exp * 1000),
  });

  return token;
}

/** An indexed, fail-closed lookup; missing/legacy sessions never authenticate. */
export async function hasActiveSession({ sessionId, employeeId, principalType, sessionVersion, companyId }) {
  if (
    typeof sessionId !== 'string' || !sessionId ||
    !isObjectIdHex(employeeId) ||
    principalType !== EMPLOYEE_PRINCIPAL_TYPE ||
    !Number.isSafeInteger(sessionVersion) || sessionVersion < 0
  ) return false;

  const filter = {
    sessionId,
    employeeId,
    principalType,
    sessionVersion,
    companyId: companyId || null,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  };
  return Boolean(await AuthSession.exists(filter));
}

/** Revokes only the session represented by the already signature-verified token. */
export async function revokeLoginSession({ sessionId, employeeId, principalType }) {
  if (!sessionId || !isObjectIdHex(employeeId) || principalType !== EMPLOYEE_PRINCIPAL_TYPE) return false;
  const result = await AuthSession.updateOne(
    { sessionId, employeeId, principalType, revokedAt: null },
    { $set: { revokedAt: new Date(), revocationReason: 'logout' } },
  );
  return result.modifiedCount > 0;
}

/** Revokes all current and racing sessions for an employee before credential mutation. */
export async function revokeEmployeeSessions(employeeId, reason, session = null) {
  const result = await AuthSession.updateMany(
    { employeeId, revokedAt: null },
    { $set: { revokedAt: new Date(), revocationReason: reason } },
    session ? { session } : {},
  );
  return result.modifiedCount || 0;
}
