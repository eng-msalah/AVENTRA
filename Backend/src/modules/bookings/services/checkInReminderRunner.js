import { logger } from '../../../utils/logger.js';
import Booking from '../models/Booking.js';
import Notification from '../../notifications/models/Notification.js';
import { normalizeCheckIn } from '../../../utils/dateNormalize.js';
import { toYmd } from './checkInReminderDates.js';
import { processSingleBooking } from './checkInReminderProcessor.js';

export async function runCheckInReminders() {
  logger.info('[reminders] Running check-in reminders — exact 2-day window');

  const now = new Date();
  const today = toYmd(now);

  // ── Reset reminderSent on ALL bookings with past check-in dates ──
  // Bookings where reminderSent=true but the check-in has already passed
  // are orphaned — the cron won't re-process them, and no notifications
  // exist to clean up. Reset so they don't block future re-processing
  // if the check-in date is ever moved back into the window. Past-dated
  // NOTIFICATIONS are deliberately never auto-deleted — they stay visible
  // in the bell so the user can remove them manually.
  const pastBookings = await Booking.find({
    reminderSent: true,
    archived: { $ne: true },
    checkIn: { $exists: true, $ne: null },
  }).lean();

  const pastToReset = pastBookings
    .filter((b) => {
      const normalized = normalizeCheckIn(b.checkIn);
      return normalized && normalized < today;
    })
    .map((b) => b._id);

  if (pastToReset.length > 0) {
    await Booking.updateMany(
      { _id: { $in: pastToReset } },
      { $set: { reminderSent: false, updatedAt: now.toISOString() } },
      { runValidators: true },
    );
    logger.info(`[reminders] Reset reminderSent on ${pastToReset.length} booking(s) with past check-in`);
  }

  // ── Cleanup orphaned-booking notifications ──
  // Notifications whose bookingId references a booking that no longer exists
  // are stale (the booking was deleted, so the card can never be resolved).
  // Archived-booking reminders are NOT removed — past reminders stay visible
  // until the user deletes them manually.
  const notifBookingIds = await Notification.distinct('bookingId');
  if (notifBookingIds.length > 0) {
    const existingBookings = await Booking.find({ _id: { $in: notifBookingIds } })
      .select('_id')
      .lean();
    const existingIds = new Set(existingBookings.map((b) => String(b._id)));

    const orphanedBookingIds = notifBookingIds.filter((id) => !existingIds.has(String(id)));

    if (orphanedBookingIds.length > 0) {
      const del = await Notification.deleteMany({ bookingId: { $in: orphanedBookingIds } });
      logger.info(`[reminders] Cleaned ${del.deletedCount} notification(s) for deleted bookings`);
    }
  }

  // Fetch all un-reminded, non-archived bookings with a valid checkIn.
  // The exact 2-day window is enforced inside processSingleBooking (which
  // normalizes the checkIn date first), so we don't filter by date range
  // here — the raw Booking.checkIn field can be in mixed formats
  // (DD/MM/YYYY, YYYY-MM-DD).
  const candidates = await Booking.find({
    archived: { $ne: true },
    checkIn: { $exists: true, $ne: null },
    $or: [
      { reminderSent: { $exists: false } },
      { reminderSent: false },
    ],
  }).lean();

  // Filter to those with a parseable checkIn date
  const bookings = candidates.filter((b) => {
    const normalized = normalizeCheckIn(b.checkIn);
    if (!normalized) {
      logger.info(`[reminders] SKIP booking ${b.bookingNumber || b._id}: unparseable checkIn=${JSON.stringify(b.checkIn)}`);
    }
    return !!normalized;
  });

  if (bookings.length === 0) {
    logger.info(`[reminders] No bookings found (${candidates.length} total candidates checked)`);
    return;
  }

  logger.info(`[reminders] Found ${bookings.length} booking(s) to remind`);

  let created = 0;
  for (const booking of bookings) {
    try {
      const didCreate = await processSingleBooking(booking);
      if (didCreate) created++;
    } catch (err) {
      logger.error(
        { err },
        `[reminders] Error processing booking ${booking.bookingNumber || booking._id}`,
      );
    }
  }

  logger.info(`[reminders] Done — created ${created} notification(s) out of ${candidates.length} candidate(s), ${bookings.length} with valid checkIn`);
}
