import bcrypt from 'bcryptjs';
import Employee from '../../employees/models/Employee.js';
import Company from '../../companies/models/Company.js';

/** A rejected provisioning request (bad tenant, inactive tenant, …). */
export class AccountProvisioningError extends Error {}

/**
 * Create or update a login account (operator bootstrap).
 *
 * Regular accounts are validated against their tenant company and default to
 * the SilverTours anchor; a platform `superadmin` belongs to no company.
 * Existing email matches are case-insensitive; an existing account always gets
 * the new password and is reactivated, while its role only changes when the
 * caller explicitly asked for one.
 *
 * @param {{
 *   email: string,
 *   password: string,
 *   name: string,
 *   role?: 'admin'|'superadmin',
 *   roleProvided?: boolean,
 *   companyId?: string|null,
 * }} input
 * @returns {Promise<{ updated: boolean }>}
 */
export async function provisionAccount({
  email,
  password,
  name,
  role = 'admin',
  roleProvided = false,
  companyId = null,
}) {
  if (role !== 'superadmin') {
    const company = await Company.findById(companyId).select('_id active').lean();
    if (!company) throw new AccountProvisioningError(`Company ${companyId} not found.`);
    if (company.active === false) {
      throw new AccountProvisioningError('That company is deactivated — reactivate it first.');
    }
    companyId = company._id;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();

  const existing = await Employee.findOne({ email }).collation({ locale: 'en', strength: 2 });
  if (existing) {
    existing.passwordHash = passwordHash;
    if (name) existing.fullName = name;
    if (!existing.companyId && role !== 'superadmin') existing.companyId = companyId;
    if (roleProvided) existing.role = role;
    existing.active = true;
    existing.updatedAt = now;
    await existing.save();
    return { updated: true };
  }

  await Employee.create({
    email,
    passwordHash,
    fullName: name,
    role,
    companyId,
    active: true,
    archived: false,
    createdAt: now,
    updatedAt: now,
  });
  return { updated: false };
}
