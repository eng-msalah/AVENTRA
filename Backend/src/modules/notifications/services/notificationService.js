import Notification from '../models/Notification.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { refreshNotificationContacts } from './notificationSerialize.js';

/**
 * Notification data operations.
 *
 * Extracted from `routes/notifications.js`; owns the Mongo queries and the
 * tenant/role scoping so route handlers only perform transport and push
 * coordination. Behaviour is unchanged from the original inline queries.
 *
 * Scoping rules (preserved):
 *   - Admins read/write any notification within THEIR COMPANY.
 *   - Non-admins read/write only their own (`userId`).
 *   - Missing company scope fails closed (matches nothing).
 */

/** Tenant filter for admin reads; fail-closed when no company scope. */
function companyFilter(companyId) {
  return companyId && isObjectIdHex(companyId)
    ? { companyId: toObjectId(companyId) }
    : { _id: { $exists: false } };
}

export class NotificationService {
  /**
   * Current user's notifications, newest-first, with populated refs and live
   * contact resolution. Returns the unread count and total-in-DB for the
   * caller's logging.
   */
  static async listNotifications({ userId, role, companyId, limit, unreadOnly }) {
    const isAdmin = role === 'admin';
    const filter = isAdmin ? companyFilter(companyId) : { userId };
    if (unreadOnly) {
      filter.read = false;
    }

    const notifications = await Notification.find(filter)
      .populate('bookingId', 'bookingNumber clientName hotelName hotelBookingNo bookedBy checkIn checkOut rooms guests bookedById companyId totalAmount totalCurrency amountPaid')
      .populate('clientId', 'fullName phone defaultCountryCode')
      .populate('hotelId', 'hotelName city')
      .sort({ checkIn: -1 })
      .limit(limit)
      .lean();

    await refreshNotificationContacts(notifications);

    const unreadCount = await Notification.countDocuments({ ...filter, read: false });
    const totalInDb = await Notification.countDocuments(
      isAdmin && companyId ? { companyId: toObjectId(companyId) } : {},
    );

    return { notifications, unreadCount, totalInDb };
  }

  /** Lightweight unread count for the bell badge. */
  static async countUnread({ userId, role, companyId }) {
    const filter = role === 'admin' ? companyFilter(companyId) : { userId };
    return Notification.countDocuments({ ...filter, read: false });
  }

  /** Marks every currently-unread notification (in scope) as read. */
  static async markAllRead({ userId, role, companyId }) {
    const isAdmin = role === 'admin';
    const now = new Date();
    const filter = isAdmin
      ? { ...companyFilter(companyId), read: false }
      : { userId, read: false };

    await Notification.updateMany(filter, { $set: { read: true, updatedAt: now } }, { runValidators: true });
  }

  /**
   * Marks a single notification as read and returns it in the same populated +
   * contact-resolved shape as listNotifications. Returns `null` when not found
   * or out of scope.
   */
  static async markOneRead({ id, userId, role, companyId }) {
    const isAdmin = role === 'admin';
    if (!isObjectIdHex(id)) {
      return { invalid: true, notification: null };
    }

    // Admins can mark any in-company notification as read; non-admins only their own.
    const filter = isAdmin
      ? { _id: id, ...companyFilter(companyId) }
      : { _id: id, userId };
    const updated = await Notification.findOneAndUpdate(
      filter,
      { $set: { read: true, updatedAt: new Date() } },
      { new: true, runValidators: true },
    );

    if (!updated) {
      return { invalid: false, notification: null };
    }

    // Return the same populated + live-resolution shape as GET /api/notifications
    // so the bell store replaces entries without losing current WhatsApp contact
    // fields or the populated booking refs.
    const notification = await Notification.findById(updated._id)
      .populate('bookingId', 'bookingNumber clientName hotelName hotelBookingNo bookedBy checkIn checkOut rooms guests bookedById companyId totalAmount totalCurrency amountPaid')
      .populate('clientId', 'fullName phone defaultCountryCode')
      .populate('hotelId', 'hotelName city')
      .lean();
    await refreshNotificationContacts([notification]);

    return { invalid: false, notification };
  }

  /** Unread count scoped to the user's own notifications (post-mutation badge). */
  static async countOwnUnread(userId) {
    return Notification.countDocuments({ userId, read: false });
  }

  /**
   * Deletes reminders whose check-in date is strictly before today. Future and
   * same-day reminders are untouched; rows without a checkIn never match.
   */
  static async clearPast({ userId, role, companyId }) {
    const isAdmin = role === 'admin';
    const today = new Date().toISOString().slice(0, 10);
    const filter = {
      ...(isAdmin ? companyFilter(companyId) : { userId }),
      checkIn: { $exists: true, $ne: null, $lt: today },
    };
    const result = await Notification.deleteMany(filter);
    return { deletedCount: result.deletedCount };
  }

  /**
   * Deletes a single notification (real DB delete). Returns the removed row's
   * `checkIn` for logging, or `null` when not found / out of scope / malformed.
   */
  static async deleteOne({ id, userId, role, companyId }) {
    const isAdmin = role === 'admin';
    if (!isObjectIdHex(id)) {
      return { invalid: true, notif: null };
    }

    // Admins can target any in-company notification; non-admins only their own.
    const filter = isAdmin
      ? { _id: id, ...companyFilter(companyId) }
      : { _id: id, userId };
    const notif = await Notification.findOne(filter).lean();
    if (!notif) {
      return { invalid: false, notif: null };
    }

    await Notification.deleteOne({ _id: notif._id });
    return { invalid: false, notif };
  }
}

export default NotificationService;
