import Booking from '../../bookings/models/Booking.js';

export function tenantFilter(companyId = null) {
  return companyId ? { companyId } : { _id: { $exists: false } };
}

export function tenantBookings(companyId = null) {
  return Booking.find(tenantFilter(companyId)).lean();
}
