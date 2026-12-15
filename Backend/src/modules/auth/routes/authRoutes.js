import { Router } from 'express';
import { requireAuth, requireRole } from '../../../http/middleware/auth.js';
import { validate, validateParams } from '../../../http/middleware/validation.js';
import { loginRateLimit } from '../../../http/middleware/rateLimiter.js';
import asyncHandler from '../../../utils/asyncHandler.js';
import {
  login,
  getCurrentUser,
  logout,
  updateProfile,
  changePassword,
  deleteAccount,
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  resetPassword,
} from '../controllers/authController.js';
import {
  loginBodySchema,
  updateProfileBodySchema,
  changePasswordBodySchema,
  deleteAccountBodySchema,
  createUserBodySchema,
  updateUserBodySchema,
  adminResetPasswordBodySchema,
  userIdParamsSchema,
} from '../validators/authValidators.js';

/**
 * MongoDB-backed authentication routes.
 *
 * Endpoints:
 *   POST /api/auth/login     -> { ok, user, expiresIn, csrfToken } + Set-Cookie
 *   GET  /api/auth/me        -> { ok, user, csrfToken }
 *   POST /api/auth/logout    -> { ok: true }                   + session revoked + cookie cleared
 *   PUT  /api/auth/profile   -> { ok, user }
 *   POST /api/auth/password  -> { ok, message }
 *
 * Admin-only login-account management:
 *   GET   /api/auth/users             -> { ok, data }        (admin)
 *   POST  /api/auth/users             -> { ok, user }        (admin)
 *   PUT   /api/auth/users/:id         -> { ok, user }        (admin)
 *   DELETE /api/auth/users/:id        -> { ok }              (admin)
 *   POST  /api/auth/users/:id/password -> { ok }             (admin resets password)
 *
 * Users are provisioned by an admin from the accounts page (see
 * services/accountProvisioning.js). There is no self-service registration by default.
 *
 * Browser sessions use the HttpOnly cookie with session-bound CSRF tokens.
 * Non-browser clients may authenticate with an explicit Bearer header.
 */

const router = Router();

// ============================================================================
// ROUTES
// ============================================================================

/**
 * POST /api/auth/login
 * Authenticate user and establish a cookie-backed session.
 * Strict rate limiting to prevent brute force attacks.
 */
router.post('/login', loginRateLimit(), validate(loginBodySchema), asyncHandler(login));

/**
 * GET /api/auth/me
 * Get current authenticated user profile.
 */
router.get('/me', requireAuth(), asyncHandler(getCurrentUser));

/**
 * POST /api/auth/logout
 * Logout revokes this JWT's persistent session record. Repeated logout and
 * logout with an invalid/missing credential remain safe and clear the cookie.
 */
// Logout handles missing, invalid, and already-revoked credentials idempotently;
// a valid token is signature-checked and only its own session is revoked.
router.post('/logout', asyncHandler(logout));

/**
 * PUT /api/auth/profile
 * Update current user's profile (name, email).
 */
router.put('/profile', requireAuth(), validate(updateProfileBodySchema), asyncHandler(updateProfile));

/**
 * POST /api/auth/password
 * Change current user's password.
 */
router.post('/password', requireAuth(), validate(changePasswordBodySchema), asyncHandler(changePassword));

/**
 * DELETE /api/auth/account
 * Delete current user account (requires password confirmation).
 */
router.delete('/account', requireAuth(), validate(deleteAccountBodySchema), asyncHandler(deleteAccount));

// ============================================================================
// ADMIN ONLY — login-account management (403 for any non-admin role)
// ============================================================================

/** GET /api/auth/users — list all login accounts of the admin's company. */
router.get('/users', requireAuth(), requireRole('admin'), asyncHandler(listUsers));

/** POST /api/auth/users — create a login account (name, email, password, role). */
router.post(
  '/users',
  requireAuth(),
  requireRole('admin'),
  validate(createUserBodySchema),
  asyncHandler(createUser),
);

/** PUT /api/auth/users/:id — update role/active/name/email. */
router.put(
  '/users/:id',
  requireAuth(),
  requireRole('admin'),
  validateParams(userIdParamsSchema),
  validate(updateUserBodySchema),
  asyncHandler(updateUser),
);

/** DELETE /api/auth/users/:id — delete a login account. */
router.delete(
  '/users/:id',
  requireAuth(),
  requireRole('admin'),
  validateParams(userIdParamsSchema),
  asyncHandler(deleteUser),
);

/** POST /api/auth/users/:id/password — admin resets an account's password. */
router.post(
  '/users/:id/password',
  requireAuth(),
  requireRole('admin'),
  validateParams(userIdParamsSchema),
  validate(adminResetPasswordBodySchema),
  asyncHandler(resetPassword),
);

export { router as authRouter };
export default router;
