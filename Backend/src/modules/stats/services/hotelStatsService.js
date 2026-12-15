import Hotel from '../../hotels/models/Hotel.js';
import { NotFoundError } from '../../../errors/AppError.js';
import { ownershipContext } from '../../../http/middleware/ownership.js';
import { buildBookingStats } from './bookingStats.js';
import { tenantBookings, tenantFilter } from './bookingStatsScope.js';

/**
 * Aggregates booking statistics for one hotel (directory record).
 *
 * A booking is linked to the hotel when it references it via `hotelId`
 * (authoritative) or carries the same `hotelName` snapshot (legacy fallback —
 * the same rule the frontend card grid uses to count a hotel's bookings).
 *
 * Amounts are returned grouped by their original currency
 * (`revenueByCurrency`/`paidByCurrency`); converting them to the base currency
 * happens on the client with the live exchange rates the app already holds.
 */

function isLinked(hotel, b) {
  const hotelId = String(hotel._id);
  return (
    (b.hotelId && String(b.hotelId) === hotelId) ||
    (b.hotelName && b.hotelName.toLowerCase() === hotel.hotelName.toLowerCase())
  );
}

export class HotelStatsService {
  static async getHotelStatsForAuth(hotelId, auth, { range = 'monthly' } = {}) {
    const companyId = auth?.companyId || null;
    const hotel = await this.getHotel(hotelId, companyId);
    const context = await ownershipContext({ auth });
    const stats = await this.getStatsForHotel(hotel, {
      range,
      ownerEmployeeId: context.isAdmin ? null : context.employeeId,
      companyId,
    });
    return { hotel, stats };
  }

  /**
   * Stats for one hotel.
   * @param {string} hotelId
   * @param {{ range?: 'monthly' | 'weekly' | 'daily' | 'yearly',
   *           ownerEmployeeId?: string | null,
   *           companyId?: string | null }} [options]
   *   `companyId` scopes BOTH the hotel lookup and the booking pool to one
   *   tenant (fail-closed when missing). When `ownerEmployeeId` is set
   *   (salesperson requests), only bookings whose `bookedById` equals that
   *   employee id are counted — fail-closed, legacy bookings without an owner
   *   stay invisible to salespersons.
   */
  static async getStats(hotelId, { range = 'monthly', ownerEmployeeId = null, companyId = null } = {}) {
    const hotel = await this.getHotel(hotelId, companyId);
    return this.getStatsForHotel(hotel, { range, ownerEmployeeId, companyId });
  }

  static async getHotel(hotelId, companyId = null) {
    if (!hotelId) throw new NotFoundError('Hotel');
    const hotel = await Hotel.findOne({ _id: hotelId, ...tenantFilter(companyId) });
    if (!hotel) throw new NotFoundError('Hotel', hotelId);
    return hotel;
  }

  static async getStatsForHotel(hotel, { range = 'monthly', ownerEmployeeId = null, companyId = null } = {}) {
    const bookings = await tenantBookings(companyId);
    const linked = bookings.filter(
      (b) =>
        isLinked(hotel, b) &&
        (!ownerEmployeeId || String(b.bookedById || '') === ownerEmployeeId),
    );

    return buildBookingStats(linked, range, [
      'bookingNumber',
      'clientName',
      'checkIn',
      'checkOut',
      'totalAmount',
      'totalCurrency',
      'amountPaid',
    ]);
  }
}

export default HotelStatsService;
