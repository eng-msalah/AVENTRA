import Employee from '../../employees/models/Employee.js';
import { isObjectIdHex } from '../../../database/helpers.js';

/**
 * Resolve the SINGLE recipient id for a booking reminder.
 *
 * ONE notification is created per booking per company (unique index
 * companyId+bookingId+type), so exactly one target user is resolved — a
 * different number of admins must never multiply the reminder rows shown in the
 * bell.
 *
 * 1. Look up the Employee who made the booking (via bookedById).
 * 2. If that Employee has credentials (`passwordHash`) and is active, they get
 *    the reminder.
 * 3. Otherwise, fall back to the FIRST admin account OF THE BOOKING'S COMPANY
 *    (never across tenants).
 */
async function resolveTargetUserIds(booking, employee) {
  // Use the pre-fetched employee (from processSingleBooking's single lookup)
  // to avoid a redundant DB query. Falls back to a fresh lookup if not provided.
  if (!employee && booking.bookedById && isObjectIdHex(booking.bookedById)) {
    const empFilter = { _id: booking.bookedById };
    // Never resolve an employee that belongs to a DIFFERENT company — that
    // would leak the reminder/WhatsApp to another agency.
    if (booking.companyId) empFilter.companyId = booking.companyId;
    employee = await Employee.findOne(empFilter).lean();
  }
  if (employee && employee.passwordHash && employee.active !== false) {
    return [employee._id.toString()];
  }

  // Fallback — the first admin account within the booking's company only.
  const adminFilter = { role: 'admin', active: { $ne: false }, passwordHash: { $exists: true } };
  if (booking.companyId) {
    adminFilter.companyId = booking.companyId;
  } else {
    // Legacy booking without a tenant scope — fail closed (notify nobody)
    // rather than leaking the reminder into every company.
    return [];
  }
  const admin = await Employee.findOne(adminFilter).select('_id').lean();

  return admin ? [admin._id.toString()] : [];
}

export { resolveTargetUserIds };
