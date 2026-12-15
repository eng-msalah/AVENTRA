import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import Company from '../../companies/models/Company.js';
import Subscription from '../../subscriptions/models/Subscription.js';
import Employee from '../../employees/models/Employee.js';
import Airline from '../../airlines/models/Airline.js';
import Booking from '../../bookings/models/Booking.js';
import Car from '../../cars/models/Car.js';
import City from '../../cities/models/City.js';
import Client from '../../clients/models/Client.js';
import EmailTemplate from '../../email/models/EmailTemplate.js';
import Excursion from '../../excursions/models/Excursion.js';
import Flight from '../../flights/models/Flight.js';
import Hotel from '../../hotels/models/Hotel.js';
import Inquiry from '../../inquiries/models/Inquiry.js';
import MessageTemplate from '../../messaging/models/MessageTemplate.js';
import Notification from '../../notifications/models/Notification.js';
import Provider from '../../providers/models/Provider.js';
import Roles from '../../roles/models/Role.js';
import SavedValues from '../../saved-values/models/SavedValues.js';
import Settings from '../../settings/models/Settings.js';
import StateMeta from '../../state/models/StateMeta.js';
import Transfer from '../../transfers/models/Transfer.js';
import AuthService from '../../auth/services/authService.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { AUTH } from '../../../config/constants.js';
import { env } from '../../../config/env.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../errors/AppError.js';
import { lineProfit } from '../../finance/services/profit.js';

/**
 * Platform-level company management for the Super Admin panel.
 *
 * Unlike every other service these calls intentionally ignore tenant
 * scoping â€” they are guarded by `requireSuperadmin` (see
 * http/middleware/auth.js) and operate across all tenants.
 *
 * There is no soft-delete button: companies are deactivated (`active: false`)
 * to block their logins/API calls while keeping data, and a separate
 * "Delete" action performs a HARD, irreversible wipe (see deleteCompany)
 * that removes the tenant and every piece of data linked to it.
 *
 * Accounts live in the `employees` collection alongside the staff directory.
 */
import { addDuration, normalizeExpiryInput, editsStateToManual, directorySize } from './superAdminHelpers.js';

export class CompanyWorkflows {
  static async listCompanies() {
    const [companies, counts, admins] = await Promise.all([
      Company.find({}).sort({ createdAt: -1 }).lean(),
      Employee.aggregate([
        { $match: { passwordHash: { $exists: true } } },
        { $group: { _id: '$companyId', total: { $sum: 1 } } },
      ]),
      Employee.find({
        passwordHash: { $exists: true },
        role: 'admin',
        companyId: { $ne: null },
      })
        .sort({ createdAt: 1 })
        .select('companyId email')
        .lean(),
    ]);
    const byCompany = new Map(
      counts.map((c) => [String(c._id), c.total]),
    );
    const adminEmailByCompany = new Map();
    for (const a of admins) {
      const key = String(a.companyId);
      if (!adminEmailByCompany.has(key)) {
        adminEmailByCompany.set(key, a.email);
      }
    }
    return companies.map((c) => ({
      ...c,
      userCount: byCompany.get(String(c._id)) || 0,
      adminEmail: adminEmailByCompany.get(String(c._id)) || null,
    }));
  }

  /**
   * Cross-tenant business analytics for the Super Admin system dashboard.
   * Aggregates every agency's bookings, transfers, excursions and flights
   * into revenue/cost/profit per service, payment status, top employees and
   * hotels, and client analytics. When `companyId` is given the report is
   * scoped to that single agency; otherwise it covers the whole platform.
   *
   * Money conversion mirrors the web app: an amount in its source currency
   * is pivoted through USD â€” `value = amount / rates[from] * rates[to]` â€”
   * with a 1:1 fallback so a missing rate never zeroes money we do hold.
   */
  static async createCompany({ name, logoText = '', adminName = '', adminEmail, adminPassword }) {
    const existingAdmin = await Employee.findOne({ email: adminEmail.toLowerCase() })
      .collation({ locale: 'en', strength: 2 })
      .select('_id')
      .lean();
    if (existingAdmin) {
      throw new ConflictError('An account with this email already exists');
    }

    const now = new Date().toISOString();
    const company = await Company.create({
      name,
      logoText,
      active: true,
      createdAt: now,
      updatedAt: now,
    });

    try {
      const user = await AuthService.registerUser(
        adminEmail,
        adminPassword,
        adminName,
        'admin',
        company._id,
      );
      return { company, admin: user };
    } catch (err) {
      // Roll the orphan company back when the admin account can't be made.
      await Company.deleteOne({ _id: company._id });
      throw err;
    }
  }

  /** Updates branding/active for one company (whitelisted fields). */
  static async updateCompany(companyId, updates) {
    const patch = {};
    if (updates.name !== undefined) patch.name = String(updates.name).trim();
    if (updates.logoText !== undefined) patch.logoText = String(updates.logoText).trim();
    if (updates.logoUrl !== undefined) patch.logoUrl = String(updates.logoUrl).trim();
    if (updates.active !== undefined) patch.active = Boolean(updates.active);
    patch.updatedAt = new Date().toISOString();

    const company = await Company.findByIdAndUpdate(companyId, patch, { new: true, runValidators: true });
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }
    return company;
  }

  /**
   * Lists every company together with its current subscription (if any) and
   * a computed status. Priority order: 'cancelled' (manually ended), then
   * 'suspended' (manually paused), then 'expired' (lapsed), 'active' (expiry
   * in the future) and 'none' (no subscription). `daysLeft` is the whole days
   * until expiry (negative when lapsed). Also carries the company's `active`
   * flag so the panel can distinguish a disabled tenant from a lapsed
   * subscription.
   */
}

export default CompanyWorkflows;
