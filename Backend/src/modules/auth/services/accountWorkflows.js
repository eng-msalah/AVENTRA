import bcrypt from 'bcryptjs';
import { logger } from '../../../utils/logger.js';
import Employee from '../../employees/models/Employee.js';
import Settings from '../../settings/models/Settings.js';
import { toUserJson } from './jwt.js';
import {
  assertEmailAvailable,
  assertValidPassword,
  resolveAccountEmail,
  throwUserUpdateError,
} from './authShared.js';
import {
  syncNotificationsForEmployee,
  syncNotificationsForAgency,
} from '../../notifications/services/notificationSync.js';
import { AUTH } from '../../../config/constants.js';
import {
  ValidationError,
  AuthenticationError,
  NotFoundError,
  DatabaseError,
} from '../../../errors/AppError.js';
import { isSchemaValidationError } from '../../../data-foundation/updateValidation.js';
import { revokeEmployeeSessions } from './sessionService.js';

/**
 * Update account profile (name / email).
 */
export async function updateUserProfile(userId, updates) {
  if (!userId) {
    throw new ValidationError('User ID is required');
  }

  const { name, email, position, phone, defaultCountryCode } = updates;

  // Build update object
  const updateData = { updatedAt: new Date().toISOString() };
  let revokeSessions = false;
  if (name !== undefined) updateData.fullName = name.trim();
  if (position !== undefined) updateData.position = position.trim();
  if (phone !== undefined) updateData.phone = phone.trim();
  if (defaultCountryCode !== undefined) updateData.defaultCountryCode = defaultCountryCode.trim();
  if (email !== undefined) {
    const user = await Employee.findById(userId).select('companyId email').lean();
    const normalizedEmail = await resolveAccountEmail(email, user?.companyId);
    await assertEmailAvailable(normalizedEmail, userId);
    updateData.email = normalizedEmail;
    revokeSessions = Boolean(user && normalizedEmail !== user.email);
  }

  try {
    if (revokeSessions) await revokeEmployeeSessions(userId, 'email-change');
    // DB-001: schema validators run on the written paths, so profile edits
    // cannot persist out-of-enum roles / invalid field values.
    const update = { $set: updateData };
    if (revokeSessions) update.$inc = { sessionVersion: 1 };
    const user = await Employee.findByIdAndUpdate(userId, update, { new: true, runValidators: true });
    if (!user) {
      throw new NotFoundError('User', userId);
    }

    // Phone/country-code are relationship sources for check-in reminder
    // notifications — refresh the stored contacts via the booking link.
    if (phone !== undefined || defaultCountryCode !== undefined) {
      syncNotificationsForEmployee(userId).catch((err) =>
        logger.error({ err }, `[notif-sync] employee ${userId} sync failed`),
      );

      // Single-phone rule for admins on their OWN profile: the profile phone
      // IS the agency contact (phone + whatsapp), keeping stored reminders
      // and settings in sync even if the client's settings push is blocked.
      if (user.role === 'admin' && user.companyId) {
        const patch = {};
        if (phone !== undefined) {
          const p = phone.trim();
          patch['agency.phone'] = p;
          patch['agency.whatsapp'] = p;
        }
        if (defaultCountryCode !== undefined) {
          patch['agency.defaultCountryCode'] = defaultCountryCode.trim();
        }
        if (Object.keys(patch).length > 0) {
          (async () => {
            try {
              await Settings.updateOne({ companyId: user.companyId }, { $set: patch }, { runValidators: true });
              await syncNotificationsForAgency(user.companyId);
            } catch (err) {
              logger.error({ err }, '[notif-sync] agency sync failed');
            }
          })();
        }
      }
    }

    return toUserJson(user);
  } catch (err) {
    throwUserUpdateError(err);
  }
}

/**
 * Change account password.
 */
export async function changePassword(userId, oldPassword, newPassword) {
  if (!userId) {
    throw new ValidationError('User ID is required');
  }

  if (!oldPassword || !newPassword) {
    throw new ValidationError('Old password and new password are required');
  }

  assertValidPassword(newPassword);

  // Find employee account
  const user = await Employee.findById(userId);
  if (!user) {
    throw new NotFoundError('User', userId);
  }

  // Verify old password
  const isPasswordValid = await bcrypt.compare(oldPassword, user.passwordHash);
  if (!isPasswordValid) {
    throw new AuthenticationError('Current password is incorrect');
  }

  // Hash new password
  const newPasswordHash = await bcrypt.hash(newPassword, AUTH.BCRYPT_ROUNDS);

  try {
    // Revoke first: if the following credential write fails, sessions remain
    // invalidated and this method reports failure instead of claiming success.
    await revokeEmployeeSessions(userId, 'password-change');
    const updated = await Employee.findOneAndUpdate(
      { _id: userId, passwordHash: user.passwordHash },
      {
        $set: { passwordHash: newPasswordHash, updatedAt: new Date().toISOString() },
        $inc: { sessionVersion: 1 },
      },
      { runValidators: true },
    );
    if (!updated) throw new AuthenticationError('Password changed during this request; sign in again');

    return { ok: true, message: 'Password changed successfully' };
  } catch (err) {
    if (err instanceof AuthenticationError) throw err;
    if (isSchemaValidationError(err)) throw err;
    throw new DatabaseError(`Failed to change password: ${err.message}`);
  }
}

/**
 * Delete own account (requires password confirmation). Because accounts
 * ARE the employee records (with booking history), "deleting" the account
 * removes the login credentials and deactivates the record instead of a
 * hard delete — the staff member keeps their directory entry and history.
 */
export async function deleteUser(userId, password) {
  if (!userId) {
    throw new ValidationError('User ID is required');
  }

  // Find account
  const user = await Employee.findById(userId);
  if (!user) {
    throw new NotFoundError('User', userId);
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AuthenticationError('Invalid password');
  }

  try {
    await revokeEmployeeSessions(userId, 'account-deleted');
    // DB-001: `passwordHash` is intentionally NOT a required path, so the
    // $unset below stays valid under runValidators.
    await Employee.findByIdAndUpdate(userId, {
      $set: { active: false, updatedAt: new Date().toISOString() },
      $inc: { sessionVersion: 1 },
      $unset: { passwordHash: '' },
    }, { runValidators: true });
    return { ok: true, message: 'Account deleted successfully' };
  } catch (err) {
    if (isSchemaValidationError(err)) throw err;
    throw new DatabaseError(`Failed to delete account: ${err.message}`);
  }
}
