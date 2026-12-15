import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/**
 * A SilverTours staff member. The `employees` collection is BOTH the staff
 * directory AND the login-account store: auth is MongoDB-backed (passwords
 * hashed with bcrypt) and JWT sessions are tracked in `authsessions`.
 *
 * One employee = one person = one record. An employee who can sign in carries
 * `passwordHash` + `role` + `active`; directory-only staff (no access) simply
 * lack `passwordHash`. Emails are unique and double as the login identifier.
 */
const employeeSchema = new Schema({
  /** Tenant scope — staff directories are private per company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  fullName: { type: String, required: true },
  position: { type: String },
  phone: { type: String },
  /** Country code for phone normalization (e.g. "+20"). */
  defaultCountryCode: { type: String },
  /** Login email. Unique across every tenant. Normalized (Unicode NFC +
   *  lowercase + trim) by a schema setter on every write path. The unique
   *  index itself is declared explicitly in data-foundation/ensureIndexes.js
   *  as a case/accent-insensitive collated index — the hard guard that also
   *  defeats casing/encoding twins from raw writes that bypass this setter. */
  email: {
    type: String,
    required: true,
    set: (value) =>
      (typeof value === 'string' ? value : String(value))
        .normalize('NFC')
        .toLowerCase()
        .trim(),
  },
  /** bcrypt hash; present only when the employee has a login account. */
  passwordHash: { type: String },
  /** Incremented whenever all existing login sessions must become invalid. */
  sessionVersion: { type: Number, default: 0, min: 0 },
  /** Login role (admin | staff). Directory-only employees have no role; new
   *  records default to `staff` (fail-closed) so staff never inherit the
   *  admin role implicitly. */
  role: { type: String, default: 'staff' },
  /** Deactivated accounts cannot sign in but keep their history. */
  active: { type: Boolean, default: true },
  notes: { type: String },
  /** Hidden from new bookings but keeps their history. */
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(employeeSchema);

export default model('Employee', employeeSchema);
