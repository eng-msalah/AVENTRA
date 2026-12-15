import { z } from 'zod';
import { schemas } from '../../../http/middleware/validation.js';
import { AUTH } from '../../../config/constants.js';

/** POST /api/auth/login — email + password. */
export const loginBodySchema = z.object({
  email: schemas.email,
  password: z.string().min(1, 'Password is required'),
});

/** PUT /api/auth/profile — the signed-in user's editable profile fields. */
export const updateProfileBodySchema = z.object({
  name: z.string().min(1, 'Name required').max(255, 'Name too long').optional(),
  email: schemas.email.optional(),
  position: z.string().max(255, 'Position too long').optional(),
  phone: schemas.phone,
  defaultCountryCode: z.string().max(16, 'Country code too long').optional(),
});

/** POST /api/auth/password — current + new password. */
export const changePasswordBodySchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: schemas.password,
});

/** DELETE /api/auth/account — password confirmation. */
export const deleteAccountBodySchema = z.object({
  password: z.string().min(1),
});

/** POST /api/auth/users — admin creates a login account. */
export const createUserBodySchema = z.object({
  name: schemas.name,
  email: schemas.email,
  password: schemas.password,
  role: z.enum(AUTH.ROLES).default('staff'),
  position: z.string().max(255, 'Position too long').optional(),
  phone: schemas.phone,
  defaultCountryCode: z.string().max(16, 'Country code too long').optional(),
  notes: z.string().max(2000, 'Notes too long').optional(),
});

/** PUT /api/auth/users/:id — admin edits a login account. */
export const updateUserBodySchema = z.object({
  name: schemas.name.optional(),
  email: schemas.email.optional(),
  role: z.enum(AUTH.ROLES).optional(),
  active: z.boolean().optional(),
  position: z.string().max(255, 'Position too long').optional(),
  phone: schemas.phone,
  defaultCountryCode: z.string().max(16, 'Country code too long').optional(),
});

/** POST /api/auth/users/:id/password — admin resets a password. */
export const adminResetPasswordBodySchema = z.object({
  newPassword: schemas.password,
});

/** Shared `:id` params for user-management routes. */
export const userIdParamsSchema = z.object({ id: schemas.mongoId });
