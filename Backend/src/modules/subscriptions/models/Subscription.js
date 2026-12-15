import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/**
 * A paid subscription for one tenant company (their admin login). Managed
 * exclusively from the Super Admin panel (/api/superadmin/subscriptions):
 * the superadmin subscribes an agency with a plan/price and a billing period
 * (week / month / year), which sets an expiry date, and can renew it again
 * by the same periods — extending the expiry from today when it already
 * lapsed, or from the current expiry when still valid.
 *
 * One subscription per company (the `companyId` unique index) — renewals are
 * applied in place and each one is recorded in `renewals` for an audit trail.
 */
const subscriptionSchema = new Schema({
  /** The tenant company this subscription belongs to (one per company). */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  /** Plan label, e.g. "Standard", "Pro", "Agency+". */
  plan: { type: String, default: 'Standard' },
  /** Plan price in `currency`. */
  price: { type: Number, default: 0 },
  /** ISO currency code for `price`. */
  currency: { type: String, default: 'USD' },
  /** ISO date the subscription was created. */
  subscribedAt: { type: String },
  /** ISO date the subscription expires. Renewal extends this value. */
  expiresAt: { type: String },
  /** Manual lifecycle state: '' (normal), 'suspended' or 'cancelled'. */
  state: { type: String, default: '' },
  /** Free-text notes from the superadmin (discounts, terms, contract ref). */
  notes: { type: String, default: '' },
  /** How the agency pays, e.g. "Bank transfer", "Cash", "Card". */
  paymentMethod: { type: String, default: '' },
  /** 'paid' | 'unpaid' | 'partial' — whether the current cycle is settled. */
  paymentStatus: { type: String, default: 'unpaid' },
  /** Max login accounts the tenant may hold; 0 = unlimited. */
  userLimit: { type: Number, default: 0 },
  /** Every renewal, most recent last. */
  renewals: [
    {
      /** Billing period added: 'week' | 'month' | 'year'. */
      period: { type: String },
      /** Number of periods added. */
      quantity: { type: Number, default: 1 },
      /** Previous expiry (or the missing/expired date renewals started from). */
      from: { type: String },
      /** New expiry after the renewal. */
      to: { type: String },
      /** Amount charged for this renewal, in `currency`. */
      amount: { type: Number, default: 0 },
      /** External reference (invoice #, transaction id, receipt). */
      paymentReference: { type: String, default: '' },
      /** ISO timestamp of the renewal. */
      renewedAt: { type: String },
      /** Who performed it (superadmin email). */
      by: { type: String, default: '' },
    },
  ],
  createdAt: { type: String },
  updatedAt: { type: String },
});

subscriptionSchema.index({ companyId: 1 }, { unique: true });

configureSchema(subscriptionSchema);

export default model('Subscription', subscriptionSchema);