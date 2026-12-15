import Notification from '../models/Notification.js';
import { logger } from '../../../utils/logger.js';
import Booking from '../../bookings/models/Booking.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { normalizeCheckIn } from '../../../utils/dateNormalize.js';
import { refreshNotificationContacts } from './notificationSerialize.js';
import { buildRecordCreatedNotification } from './recordCreatedNotification.js';
import { notifyUser, pushUnreadCount, pushUnreadCountToAdmins } from '../../../realtime/ws.js';

/**
 * Persist relationship-derived WhatsApp contacts back onto Notification docs.
 *
 * Notification documents carry phone/whatsapp snapshot strings so legacy and
 * offline consumers keep working, but the numbers must never go stale: every
 * time an employee or agency phone changes, the stored snapshot fields are
 * re-derived from the LIVE relationships (booking → bookedById employee,
 * booking.companyId → settings.agency) and written back to the DB.
 */

const CONTACT_FIELDS = [
  'employeePhone',
  'employeeCountryCode',
  'whatsappLink',
  'agencyPhone',
  'agencyCountryCode',
  'agencyWhatsappLink',
];

/**
 * Given notifications already fetched with `bookingId` populated, recompute
 * the live contacts and persist the snapshot fields back to Mongo.
 */
async function persistLiveContacts(notifs) {
  if (!notifs.length) return;
  await refreshNotificationContacts(notifs);
  const ops = [];
  for (const n of notifs) {
    const set = { updatedAt: new Date() };
    for (const f of CONTACT_FIELDS) set[f] = n[f] ?? null;
    ops.push({ updateOne: { filter: { _id: n._id }, update: { $set: set } } });
  }
  if (ops.length) {
    await Notification.bulkWrite(ops, { ordered: false });
    const changedIds = ops.map((op) => op.updateOne.filter._id);
    const updated = await Notification.find({ _id: { $in: changedIds } })
      .populate('bookingId', BOOKING_POPULATE)
      .populate('clientId', 'fullName phone defaultCountryCode')
      .populate('hotelId', 'hotelName city')
      .lean();
    await refreshNotificationContacts(updated);
    for (const n of updated) {
      try {
        notifyUser(String(n.userId), n);
        const companyId = n.companyId ? String(n.companyId) : null;
        if (companyId) {
          // keep admins in sync too (same contract as pushNotification)
          const { broadcastToCompanyAdmins } = await import('../../../realtime/ws.js');
          broadcastToCompanyAdmins(companyId, JSON.stringify({ type: 'notification', payload: n }));
          await pushUnreadCountToAdmins(companyId);
        }
        const unreadCount = await Notification.countDocuments({ userId: n.userId, read: false });
        await pushUnreadCount(String(n.userId), unreadCount);
      } catch {
        // realtime delivery is best-effort; DB snapshot already updated
      }
    }
  }
}

const BOOKING_POPULATE =
  'bookingNumber clientName hotelName hotelBookingNo bookedBy checkIn checkOut rooms guests bookedById companyId clientId hotelId totalAmount totalCurrency amountPaid';

/**
 * Refresh the denormalized snapshot + contact fields on existing notifications
 * IN PLACE (bulkWrite $set, never inserts). This is what keeps a bell card
 * current when its booking is edited — the unique index
 * (companyId+bookingId+type) already makes duplicate rows impossible, so the
 * only remaining stale data would be the snapshotted display fields.
 */
async function persistBookingSnapshot(notifs) {
  if (!notifs.length) return;
  const originals = notifs.map((n) => {
    const orig = { _id: n._id };
    for (const f of CONTACT_FIELDS) orig[f] = n[f] ?? null;
    if (n.bookingId && typeof n.bookingId === 'object') {
      orig.clientName = n.clientName || null;
      orig.hotelName = n.hotelName || null;
      orig.checkIn = n.checkIn || null;
      orig.bookingNumber = n.bookingNumber || null;
      orig.clientId = n.clientId || null;
      orig.hotelId = n.hotelId || null;
      orig.recordNumber = n.recordNumber || null;
      orig.scheduledDate = n.scheduledDate || null;
      orig.title = n.title || null;
      orig.body = n.body || null;
    }
    return orig;
  });
  await refreshNotificationContacts(notifs);
  const ops = [];
  for (let i = 0; i < notifs.length; i++) {
    const n = notifs[i];
    const orig = originals[i];
    const booking = n.bookingId && typeof n.bookingId === 'object' ? n.bookingId : null;
    const set = {};
    for (const f of CONTACT_FIELDS) {
      const val = n[f] ?? null;
      if ((orig[f] ?? null) !== val) set[f] = val;
    }
    if (booking) {
      if (booking.clientName || n.clientName) {
        const val = booking.clientName || n.clientName || null;
        if ((orig.clientName ?? null) !== val) set.clientName = val;
      }
      if (booking.hotelName || n.hotelName) {
        const val = booking.hotelName || n.hotelName || null;
        if ((orig.hotelName ?? null) !== val) set.hotelName = val;
      }
      if (booking.checkIn) {
        const val = normalizeCheckIn(booking.checkIn) || n.checkIn || null;
        if ((orig.checkIn ?? null) !== val) set.checkIn = val;
      }
      if (booking.bookingNumber || n.bookingNumber) {
        const val = booking.bookingNumber || n.bookingNumber || null;
        if ((orig.bookingNumber ?? null) !== val) set.bookingNumber = val;
      }
      if (booking.clientId) {
        const val = booking.clientId;
        if (String(orig.clientId ?? '') !== String(val)) set.clientId = val;
      }
      if (booking.hotelId) {
        const val = booking.hotelId;
        if (String(orig.hotelId ?? '') !== String(val)) set.hotelId = val;
      }
      if (n.recordType === 'bookings' || n.type === 'booking_created') {
        const built = buildRecordCreatedNotification('bookings', booking, String(n.userId || ''));
        const nextRecordNumber = built.recordNumber || null;
        const nextScheduledDate = built.scheduledDate || null;
        const nextTitle = built.title || null;
        const nextBody = built.body || null;
        if ((orig.recordNumber ?? null) !== nextRecordNumber) set.recordNumber = nextRecordNumber;
        if ((orig.scheduledDate ?? null) !== nextScheduledDate) set.scheduledDate = nextScheduledDate;
        if ((orig.title ?? null) !== nextTitle) set.title = nextTitle;
        if ((orig.body ?? null) !== nextBody) set.body = nextBody;
      }
    }
    // Only stamp updatedAt when the refresh actually changed something, so
    // untouched notifications don't churn / reorder on every state sync.
    if (Object.keys(set).length > 0) {
      set.updatedAt = new Date();
      ops.push({ updateOne: { filter: { _id: n._id }, update: { $set: set } } });
    }
  }
  if (ops.length) {
    await Notification.bulkWrite(ops, { ordered: false });
  }
}

/**
 * Refresh the snapshot + contact fields on every existing notification for a
 * single booking. Fired whenever that booking is saved (CRUD afterSave →
 * processSingleBooking) so an edited booking's cards immediately show the new
 * client/hotel/check-in data instead of going stale.
 */
export async function syncNotificationsForBooking(bookingId) {
  const id = bookingId && isObjectIdHex(String(bookingId)) ? toObjectId(String(bookingId)) : null;
  if (!id) return;
  const notifs = await Notification.find({ bookingId: id })
    .populate('bookingId', BOOKING_POPULATE)
    .lean();
  if (notifs.length) {
    await persistBookingSnapshot(notifs);
    logger.info(`[notif-sync] booking ${bookingId}: refreshed ${notifs.length} notification(s) in place`);
  }
}

/**
 * Refresh the snapshot + contact fields on ALL of a company's notifications.
 * Fired by POST /api/state after the whole bookings slice is rewritten so
 * every bell card in the tenant reflects the current booking data.
 */
export async function syncNotificationsForCompany(companyId) {
  const cid = companyId && isObjectIdHex(String(companyId)) ? toObjectId(String(companyId)) : null;
  if (!cid) return;
  const notifs = await Notification.find({ companyId: cid })
    .populate('bookingId', BOOKING_POPULATE)
    .lean();
  if (notifs.length) {
    await persistBookingSnapshot(notifs);
    logger.info(`[notif-sync] company ${companyId}: refreshed ${notifs.length} notification(s) in place`);
  }
}

/**
 * Refresh stored notification contacts for every reminder whose booking was
 * booked by `employeeId` (i.e. the employee whose phone/country code changed).
 */
export async function syncNotificationsForEmployee(employeeId) {
  if (!employeeId || !isObjectIdHex(String(employeeId))) return;
  const bookings = await Booking.find({ bookedById: toObjectId(String(employeeId)) }).select('_id').lean();
  if (!bookings.length) return;
  const bookingIds = bookings.map((b) => b._id);
  const notifs = await Notification.find({ bookingId: { $in: bookingIds } })
    .populate('bookingId', BOOKING_POPULATE)
    .lean();
  if (notifs.length) {
    await persistLiveContacts(notifs);
    logger.info(`[notif-sync] employee ${employeeId}: refreshed ${notifs.length} notification(s)`);
  }
}

/**
 * Refresh stored notification contacts for ALL of a company's notifications
 * (agency phone/whatsapp/country-code changed in settings.agency).
 */
export async function syncNotificationsForAgency(companyId) {
  const cid = companyId && isObjectIdHex(String(companyId)) ? toObjectId(String(companyId)) : null;
  if (!cid) return;
  const notifs = await Notification.find({ companyId: cid })
    .populate('bookingId', BOOKING_POPULATE)
    .lean();
  if (notifs.length) {
    await persistLiveContacts(notifs);
    logger.info(`[notif-sync] agency ${companyId}: refreshed ${notifs.length} notification(s)`);
  }
}

/**
 * True when the incoming `agency` object changes any contact field compared to
 * what's currently stored — used to decide whether stored notifications need
 * refreshing after a settings save.
 */
export function agencyContactsChanged(incomingAgency, storedAgency) {
  const cur = storedAgency || {};
  const next = incomingAgency || {};
  return (
    (next.whatsapp ?? null) !== (cur.whatsapp ?? null) ||
    (next.phone ?? null) !== (cur.phone ?? null) ||
    (next.defaultCountryCode ?? null) !== (cur.defaultCountryCode ?? null)
  );
}

