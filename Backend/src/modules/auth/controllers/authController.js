import AuthService from '../services/authService.js';
import { verifySessionToken } from '../services/jwt.js';
import { revokeLoginSession } from '../services/sessionService.js';
import { isObjectIdHex } from '../../../database/helpers.js';
import { setSessionCookie, clearSessionCookie, readSessionCookie } from '../../../utils/sessionCookie.js';
import { MESSAGES } from '../../../config/constants.js';
import { sendSuccess, sendError } from '../../../http/responses.js';
import { csrfTokenForSession, validateLoginOrigin, validateCookieCsrf } from '../../../utils/csrf.js';

/** Explicit bearer credentials are reserved for non-browser clients. */
function bearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

export async function login(req, res) {
  if (!validateLoginOrigin(req)) return sendError(res, 403, 'Untrusted request origin', { code: 'ORIGIN_INVALID' });
  const { email, password } = req.body;
  const result = await AuthService.loginUser(email, password);

  // The browser receives the session only as an HttpOnly cookie.
  setSessionCookie(req, res, result.token);

  sendSuccess(res, {
    user: result.user,
    company: result.company,
    expiresIn: result.expiresIn,
    csrfToken: csrfTokenForSession(verifySessionToken(result.token)?.sid),
  });
}

export async function getCurrentUser(req, res) {
  const user = await AuthService.getUserById(req.auth.uid);

  sendSuccess(res, { user, csrfToken: csrfTokenForSession(req.auth.sessionId) });
}

export async function logout(req, res) {
  const cookieToken = readSessionCookie(req);
  const decoded = verifySessionToken(bearerToken(req) || cookieToken);
  if (cookieToken && decoded?.sid && !validateCookieCsrf(req, decoded.sid)) {
    return sendError(res, 403, 'CSRF validation failed', { code: 'CSRF_INVALID' });
  }
  try {
    if (
      decoded && isObjectIdHex(decoded.sub) && typeof decoded.sid === 'string' &&
      decoded.principalType === 'employee'
    ) {
      await revokeLoginSession({
        sessionId: decoded.sid,
        employeeId: decoded.sub,
        principalType: decoded.principalType,
      });
    }
  } catch (error) {
    clearSessionCookie(req, res);
    throw error;
  }
  clearSessionCookie(req, res);
  sendSuccess(res, { message: MESSAGES.SUCCESS.LOGOUT });
}

export async function updateProfile(req, res) {
  const user = await AuthService.updateUserProfile(req.auth.uid, req.body);
  sendSuccess(res, { user, message: MESSAGES.SUCCESS.UPDATED });
}

export async function changePassword(req, res) {
  const { oldPassword, newPassword } = req.body;
  await AuthService.changePassword(req.auth.uid, oldPassword, newPassword);
  clearSessionCookie(req, res);
  sendSuccess(res, { message: 'Password changed successfully' });
}

export async function deleteAccount(req, res) {
  await AuthService.deleteUser(req.auth.uid, req.body.password);
  clearSessionCookie(req, res);
  sendSuccess(res, { message: 'Account deleted successfully' });
}

export async function listUsers(req, res) {
  const users = await AuthService.listUsers(req.auth.companyId);
  sendSuccess(res, { data: users });
}

export async function createUser(req, res) {
  const { user, employee } = await AuthService.createUser({
    ...req.body,
    companyId: req.auth.companyId,
  });
  sendSuccess(res, { user, employee, message: MESSAGES.SUCCESS.CREATED }, 201);
}

export async function updateUser(req, res) {
  const user = await AuthService.updateUser(req.params.id, req.body, req.auth.companyId);
  sendSuccess(res, { user, message: MESSAGES.SUCCESS.UPDATED });
}

export async function deleteUser(req, res) {
  await AuthService.deleteUserById(req.params.id, req.auth.companyId);
  sendSuccess(res, { message: MESSAGES.SUCCESS.DELETED });
}

export async function resetPassword(req, res) {
  await AuthService.resetPassword(req.params.id, req.body.newPassword, req.auth.companyId);
  sendSuccess(res, { message: 'Password updated successfully' });
}
