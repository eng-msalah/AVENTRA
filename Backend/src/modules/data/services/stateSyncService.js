import { logger } from '../../../utils/logger.js';
import { reportError } from '../../monitoring/services/errorTracking.js';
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
import Settings from '../../settings/models/Settings.js';
import SavedValues from '../../saved-values/models/SavedValues.js';
import Roles from '../../roles/models/Role.js';
import { toObjectId } from '../../../database/helpers.js';
import { reconcilePayloadNumbers } from '../../../data-foundation/referenceNumbers.js';
import { assertNoEntityDuplicates, REFERENCE_ENTITY_KEYS } from '../../../data-foundation/uniqueness.js';
import { bookingErrors } from '../../bookings/services/bookingValidation.js';
import { actorFromAuth } from '../../platform/services/auditService.js';
import {
  readStateMeta,
  writeStateMeta,
  SNAPSHOT_SLICE_KEYS,
} from './stateSnapshotService.js';
import { replaceCollection } from './stateCollectionService.js';
import { mergeOwnedCollection } from './stateOwnedCollectionService.js';
import {
  replaceMessageTemplates,
  replaceSingleton,
  validateRolesPayload,
} from './stateSingletonService.js';
import { broadcastStateUpdated } from '../../../realtime/ws.js';
import { notifyRecordCreated } from '../../notifications/services/recordCreatedNotification.js';
import {
  agencyContactsChanged,
  syncNotificationsForAgency,
  syncNotificationsForCompany,
} from '../../notifications/services/notificationSync.js';

const ARRAY_MODELS = {
  bookings: Booking,
  transfers: Transfer,
  cars: Car,
  providers: Provider,
  excursions: Excursion,
  airlines: Airline,
  flights: Flight,
  inquiries: Inquiry,
  clients: Client,
  hotels: Hotel,
  employees: Employee,
  cities: City,
  emailTemplates: EmailTemplate,
};

const SCOPED_MODELS = {
  bookings: { model: Booking, ownerField: 'bookedById', ownerNameField: 'bookedBy' },
  transfers: { model: Transfer, ownerField: 'bookedById', ownerNameField: 'bookedBy' },
  excursions: { model: Excursion, ownerField: 'bookedById', ownerNameField: 'bookedBy' },
  flights: { model: Flight, ownerField: 'bookedById', ownerNameField: 'bookedBy' },
  inquiries: { model: Inquiry, ownerField: 'assignedToId', ownerNameField: 'assignedTo' },
  clients: { model: Client, ownerField: 'createdById' },
};

const SLICE_SANITIZERS = {
  employees: (doc) => {
    const plain = { ...(doc || {}) };
    delete plain.passwordHash;
    delete plain.password;
    delete plain.role;
    delete plain.active;
    return plain;
  },
};

const SLICE_ITEM_VALIDATORS = {
  bookings: (plain, index) =>
    bookingErrors(plain)?.map((issue) => ({ index, ...issue })) || null,
};

const NOTIFIABLE_RECORD_SLICES = new Set(['bookings', 'transfers', 'excursions', 'flights']);

async function notifyCreatedRecords(slice, records, companyId) {
  if (!NOTIFIABLE_RECORD_SLICES.has(slice) || !records?.length) return;
  for (const record of records) {
    try {
      await notifyRecordCreated(slice, { ...record, companyId });
    } catch (err) {
      reportError(err, { hook: 'notifyRecordCreated', slice, id: String(record?._id || ''), companyId });
    }
  }
}

function normalizeResolve(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const [slice, map] of Object.entries(raw)) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) continue;
    const clean = {};
    for (const [id, version] of Object.entries(map)) {
      if (typeof version === 'string' && version) clean[id] = version;
    }
    if (Object.keys(clean).length > 0) out[slice] = clean;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function response(status, body) {
  return { status, body };
}

export async function syncState(body, { auth, resolveOwnershipContext, auditRequest }) {
  const data = body.data;
  const lastSeen = body.lastSeenServerAt;
  const force = body.force === true;
  const perRecord = body.perRecord === true;
  const resolve = normalizeResolve(body.resolve);

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return response(400, { ok: false, error: 'Missing data payload' });
  }

  if (!auth.companyId) {
    return response(403, { ok: false, error: 'No company scope on this session' });
  }

  const meta = await readStateMeta(auth.companyId);
  if (
    !perRecord &&
    !force &&
    typeof lastSeen === 'string' &&
    lastSeen &&
    meta &&
    meta.updatedAt &&
    meta.updatedAt !== lastSeen
  ) {
    return response(200, {
      ok: false,
      conflict: true,
      serverUpdatedAt: meta.updatedAt,
      error: 'Data was updated elsewhere. Reload before continuing.',
    });
  }

  const hadBookings = Array.isArray(data.bookings);
  if (Array.isArray(data.clients) && data.clients.length > 0) {
    await assertNoEntityDuplicates('clients', data.clients, auth.companyId);
  }

  const ctx = await resolveOwnershipContext();
  const allowDelete = body.allowDelete === true;
  const deleteOpts = { allowDelete, actor: actorFromAuth(auth), req: auditRequest };

  const serverNow = new Date().toISOString();
  const conflicts = [];
  const overwritten = [];
  const protectedDeletes = { count: 0 };
  const makeGuard = (slice) =>
    perRecord
      ? {
          perRecord: true,
          lastSeenServerAt: lastSeen,
          resolve: resolve && resolve[slice] ? resolve[slice] : null,
          serverNow,
          conflicts,
          overwritten,
          protectedDeletes,
        }
      : null;

  const renumbered = await reconcilePayloadNumbers(data, ARRAY_MODELS, auth.companyId);
  for (const entityKey of REFERENCE_ENTITY_KEYS) {
    if (Array.isArray(data[entityKey])) {
      await assertNoEntityDuplicates(entityKey, data[entityKey], auth.companyId);
    }
  }

  if (ctx.isAdmin) {
    let prevAgency = null;
    if (data.settings && auth.companyId) {
      prevAgency = await Settings.findOne({ companyId: toObjectId(auth.companyId) })
        .select('agency')
        .lean()
        .catch(() => null);
    }
    for (const key of Object.keys(data)) {
      if (key === 'settings') {
        await replaceSingleton(Settings, data.settings, auth.companyId);
        if (prevAgency && agencyContactsChanged(data.settings?.agency, prevAgency.agency)) {
          syncNotificationsForAgency(auth.companyId).catch((err) =>
            reportError(err, { hook: 'syncNotificationsForAgency', companyId: auth.companyId }),
          );
        }
      } else if (key === 'savedValues') {
        await replaceSingleton(SavedValues, data.savedValues, auth.companyId);
      } else if (key === 'roles') {
        await replaceSingleton(Roles, { roles: validateRolesPayload(data.roles) }, auth.companyId);
      } else if (key === 'messageTemplates') {
        const skipped = await replaceMessageTemplates(data.messageTemplates, auth.companyId, { ...deleteOpts, slice: key });
        if (skipped) logger.warn(skipped);
      } else if (ARRAY_MODELS[key]) {
        const sanitized = SLICE_SANITIZERS[key]
          ? data[key].map((doc) => SLICE_SANITIZERS[key](doc))
          : data[key];
        const created = await replaceCollection(ARRAY_MODELS[key], sanitized, auth.companyId, {
          ...deleteOpts,
          slice: key,
          guard: makeGuard(key),
          itemValidator: SLICE_ITEM_VALIDATORS[key] || null,
          now: serverNow,
        });
        await notifyCreatedRecords(key, created, auth.companyId);
      } else {
        logger.warn(`POST /api/state: ignoring unknown slice "${key}"`);
      }
    }
  } else if (!ctx.employeeId) {
    return response(403, { ok: false, error: 'No employee record linked to this account' });
  } else {
    const ignoredSlices = [];
    for (const key of Object.keys(data)) {
      if (SCOPED_MODELS[key]) {
        const { skipped, created } = await mergeOwnedCollection(SCOPED_MODELS[key], data[key], ctx, {
          ...deleteOpts,
          slice: key,
          guard: makeGuard(key),
          itemValidator: SLICE_ITEM_VALIDATORS[key] || null,
          now: serverNow,
        });
        await notifyCreatedRecords(key, created, auth.companyId);
        if (skipped > 0) {
          logger.info(`[state] staff sync "${key}": skipped ${skipped} record(s) owned by others`);
        }
      } else if (key === 'savedValues') {
        await replaceSingleton(SavedValues, data.savedValues, auth.companyId);
      } else {
        ignoredSlices.push(key);
      }
    }
    if (ignoredSlices.length > 0) {
      logger.info(`[state] staff sync: admin-managed slices ignored (${ignoredSlices.join(', ')})`);
    }
  }

  if (hadBookings) {
    try {
      await syncNotificationsForCompany(auth.companyId);
    } catch (notifErr) {
      reportError(notifErr, { hook: 'syncNotificationsForCompany', companyId: auth.companyId });
    }
  }

  const updatedAt = serverNow;
  await writeStateMeta(auth.companyId, updatedAt);
  const changedSlices = Object.keys(data).filter((key) => SNAPSHOT_SLICE_KEYS.includes(key));
  try {
    broadcastStateUpdated(auth.companyId, updatedAt, changedSlices);
  } catch (wsErr) {
    reportError(wsErr, { hook: 'broadcastStateUpdated', companyId: auth.companyId });
  }

  const out = { ok: true, updatedAt };
  if (renumbered && Object.keys(renumbered).length > 0) out.renumbered = renumbered;
  if (!ctx.isAdmin) out.scopedSync = true;
  if (perRecord) {
    if (conflicts.length > 0) out.conflicts = conflicts;
    if (overwritten.length > 0) out.overwritten = overwritten;
    if (protectedDeletes.count > 0) out.protectedDeletes = protectedDeletes.count;
  }
  return response(200, out);
}
