import { logger } from '../../../utils/logger.js';
import Booking from '../models/Booking.js';
import Employee from '../../employees/models/Employee.js';
import Notification from '../../notifications/models/Notification.js';
import Settings from '../../settings/models/Settings.js';
import { normalizeCheckIn } from '../../../utils/dateNormalize.js';
import { isObjectIdHex } from '../../../database/helpers.js';
import { buildWhatsAppLink } from '../../../utils/whatsAppLink.js';
import { buildReminderMessage } from '../../../utils/reminderMessage.js';
import {
  buildReminderFromTemplate,
  loadReminderTemplatesByCompany,
} from '../../notifications/services/reminderTemplate.js';

/**
 * Run one-time notification data maintenance during startup.
 *
 * On first boot after deploy, cleans up stale notifications (wrong userIds
 * from a previous version) and resets reminderSent so the cron re-processes
 * all bookings with the corrected logic.
 */
export async function startCheckInReminderCron() {
  // ── One-time: normalize checkIn strings on existing notifications ──
  // Older code stored raw booking.checkIn (e.g. "22/08/2026") which breaks
  // lexicographic sort. Normalize any non-YYYY-MM-DD values in bulk.
  const allNotifs = await Notification.find({ checkIn: { $exists: true, $ne: null } })
    .select('_id checkIn')
    .lean();
  const bulkOps = [];
  for (const n of allNotifs) {
    const norm = normalizeCheckIn(n.checkIn);
    if (norm && norm !== n.checkIn) {
      bulkOps.push({ updateOne: { filter: { _id: n._id }, update: { $set: { checkIn: norm } } } });
    }
  }
  if (bulkOps.length > 0) {
    await Notification.bulkWrite(bulkOps, { ordered: false });
    logger.info(`[reminders] Normalized checkIn on ${bulkOps.length} existing notification(s)`);
  }

  // ── Backfill employeePhone + rebuild whatsappLink on all notifications ──
  // Existing notifications may have: (a) no employeePhone at all, or
  // (b) a whatsappLink built without the country code. Rebuild all of them.
  const notifsToFix = await Notification.find({
    bookingId: { $ne: null },
    $or: [
      { employeePhone: { $exists: false } },
      { employeePhone: null },
      { whatsappLink: null },
    ],
  }).lean();

  if (notifsToFix.length > 0) {
    const bookingIds = [...new Set(notifsToFix.map((n) => String(n.bookingId)))];
    const bookings = await Booking.find({ _id: { $in: bookingIds } })
      .select('_id companyId bookedById bookedBy bookingNumber hotelBookingNo rooms guests checkOut totalAmount totalCurrency amountPaid')
      .lean();
    const empIds = [...new Set(bookings.filter((b) => b.bookedById).map((b) => b.bookedById))];
    const employees = await Employee.find({ _id: { $in: empIds } })
      .select('_id companyId phone defaultCountryCode')
      .lean();
    const empPhoneMap = new Map(employees.map((e) => [String(e._id), e.phone || null]));
    const empCountryMap = new Map(employees.map((e) => [String(e._id), e.defaultCountryCode || null]));
    const empCompanyMap = new Map(employees.map((e) => [String(e._id), e.companyId || null]));

    // Agency contact per company (settings.agency) for the employee-less fallback.
    const companyIds = [...new Set(bookings.map((b) => b.companyId).filter(Boolean))];
    const agencySettings = companyIds.length
      ? await Settings.find({ companyId: { $in: companyIds } }).lean()
      : [];
    const agencyMap = new Map();
    for (const s of agencySettings) {
      const ag = s.agency || null;
      agencyMap.set(String(s.companyId), {
        phone: ag?.whatsapp || ag?.phone || null,
        countryCode: ag?.defaultCountryCode || null,
      });
    }

    // Company reminder templates — rebuild links through the editable template
    // when one is saved (falls back next to the built-in default otherwise).
    const reminderMap = await loadReminderTemplatesByCompany(companyIds);

    const phoneOps = [];
    for (const n of notifsToFix) {
      const booking = bookings.find((b) => String(b._id) === String(n.bookingId));
      if (!booking) continue;
      // Try to resolve the booked-by employee. When `bookedById` is missing
      // or unparseable (legacy data) there is no employee — fall through and
      // let the AGENCY fallback carry the reminder.
      const employeeResolvable = !!booking.bookedById && isObjectIdHex(booking.bookedById);
      const empIdStr = String(booking.bookedById || '');
      let phone = null;
      let cc = null;
      if (employeeResolvable && empPhoneMap.has(empIdStr)) {
        // WhatsApp must target ONLY the booked-by employee of the SAME company.
        // If the employee belongs to a different company (stale reference),
        // skip — we never pull another agency's contact into this reminder.
        if (
          booking.companyId &&
          empCompanyMap.get(empIdStr) &&
          String(empCompanyMap.get(empIdStr)) !== String(booking.companyId)
        ) {
          logger.info(
            `[reminders] Skipping backfill for notification ${n._id}: booked-by employee ${empIdStr} is in a different company`,
          );
          continue;
        }
        phone = empPhoneMap.get(empIdStr) || null;
        cc = empCountryMap.get(empIdStr) || null;
      }
      const snap = {
        clientName: n.clientName || booking.clientName,
        hotelName: n.hotelName || booking.hotelName,
        checkIn: n.checkIn || booking.checkIn,
        bookingNumber: booking.bookingNumber || n.bookingNumber,
      };
      const template = reminderMap.get(String(booking.companyId));
      const renderMsg = (lang = 'en') => {
        if (template) {
          const text =
            lang === 'ar' && template.messageAr ? template.messageAr : template.message;
          const built = buildReminderFromTemplate(text, snap, booking, lang);
          if (built) return built;
        }
        return buildReminderMessage(n, booking, lang);
      };
      // Rebuild the employee link (may be null when the employee has no phone)
      // and the agency link — both are held as live relationships.
      const empMsg = renderMsg('en');
      const empLink = buildWhatsAppLink(phone, cc, empMsg);
      const agency = booking.companyId ? agencyMap.get(String(booking.companyId)) : null;
      const agPhone = agency?.phone || null;
      const agCC = agency?.countryCode || null;
      const agencyLink = buildWhatsAppLink(agPhone, agCC, renderMsg('en'));
      if (empLink || agencyLink) {
        phoneOps.push({
          updateOne: {
            filter: { _id: n._id },
            update: {
              $set: {
                employeePhone: phone,
                employeeCountryCode: cc || null,
                whatsappLink: empLink,
                agencyPhone: agPhone,
                agencyCountryCode: agCC,
                agencyWhatsappLink: agencyLink,
              },
              // Remove the obsolete client-fallback fields from earlier runs.
              $unset: { clientPhone: '', clientCountryCode: '', clientWhatsappLink: '' },
            },
          },
        });
      }
    }
    if (phoneOps.length > 0) {
      await Notification.bulkWrite(phoneOps, { ordered: false });
      logger.info(`[reminders] Backfilled employeePhone on ${phoneOps.length} existing notification(s)`);
    }
  }

  // ── Cleanup stale notifications from a previous version ──
  // Redeployments of the old two-collection model may have stored User._id as
  // the notification userId. Accounts live in `employees` now, so delete any
  // notification whose userId does not match an Employee document — the cron
  // will recreate them against the merged account ids.
  // Uses a server-side $lookup to avoid loading all Employee IDs into memory.
  const staleNotifs = await Notification.aggregate([
    { $lookup: {
        from: 'employees',
        localField: 'userId',
        foreignField: '_id',
        as: 'matchedEmployee',
    }},
    { $match: { matchedEmployee: { $size: 0 } } },
    { $project: { _id: 1, bookingId: 1 } },
  ]);
  if (staleNotifs.length > 0) {
    const staleIds = staleNotifs.map((n) => n._id);
    const staleResult = await Notification.deleteMany({ _id: { $in: staleIds } });
    logger.info(`[reminders] Cleaned up ${staleResult.deletedCount} stale notification(s) with orphaned userId`);
  }

  // Notifications referencing bookings whose check-in has already passed are
  // NEVER auto-deleted — they stay visible in the bell for manual removal.

  // Notifications are now emitted once at record creation. The legacy
  // scheduled 48-hour reminder is intentionally retired to avoid duplicates.
  return null;
}
