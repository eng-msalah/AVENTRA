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

export function addDuration(dateIso, period, quantity = 1) {
  const q = Math.max(1, Math.floor(Number(quantity) || 1));
  const d = new Date(dateIso);
  if (period === 'week') {
    d.setDate(d.getDate() + 7 * q);
  } else if (period === 'month') {
    d.setMonth(d.getMonth() + q);
  } else if (period === 'year') {
    d.setFullYear(d.getFullYear() + q);
  }
  return d.toISOString();
}

/**
 * Normalizes an expiry value to ISO. Accepts a full ISO datetime or a plain
 * `YYYY-MM-DD` date â€” a date-only input means "valid through that day" and is
 * pinned to local end-of-day. Returns null when unparseable.
 */
export function normalizeExpiryInput(value) {
  const s = String(value || '').trim();
  if (!s) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s)
    ? new Date(`${s}T23:59:59.999`)
    : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Maps the panel's 3-state choice to the model's manual `state` value. */
export function editsStateToManual(state) {
  if (state === 'suspended') return 'suspended';
  if (state === 'cancelled') return 'cancelled';
  return '';
}

/**
 * Total bytes used by a directory tree (files only). Used for reporting how
 * much uploaded storage is freed when a tenant is wiped.
 */
export function directorySize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += directorySize(full);
    } else if (entry.isFile()) {
      try {
        total += fs.statSync(full).size;
      } catch {
        // ignore transient stat failures
      }
    }
  }
  return total;
}

