import Employee from '../../employees/models/Employee.js';
import AuthService from '../../auth/services/authService.js';
import { assertValidPassword } from '../../auth/services/authShared.js';
import { NotFoundError } from '../../../errors/AppError.js';

export class CompanyPasswordWorkflows {
  /**
   * Resets the password of a company's primary admin login account without
   * needing the current password. Picks the oldest admin-role login account
   * (the one created with the company). Throws NotFoundError if the tenant
   * has no admin account.
   */
  static async resetCompanyPassword(companyId, newPassword) {
    assertValidPassword(newPassword);
    const admin = await Employee.findOne({
      companyId,
      passwordHash: { $exists: true },
      role: 'admin',
    })
      .sort({ createdAt: 1 })
      .select('_id')
      .lean();
    if (!admin) {
      throw new NotFoundError('Company admin account', companyId);
    }

    return AuthService.resetPassword(admin._id, newPassword, null);
  }
}

export default CompanyPasswordWorkflows;
