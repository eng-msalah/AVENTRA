import { AUTH } from '../../../config/constants.js';
import { ConflictError, DatabaseError, ValidationError } from '../../../errors/AppError.js';
import { isSchemaValidationError } from '../../../data-foundation/updateValidation.js';
import Employee from '../../employees/models/Employee.js';
import { agencyEmailDomain, emailLocalPart } from '../../email/services/employeeEmail.js';

export function assertValidRole(role) {
  if (role !== undefined && !AUTH.ROLES.includes(role)) {
    throw new ValidationError(`Role must be one of: ${AUTH.ROLES.join(', ')}`);
  }
}

export function assertValidPassword(password) {
  if (!password || password.length < AUTH.MIN_PASSWORD_LENGTH) {
    throw new ValidationError(`Password must be at least ${AUTH.MIN_PASSWORD_LENGTH} characters`);
  }
  if (password.length > AUTH.MAX_PASSWORD_LENGTH) {
    throw new ValidationError('Password is too long');
  }
}

export function normalizeEmail(email) {
  return String(email || '').toLowerCase().trim();
}

export async function resolveAccountEmail(email, companyId = null) {
  const normalized = normalizeEmail(email);
  if (!companyId) return normalized;
  const domain = await agencyEmailDomain(companyId);
  return `${emailLocalPart(email)}@${domain}`.toLowerCase();
}

export async function assertEmailAvailable(email, excludeUserId = null) {
  const filter = excludeUserId ? { email, _id: { $ne: excludeUserId } } : { email };
  const existing = await Employee.findOne(filter).collation({ locale: 'en', strength: 2 });
  if (existing) {
    throw new ConflictError('Email already in use by another user');
  }
}

export function throwUserUpdateError(err) {
  if (err.code === 11000) {
    throw new ConflictError('Email already in use');
  }
  if (isSchemaValidationError(err)) throw err;
  throw new DatabaseError(`Failed to update user: ${err.message}`);
}
