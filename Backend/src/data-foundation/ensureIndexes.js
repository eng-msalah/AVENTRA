import Booking from '../modules/bookings/models/Booking.js';
import { logger } from '../utils/logger.js';
import Transfer from '../modules/transfers/models/Transfer.js';
import Excursion from '../modules/excursions/models/Excursion.js';
import Flight from '../modules/flights/models/Flight.js';
import Client from '../modules/clients/models/Client.js';
import Hotel from '../modules/hotels/models/Hotel.js';
import City from '../modules/cities/models/City.js';
import Airline from '../modules/airlines/models/Airline.js';
import Provider from '../modules/providers/models/Provider.js';
import Employee from '../modules/employees/models/Employee.js';
import Notification from '../modules/notifications/models/Notification.js';

/**
 * Boot-time (re)indexing. Runs the dedupe + reference-number migrations FIRST
 * (src/migrations/), then this fixture creates the unique indexes that make
 * tenant-scoped uniqueness enforceable at the database level:
 *
 *   clients.phoneNormalized            -> one client per tenant phone
 *   hotels       (name + city)         -> one hotel per tenant (name, city)
 *   cities.nameEn / airlines / providers -> one per tenant name
 *   bookings/transfers/excursions/flights number fields -> one per tenant number
 *
 * Every createIndex call is wrapped: a pre-existing duplicate fails the CREATE
 * once (duplicate-key error on the index build) without crashing boot — the
 * operator is told to run the migrations first.
 */

function isDuplicateKeyError(err) {
  return !!err && (err.code === 11000 || err.code === 11001);
}

/** case-insensitive collation (strength 2) for name-based unique keys. */
const CI = { locale: 'en', strength: 2 };

export const INDEX_DEFS = [
  // Clients: uniqueness by normalized phone (sparse over string values so
  // records without a phone never collide).
  {
    model: Client,
    spec: { companyId: 1, phoneNormalized: 1 },
    opts: {
      unique: true,
      partialFilterExpression: { phoneNormalized: { $type: 'string' } },
      name: 'uq_clients_companyId_phoneNormalized',
      background: true,
    },
  },
  // Reference entities: unique per tenant on (slug, case-insensitive) name.
  {
    model: Hotel,
    spec: { companyId: 1, hotelName: 1, city: 1 },
    opts: { unique: true, collation: CI, name: 'uq_hotels_companyId_name_city', background: true },
  },
  {
    model: City,
    spec: { companyId: 1, nameEn: 1 },
    opts: { unique: true, collation: CI, name: 'uq_cities_companyId_nameEn', background: true },
  },
  {
    model: Airline,
    spec: { companyId: 1, airlineName: 1 },
    opts: { unique: true, collation: CI, name: 'uq_airlines_companyId_name', background: true },
  },
  {
    model: Provider,
    spec: { companyId: 1, providerName: 1 },
    opts: { unique: true, collation: CI, name: 'uq_providers_companyId_name', background: true },
  },
  // Reference numbers: unique per tenant, only indexing actual string values.
  {
    model: Booking,
    spec: { companyId: 1, bookingNumber: 1 },
    opts: {
      unique: true,
      partialFilterExpression: { bookingNumber: { $type: 'string' } },
      name: 'uq_bookings_companyId_number',
      background: true,
    },
  },
  {
    model: Transfer,
    spec: { companyId: 1, transferNumber: 1 },
    opts: {
      unique: true,
      partialFilterExpression: { transferNumber: { $type: 'string' } },
      name: 'uq_transfers_companyId_number',
      background: true,
    },
  },
  {
    model: Excursion,
    spec: { companyId: 1, excursionNumber: 1 },
    opts: {
      unique: true,
      partialFilterExpression: { excursionNumber: { $type: 'string' } },
      name: 'uq_excursions_companyId_number',
      background: true,
    },
  },
  {
    model: Flight,
    spec: { companyId: 1, flightNumber: 1 },
    opts: {
      unique: true,
      partialFilterExpression: { flightNumber: { $type: 'string' } },
      name: 'uq_flights_companyId_number',
      background: true,
    },
  },
  // Employee login emails: globally unique, case- and accent-insensitive
  // (collation strength 2), so "AHMED@SILVERTOURS.COM", "ahmed@silvertours.com"
  // and diacritic lookalikes can never coexist even if a write bypasses the
  // model's normalize setter (raw drivers, migrations, replays).
  {
    model: Employee,
    spec: { email: 1 },
    opts: { unique: true, collation: CI, name: 'uq_employees_email', background: true },
  },
  {
    model: Notification,
    spec: { companyId: 1, recordType: 1, recordId: 1 },
    opts: {
      unique: true,
      partialFilterExpression: { recordId: { $type: 'objectId' } },
      name: 'uq_notifications_companyId_recordType_recordId',
      background: true,
    },
  },
];

/** Creates every unique index, logging (never crashing) on pre-existing dupes. */
export async function ensureUniqueIndexes() {
  let created = 0;
  const failures = [];
  for (const def of INDEX_DEFS) {
    try {
      await def.model.collection.createIndex(def.spec, def.opts);
      created += 1;
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        failures.push(def.opts.name);
        logger.warn(
          `[indexes] "${def.opts.name}" NOT created: duplicate data already exists in ${def.model.collection.collectionName}. ` +
            'Resolve duplicate data with the migrations under src/migrations, ' +
            'then restart index creation after the migration ledger is current.'
        );
      } else {
        failures.push(def.opts.name);
        logger.warn(`[indexes] "${def.opts.name}" failed: ${err.message}`);
      }
    }
  }
  logger.info(
    failures.length === 0
      ? `[indexes] ${created} unique index(es) ready.`
      : `[indexes] ${created} index(es) ready; ${failures.length} skipped: ${failures.join(', ')}`,
  );
}

export default ensureUniqueIndexes;
