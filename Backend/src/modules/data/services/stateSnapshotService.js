import StateMeta from '../../state/models/StateMeta.js';
import Booking from '../../bookings/models/Booking.js';
import Transfer from '../../transfers/models/Transfer.js';
import Car from '../../cars/models/Car.js';
import Provider from '../../providers/models/Provider.js';
import Excursion from '../../excursions/models/Excursion.js';
import Airline from '../../airlines/models/Airline.js';
import Flight from '../../flights/models/Flight.js';
import Inquiry from '../../inquiries/models/Inquiry.js';
import Client from '../../clients/models/Client.js';
import Hotel from '../../hotels/models/Hotel.js';
import Employee from '../../employees/models/Employee.js';
import City from '../../cities/models/City.js';
import EmailTemplate from '../../email/models/EmailTemplate.js';
import MessageTemplate from '../../messaging/models/MessageTemplate.js';
import Settings from '../../settings/models/Settings.js';
import SavedValues from '../../saved-values/models/SavedValues.js';
import Roles from '../../roles/models/Role.js';
import { toObjectId } from '../../../database/helpers.js';
import { resolvePagination, applyPagination } from '../../../data-foundation/pagination.js';
import { HttpError } from './stateErrors.js';

export const SNAPSHOT_SLICE_KEYS = [
  'bookings',
  'transfers',
  'cars',
  'providers',
  'excursions',
  'airlines',
  'flights',
  'inquiries',
  'clients',
  'hotels',
  'employees',
  'settings',
  'savedValues',
  'messageTemplates',
  'cities',
  'emailTemplates',
  'roles',
];

export async function readStateMeta(companyId) {
  if (!companyId) return null;
  return StateMeta.findOne({ companyId: toObjectId(companyId) }).lean();
}

function parseSliceFilter(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const known = new Set(SNAPSHOT_SLICE_KEYS);
  const out = new Set();
  for (const part of raw.split(',')) {
    const key = part.trim();
    if (known.has(key)) out.add(key);
  }
  return out.size > 0 ? out : null;
}

export async function readStateSnapshot(ctx, query) {
  const meta = await readStateMeta(ctx.companyId);
  if (!ctx.companyId) return { meta, data: {} };

  const tenant = { companyId: toObjectId(ctx.companyId) };
  const ownOnly = ctx.isAdmin
    ? tenant
    : ctx.employeeId
      ? { ...tenant, bookedById: toObjectId(ctx.employeeId) }
      : { ...tenant, _id: { $exists: false } };
  const requested = parseSliceFilter(query.slices);
  const want = (key) => requested === null || requested.has(key);
  const page = resolvePagination(query);
  if (page.error) throw new HttpError(400, page.error);
  const bounded = (findQuery) => applyPagination(findQuery, page);

  const data = {};
  const jobs = [];
  const add = (key, promise) => {
    jobs.push(promise.then((value) => { data[key] = value; }));
  };

  if (want('bookings')) add('bookings', bounded(Booking.find(ownOnly).lean()));
  if (want('transfers')) add('transfers', bounded(Transfer.find(ownOnly).lean()));
  if (want('cars')) add('cars', bounded(Car.find(tenant).lean()));
  if (want('providers')) add('providers', bounded(Provider.find(tenant).lean()));
  if (want('excursions')) add('excursions', bounded(Excursion.find(ownOnly).lean()));
  if (want('airlines')) add('airlines', bounded(Airline.find(tenant).lean()));
  if (want('flights')) add('flights', bounded(Flight.find(ownOnly).lean()));
  if (want('inquiries')) add('inquiries', bounded(Inquiry.find(tenant).lean()));
  if (want('clients')) add('clients', bounded(Client.find(tenant).lean()));
  if (want('hotels')) add('hotels', bounded(Hotel.find(tenant).lean()));
  if (want('employees')) add('employees', bounded(Employee.find(tenant).select('-passwordHash').lean()));
  if (want('settings')) add('settings', Settings.findOne(tenant).lean());
  if (want('savedValues')) add('savedValues', SavedValues.findOne(tenant).lean());
  if (want('cities')) {
    add('cities', bounded(City.find(tenant).lean()).then((rows) => (rows.length > 0 ? rows : undefined)));
  }
  if (want('messageTemplates')) {
    add('messageTemplates', bounded(MessageTemplate.find(tenant).lean()).then((rows) => (rows.length > 0 ? rows : undefined)));
  }
  if (want('emailTemplates')) {
    add('emailTemplates', bounded(EmailTemplate.find(tenant).lean()).then((rows) => (rows.length > 0 ? rows : undefined)));
  }
  if (want('roles')) {
    add('roles', Roles.findOne(tenant).lean().then((doc) => (
      doc && Array.isArray(doc.roles) && doc.roles.length > 0 ? doc.roles : undefined
    )));
  }

  await Promise.all(jobs);
  for (const key of Object.keys(data)) {
    if (data[key] === undefined) delete data[key];
  }
  return { meta, data };
}

export async function writeStateMeta(companyId, updatedAt) {
  await StateMeta.findOneAndUpdate(
    { companyId: toObjectId(companyId) },
    { $set: { companyId: toObjectId(companyId), updatedAt } },
    // DB-002: defaults apply on the insert branch like any other save.
    { upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
}
