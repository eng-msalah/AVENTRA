import bcrypt from 'bcryptjs';
import Employee from '../../employees/models/Employee.js';
import Company from '../../companies/models/Company.js';
import { toUserJson } from './jwt.js';
import { createLoginSession } from './sessionService.js';
import { AUTH, VALIDATION } from '../../../config/constants.js';
import { env } from '../../../config/env.js';
import { hasActiveSubscription } from '../../platform/services/subscriptionAccess.js';
import {
  ValidationError,
  AuthenticationError,
  ConflictError,
  NotFoundError,
  DatabaseError,
} from '../../../errors/AppError.js';
import { assertValidPassword, assertValidRole, normalizeEmail } from './authShared.js';

/**
 * Register a new account (create). Validates input, checks for duplicates,
 * hashes password, saves to DB as an Employee document.
 * `companyId` stamps the tenant scope (null only for platform superadmins);
 * emails stay globally unique so an address can exist in one company only.
 */
export async function registerUser(email, password, name = '', role = 'admin', companyId = null) {
  // Validation
  if (!email || !password) {
    throw new ValidationError('Email and password are required');
  }

  if (email.length > VALIDATION.MAX_EMAIL_LENGTH) {
    throw new ValidationError('Email is too long');
  }

  assertValidPassword(password);
  assertValidRole(role);

  const normalizedEmail = normalizeEmail(email);
  // Check if user already exists (same case/accent-insensitive rule as the DB index)
  const existingUser = await Employee.findOne({ email: normalizedEmail })
    .collation({ locale: 'en', strength: 2 });
  if (existingUser) {
    throw new ConflictError('User with this email already exists');
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, AUTH.BCRYPT_ROUNDS);

  try {
    // Create employee account
    const user = await Employee.create({
      email: normalizedEmail,
      passwordHash,
      fullName: name.trim(),
      role,
      companyId: companyId || undefined,
      active: true,
      archived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Return user (without password hash)
    return toUserJson(user);
  } catch (err) {
    if (err.code === 11000) {
      // Duplicate key error
      throw new ConflictError('User with this email already exists');
    }
    throw new DatabaseError(`Failed to create user: ${err.message}`);
  }
}

/**
 * Authenticate by email and password.
 * Returns JWT session token if credentials are valid.
 */
export async function loginUser(email, password) {
  // Validation
  if (!email || !password) {
    throw new ValidationError('Email and password are required');
  }

  // Find the employee (account) by email — collation matches the unique index
  const user = await Employee.findOne({ email: normalizeEmail(email) })
    .collation({ locale: 'en', strength: 2 });
  if (!user || !user.passwordHash) {
    throw new AuthenticationError('Invalid email or password');
  }

  // Deactivated accounts cannot sign in.
  if (user.active === false) {
    throw new AuthenticationError('This account has been deactivated');
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AuthenticationError('Invalid email or password');
  }

  // Resolve + validate the tenant. Deactivated companies cannot sign in.
  let company = null;
  if (user.companyId) {
    company = await Company.findById(user.companyId)
      .select('name logoText logoUrl active')
      .lean();
    if (!company || company.active === false) {
      throw new AuthenticationError('This company account has been deactivated');
    }

    // Agencies without an active subscription are inactive and cannot sign in.
    if (!(await hasActiveSubscription(user.companyId))) {
      throw new AuthenticationError('This agency has no active subscription');
    }
  }

  // Generate session token
  const token = await createLoginSession(user);

  return {
    user: toUserJson(user),
    token,
    expiresIn: env.auth.jwtExpiresIn(),
    company: company
      ? {
          id: String(company._id),
          name: company.name || '',
          logoText: company.logoText || '',
          logoUrl: company.logoUrl || '',
        }
      : null,
  };
}

/**
 * Get account by ID.
 */
export async function getUserById(userId) {
  if (!userId) {
    throw new ValidationError('User ID is required');
  }

  const user = await Employee.findById(userId);
  if (!user) {
    throw new NotFoundError('User', userId);
  }

  return toUserJson(user);
}
