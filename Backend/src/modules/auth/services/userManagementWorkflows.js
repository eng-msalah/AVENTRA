import bcrypt from 'bcryptjs';
import { logger } from '../../../utils/logger.js';
import Employee from '../../employees/models/Employee.js';
import { toUserJson } from './jwt.js';
import { toEmployeeJson } from '../../../utils/employeeSerialize.js';
import { resolveAgencyEmail } from '../../email/services/employeeEmail.js';
import { syncNotificationsForEmployee } from '../../notifications/services/notificationSync.js';
import { revokeEmployeeSessions } from './sessionService.js';
import { AUTH } from '../../../config/constants.js';
import {
  ValidationError,
  NotFoundError,
  DatabaseError,
} from '../../../errors/AppError.js';
import {
  assertEmailAvailable,
  assertValidPassword,
  assertValidRole,
  normalizeEmail,
  resolveAccountEmail,
  throwUserUpdateError,
} from './authShared.js';

// ==========================================================================
// ADMIN-ONLY ACCOUNT MANAGEMENT
//
// Every method takes `scopeCompanyId` — the acting admin's tenant. When set
// (regular company admin), target accounts MUST belong to the same company;
// mismatches answer NotFoundError so cross-tenant probing reveals nothing.
// Platform superadmins pass null and may manage any account.
// ==========================================================================

/** List login accounts of one company (or all, when unscoped). Sorted by newest first. */
export async function listUsers(scopeCompanyId = null) {
  const filter = { passwordHash: { $exists: true } };
  if (scopeCompanyId) filter.companyId = scopeCompanyId;
  const users = await Employee.find(filter).sort({ createdAt: -1 });
  return users.map((u) => toUserJson(u));
}

/**
 * Loads an account for an admin operation, enforcing the company scope.
 * Returns null-shaped NotFoundError when missing or out of scope.
 */
export async function scopedUserOrThrow(userId, scopeCompanyId) {
  if (!userId) {
    throw new ValidationError('User ID is required');
  }
  const user = await Employee.findById(userId);
  if (!user) {
    throw new NotFoundError('User', userId);
  }
  if (
    scopeCompanyId &&
    (!user.companyId || String(user.companyId) !== String(scopeCompanyId))
  ) {
    // Cross-company access attempt — do not reveal existence.
    throw new NotFoundError('User', userId);
  }
  return user;
}

/**
 * Create a login account (admin only). `role` defaults to staff so the
 * admin has to explicitly grant the admin role.
 *
 * Accounts live in the EMPLOYEES collection, so this either creates a brand
 * new employee-with-credentials or upgrades an existing directory-only
 * Employee (matched by email) with `passwordHash`/`role`/`active` plus any
 * provided position/phone/notes. No duplicate entry is ever created.
 */
export async function createUser({ name, email, password, role = 'staff', position, phone, defaultCountryCode, notes, companyId }) {
  if (!companyId) {
    throw new ValidationError('companyId is required to create a company user');
  }
  if (!email || !password) {
    throw new ValidationError('Email and password are required');
  }
  assertValidPassword(password);
  assertValidRole(role);

  const normalizedEmail = normalizeEmail(email);
  const passwordHash = await bcrypt.hash(password, AUTH.BCRYPT_ROUNDS);
  const now = new Date().toISOString();
  const fallbackPosition = role.charAt(0).toUpperCase() + role.slice(1);

  // Force the account onto the company's constant domain
  // `@<agencyName>.com` — the server is authoritative and auto-suffixes
  // the local part so the address always stays unique.
  const forcedEmail = companyId
    ? await resolveAgencyEmail({ companyId, fullName: name, email: normalizedEmail })
    : normalizedEmail;

  const existingEmployee = await Employee.findOne({
    companyId,
    email: forcedEmail,
  }).collation({ locale: 'en', strength: 2 });
  let employee;
  if (existingEmployee) {
    const patch = {
      passwordHash,
      role,
      active: true,
      updatedAt: now,
    };
    if (name !== undefined && name !== '') patch.fullName = name;
    if (position !== undefined && position !== '') patch.position = position;
    if (phone !== undefined && phone !== '') patch.phone = phone;
    if (defaultCountryCode !== undefined && defaultCountryCode !== '') {
      patch.defaultCountryCode = defaultCountryCode;
    }
    if (notes !== undefined && notes !== '') patch.notes = notes;
    await revokeEmployeeSessions(existingEmployee._id, 'account-provisioned');
    employee = await Employee.findByIdAndUpdate(
      existingEmployee._id,
      { $set: patch, $inc: { sessionVersion: 1 } },
      { new: true, runValidators: true },
    );
    if (!employee) {
      throw new DatabaseError('Failed to link existing employee account');
    }
  } else {
    employee = await Employee.create({
      companyId,
      fullName: name && name !== '' ? name : forcedEmail.split('@')[0],
      position: position && position !== '' ? position : fallbackPosition,
      phone,
      defaultCountryCode,
      email: forcedEmail,
      notes,
      archived: false,
      passwordHash,
      role,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  const json = toEmployeeJson(employee);
  return { user: toUserJson(employee), employee: json };
}

/** Update name/email/role/active for an account (admin only). */
export async function updateUser(userId, updates, scopeCompanyId = null) {
  const user = await scopedUserOrThrow(userId, scopeCompanyId);

  const { name, email, role, active, position, phone, defaultCountryCode } = updates;
  if (role !== undefined) assertValidRole(role);
  if (active !== undefined && typeof active !== 'boolean') {
    throw new ValidationError('active must be a boolean');
  }

  // A company admin can never demote/reassign a platform superadmin.
  if (scopeCompanyId && user.role === 'superadmin') {
    throw new NotFoundError('User', userId);
  }

  const updateData = { updatedAt: new Date().toISOString() };
  if (name !== undefined) updateData.fullName = name.trim();
  if (role !== undefined) updateData.role = role;
  if (active !== undefined) updateData.active = active;
  if (position !== undefined) updateData.position = position.trim();
  if (phone !== undefined) updateData.phone = phone.trim();
  if (defaultCountryCode !== undefined) updateData.defaultCountryCode = defaultCountryCode.trim();

  let emailChanged = false;
  if (email !== undefined) {
    const normalizedEmail = await resolveAccountEmail(email, user.companyId);
    await assertEmailAvailable(normalizedEmail, userId);
    updateData.email = normalizedEmail;
    emailChanged = normalizedEmail !== user.email;
  }

  try {
    const disabling = active === false && user.active !== false;
    const revokeSessions = disabling || emailChanged;
    if (revokeSessions) {
      await revokeEmployeeSessions(userId, disabling ? 'account-disabled' : 'email-change');
    }
    const update = { $set: updateData };
    if (revokeSessions) update.$inc = { sessionVersion: 1 };
    const updated = await Employee.findByIdAndUpdate(userId, update, { new: true, runValidators: true });
    if (!updated) {
      throw new NotFoundError('User', userId);
    }

    // Phone/country-code are relationship sources for check-in reminder
    // notifications — refresh the stored contacts via the booking link.
    if (phone !== undefined || defaultCountryCode !== undefined) {
      syncNotificationsForEmployee(userId).catch((err) =>
        logger.error({ err }, `[notif-sync] employee ${userId} sync failed`),
      );
    }

    return toUserJson(updated);
  } catch (err) {
    throwUserUpdateError(err);
  }
}

/**
 * Delete a login account by id (admin only). Because accounts ARE employee
 * records (bookings/services reference the same document), "deleting" the
 * account removes the login credentials and deactivates the employee while
 * preserving their directory entry and booking history.
 */
export async function deleteUserById(userId, scopeCompanyId = null) {
  const user = await scopedUserOrThrow(userId, scopeCompanyId);
  if (scopeCompanyId && user.role === 'superadmin') {
    throw new NotFoundError('User', userId);
  }
  await revokeEmployeeSessions(userId, 'account-deleted');
  const deleted = await Employee.findByIdAndUpdate(userId, {
    $set: { active: false, updatedAt: new Date().toISOString() },
    $inc: { sessionVersion: 1 },
    $unset: { passwordHash: '' },
  }, { runValidators: true });
  if (!deleted) throw new NotFoundError('User', userId);
  return { ok: true, message: 'Account deleted successfully' };
}

/** Admin resets another account's password without the current password. */
export async function resetPassword(userId, newPassword, scopeCompanyId = null) {
  assertValidPassword(newPassword);

  const user = await scopedUserOrThrow(userId, scopeCompanyId);
  if (scopeCompanyId && user.role === 'superadmin') {
    throw new NotFoundError('User', userId);
  }

  const passwordHash = await bcrypt.hash(newPassword, AUTH.BCRYPT_ROUNDS);
  await revokeEmployeeSessions(userId, 'password-reset');
  const updated = await Employee.findByIdAndUpdate(userId, {
    $set: { passwordHash, active: true, updatedAt: new Date().toISOString() },
    $inc: { sessionVersion: 1 },
  }, { runValidators: true });
  if (!updated) throw new NotFoundError('User', userId);
  return { ok: true, message: 'Password updated successfully' };
}
