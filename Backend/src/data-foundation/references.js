import Booking from '../modules/bookings/models/Booking.js';
import Transfer from '../modules/transfers/models/Transfer.js';
import Car from '../modules/cars/models/Car.js';
import Provider from '../modules/providers/models/Provider.js';
import Excursion from '../modules/excursions/models/Excursion.js';
import Airline from '../modules/airlines/models/Airline.js';
import Flight from '../modules/flights/models/Flight.js';
import Client from '../modules/clients/models/Client.js';
import Hotel from '../modules/hotels/models/Hotel.js';
import Employee from '../modules/employees/models/Employee.js';
import Notification from '../modules/notifications/models/Notification.js';
import City from '../modules/cities/models/City.js';
import EmailTemplate from '../modules/email/models/EmailTemplate.js';

/**
 * Referential-integrity map used by DELETE endpoints: before a document is
 * hard-deleted, every referencing collection is checked. When any record still
 * points at the document, the delete is refused and the caller is invited to
 * archive instead (matching the frontend's archive-not-delete convention).
 *
 * `path` supports dot notation for nested reference fields
 * (e.g. `complimentaryPickup.carId`).
 */
export const REFERENCE_MAP = {
  clients: {
    model: Client,
    refs: [
      { model: Booking, path: 'clientId' },
      { model: Transfer, path: 'clientId' },
      { model: Excursion, path: 'clientId' },
      { model: Flight, path: 'clientId' },
    ],
  },
  cars: {
    model: Car,
    refs: [
      { model: Transfer, path: 'carId' },
      { model: Booking, path: 'complimentaryPickup.carId' },
    ],
  },
  providers: {
    model: Provider,
    refs: [{ model: Excursion, path: 'providerId' }],
  },
  airlines: {
    model: Airline,
    refs: [{ model: Flight, path: 'airlineId' }],
  },
  hotels: {
    model: Hotel,
    refs: [{ model: Booking, path: 'hotelId' }],
  },
  employees: {
    model: Employee,
    refs: [
      { model: Booking, path: 'bookedById' },
      { model: Booking, path: 'secondEmployeeId' },
      { model: Excursion, path: 'bookedById' },
      { model: Excursion, path: 'secondEmployeeId' },
      { model: Flight, path: 'bookedById' },
      { model: Flight, path: 'secondEmployeeId' },
      { model: Transfer, path: 'driverEmployeeId' },
      { model: Car, path: 'driverEmployeeId' },
      { model: Notification, path: 'userId' },
    ],
  },
  bookings: {
    model: Booking,
    refs: [
      { model: Transfer, path: 'linkedBookingId' },
      { model: Excursion, path: 'linkedBookingId' },
      { model: Flight, path: 'linkedBookingId' },
    ],
  },
  transfers: {
    model: Transfer,
    refs: [
      { model: Booking, path: 'complimentaryPickup.transferId' },
    ],
  },
  excursions: { model: Excursion, refs: [] },
  flights: { model: Flight, refs: [] },
  cities: { model: City, refs: [] },
  email_templates: { model: EmailTemplate, refs: [] },
};

export const COLLECTION_NAMES = Object.keys(REFERENCE_MAP);

/**
 * Counts how many documents in referencing collections still point at `id`.
 * When `companyId` is given, only references within that tenant count.
 * Resolves to `null` when nothing references the id, or an object mapping
 * collection name -> count.
 */
export async function findReferences(collection, id, companyId = null) {
  const entry = REFERENCE_MAP[collection];
  if (!entry || entry.refs.length === 0) return null;

  const counts = {};
  for (const ref of entry.refs) {
    const filter = { [ref.path]: id };
    if (companyId) filter.companyId = companyId;
    const count = await ref.model.countDocuments(filter);
    if (count > 0) {
      const name = ref.model.modelName.toLowerCase() + 's';
      counts[name] = (counts[name] || 0) + count;
    }
  }
  return Object.keys(counts).length > 0 ? counts : null;
}
