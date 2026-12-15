import { logger } from '../../../utils/logger.js';
import { syncNotificationsForBooking } from '../../notifications/services/notificationSync.js';

/** Keep existing booking notification snapshots current after booking edits. */
export async function processSingleBooking(booking) {
  try {
    await syncNotificationsForBooking(booking._id);
  } catch (err) {
    logger.error({ err }, `[notifications] Snapshot refresh failed for ${booking.bookingNumber || booking._id}`);
  }
  return false;
}
