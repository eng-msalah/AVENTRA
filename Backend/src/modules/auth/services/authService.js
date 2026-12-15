import {
  registerUser,
  loginUser,
  getUserById,
} from './loginWorkflows.js';
import {
  updateUserProfile,
  changePassword,
  deleteUser,
} from './accountWorkflows.js';
import {
  listUsers,
  createUser,
  updateUser,
  deleteUserById,
  resetPassword,
} from './userManagementWorkflows.js';

/**
 * Authentication service - handles business logic for auth operations.
 * Separates domain logic from HTTP routing concerns.
 *
 * Accounts and the staff directory are ONE collection (`employees`): a login
 * account is just an Employee document that also carries `passwordHash`,
 * `role` and `active`. Directory-only staff have no `passwordHash`.
 */
export class AuthService {
  static async registerUser(email, password, name = '', role = 'admin', companyId = null) {
    return registerUser(email, password, name, role, companyId);
  }

  static async loginUser(email, password) {
    return loginUser(email, password);
  }

  static async getUserById(userId) {
    return getUserById(userId);
  }

  static async updateUserProfile(userId, updates) {
    return updateUserProfile(userId, updates);
  }

  static async changePassword(userId, oldPassword, newPassword) {
    return changePassword(userId, oldPassword, newPassword);
  }

  static async deleteUser(userId, password) {
    return deleteUser(userId, password);
  }

  static async listUsers(scopeCompanyId = null) {
    return listUsers(scopeCompanyId);
  }

  static async createUser(input) {
    return createUser(input);
  }

  static async updateUser(userId, updates, scopeCompanyId = null) {
    return updateUser(userId, updates, scopeCompanyId);
  }

  static async deleteUserById(userId, scopeCompanyId = null) {
    return deleteUserById(userId, scopeCompanyId);
  }

  static async resetPassword(userId, newPassword, scopeCompanyId = null) {
    return resetPassword(userId, newPassword, scopeCompanyId);
  }
}

export default AuthService;
