import Company from '../../companies/models/Company.js';
import Booking from '../../bookings/models/Booking.js';
import Transfer from '../../transfers/models/Transfer.js';
import Excursion from '../../excursions/models/Excursion.js';
import Flight from '../../flights/models/Flight.js';
import Client from '../../clients/models/Client.js';
import Employee from '../../employees/models/Employee.js';
import Hotel from '../../hotels/models/Hotel.js';
import { toObjectId } from '../../../database/helpers.js';

export async function collectAgencyReportData({ companyId } = {}) {
  const scoped = companyId ? { companyId: toObjectId(companyId) } : {};
  const active = { ...scoped, archived: { $ne: true } };
  // Companies don't carry a `companyId` â€” their own `_id` doubles as the
  // tenant key, so a scoped report must match on `_id` to resolve the name.
  const companyQuery = companyId ? { _id: toObjectId(companyId) } : {};

  const [bookings, transfers, excursions, flights, clients, employees, hotels, companies] =
    await Promise.all([
      Booking.find(active).lean(),
      Transfer.find(active).lean(),
      Excursion.find(active).lean(),
      Flight.find(active).lean(),
      Client.find(scoped).lean(),
      Employee.find(active).lean(),
      Hotel.find(active).lean(),
      Company.find(companyQuery).select('_id name').lean(),
    ]);

  return { bookings, transfers, excursions, flights, clients, employees, hotels, companies };
}
