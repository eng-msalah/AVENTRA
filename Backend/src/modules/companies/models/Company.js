import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';
import { TENANT } from '../../../config/constants.js';

/**
 * Fixed ObjectId anchoring the original "SilverTours" tenant. Kept on the
 * model for existing callers; the value itself lives in
 * `config/constants.js` (`TENANT.DEFAULT_COMPANY_ID`).
 */
export const DEFAULT_COMPANY_ID = TENANT.DEFAULT_COMPANY_ID;

/**
 * A tenant company. Every business document in the database carries a
 * `companyId` reference so multiple companies can share one MongoDB while
 * seeing fully isolated data (see http/middleware/auth.js — the signed-in
 * user's company is injected into every request as req.auth.companyId).
 *
 * Branding fields mirror the frontend's settings.agency shape ({ name,
 * logoText }) plus an optional logo image URL, so each company's name/logo
 * can be rendered across the UI, invoices, and PDF reports.
 *
 * Company records themselves are managed exclusively by the Super Admin
 * panel (/api/superadmin) — they are not part of any company-scoped state.
 */
const companySchema = new Schema({
  /** Display name used across the UI, invoices and PDF reports. */
  name: { type: String, required: true },
  /** Short initials badge shown when no logo image is configured. */
  logoText: { type: String, default: '' },
  /** Optional logo image (URL or /uploads path). */
  logoUrl: { type: String, default: '' },

  /** Deactivated companies cannot sign in and their API calls are rejected. */
  active: { type: Boolean, default: true },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(companySchema);

export default model('Company', companySchema);
