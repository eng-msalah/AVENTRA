/**
 * Business logic for the generic REST CRUD router (data-foundation/crudRoutes.js).
 *
 * `crudRoutes.js` is a factory (`createCrudRouter`) mounted once per collection.
 * Its "business logic" is a set of helpers closed over that collection's
 * configuration (model, access mode, owner fields, reference-number/entity
 * guards). This module owns those helpers; crudController.js keeps only the
 * HTTP handlers (request parsing, auth, response shaping) and calls into them.
 */
import mongoose from 'mongoose';
import { isObjectIdHex, toObjectId, toPlain } from '../database/helpers.js';
import { reconcileNumbers } from './referenceNumbers.js';
import { assertNoEntityDuplicates } from './uniqueness.js';
import { pickWritableFields } from './writableFields.js';
import { takeServerTimestamps } from './timestamps.js';
import { applyPagination } from './pagination.js';
import { sendError } from '../http/responses.js';

/**
 * Builds the per-collection helper set used by the CRUD route handlers.
 *
 * `config` carries the fixed per-mount options (`model`, `collectionName`,
 * `mode`, `ownerField`, `ownerNameField`, `scopeReads`, `numberCfg`,
 * `entityKey`, `validateInput`, `beforeSave`); everything else is derived here.
 */
export function createCrudHelpers({
  model,
  collectionName,
  mode,
  ownerField,
  ownerNameField,
  scopeReads,
  numberCfg,
  entityKey,
  validateInput,
  beforeSave,
}) {
  /**
   * Tenant filter applied to EVERY query on this collection. Requests without
   * a company scope (platform superadmins hitting tenant routes) fail closed
   * to an empty result set.
   */
  function tenantFilter(ctx) {
    if (!ctx?.companyId) return { _id: { $exists: false } };
    return { companyId: toObjectId(ctx.companyId) };
  }

  /** Mongo filter restricting reads to the tenant (+ own docs for salespersons). */
  function readFilter(ctx) {
    const base = tenantFilter(ctx);
    if (!ctx || ctx.isAdmin || mode !== 'scoped' || !scopeReads) return base;
    // A salesperson without a linked Employee record can own nothing.
    if (!ctx.employeeId) return { ...base, _id: { $exists: false } };
    return { ...base, [ownerField]: toObjectId(ctx.employeeId) };
  }

  /** Stamps the tenant onto an outgoing payload so docs never change owner. */
  function stampCompany(plain, ctx) {
    if (!ctx?.companyId) return;
    plain.companyId = toObjectId(ctx.companyId);
  }

  /**
   * Reduces an incoming payload to this collection's writable fields
   * (API-002). Undeclared fields and the values the server owns (`companyId`,
   * account credentials) are dropped HERE, before the tenant/ownership stamps
   * are applied, so the server always wins and a client cannot smuggle in a
   * field the model does not declare. Values are passed through untouched.
   */
  function sanitizeBody(plain) {
    return pickWritableFields(plain, model, collectionName);
  }

  function forbidden(res, message) {
    return sendError(res, 403, message, { code: 'FORBIDDEN' });
  }

  /**
   * 400 response carrying per-field validation errors. `validateInput` returns a
   * `{ field, message }[]` (or null) for the incoming payload (API-005).
   */
  function validationFailure(res, issues) {
    return sendError(res, 400, 'Invalid payload', {
      code: 'VALIDATION_ERROR',
      errors: issues,
    });
  }

  /**
   * Writes run inside one transaction; a per-document outcome that must abort
   * the whole batch is signalled by throwing this wrapper, which the handler
   * turns back into the normal error response (ARCH-001).
   */
  class MutationAbort extends Error {
    constructor(outcome) {
      super(outcome?.error || 'Mutation aborted');
      this.outcome = outcome;
    }
  }

  /** Renders a `saveOwnedDoc` outcome as the normal error response. */
  function sendAbort(res, outcome) {
    return sendError(res, outcome.status, outcome.error, {
      ...(outcome.errors ? { code: 'VALIDATION_ERROR', errors: outcome.errors } : {}),
    });
  }

  /**
   * True when `doc` may be modified/deleted by this requester. Admins pass
   * everything; salespersons must own the doc via ownerField.
   */
  function ownsDoc(doc, ctx) {
    if (!doc) return false;
    if (mode === 'reference') return false;
    if (ctx.isAdmin) return true;
    if (!ctx.employeeId || !ownerField) return false;
    return String(doc.get(ownerField) ?? '') === ctx.employeeId;
  }

  /** Loads a tenant-scoped document by id (null when malformed / absent). */
  async function findDoc(id, ctx) {
    if (!isObjectIdHex(id)) return null;
    return model.findOne({ _id: toObjectId(id), ...tenantFilter(ctx) });
  }

  function findDocuments(query, page = null) {
    const docs = model.find(query);
    return page ? applyPagination(docs, page) : docs;
  }

  function updateOwnedDoc(id, ctx, update, options = {}, session = null) {
    return model.findOneAndUpdate(
      { _id: toObjectId(id), ...tenantFilter(ctx) },
      update,
      { ...options, ...(session ? { session } : {}) },
    );
  }

  function deleteOwnedDoc(id, ctx, session = null) {
    return model.findOneAndDelete(
      { _id: toObjectId(id), ...tenantFilter(ctx) },
      session ? { session } : {},
    );
  }

  /**
   * Loads the doc for an ownership-protected operation. Returns
   * `{ status, doc?, error? }` — status 0 means "allowed to proceed".
   */
  async function guardWrite(id, ctx) {
    if (mode === 'reference') {
      if (!ctx.isAdmin) return { status: 403, error: 'Only admins can modify this data' };
      return { status: 0 };
    }
    const doc = await findDoc(id, ctx);
    if (!doc) return { status: 404, error: 'Not found' };
    if (!ownsDoc(doc, ctx)) {
      return { status: 403, error: 'You can only modify records you are responsible for' };
    }
    return { status: 0, doc };
  }

  /**
   * Stamps creator ownership on an incoming payload for salespersons:
   * forces ownerField back to their own employee id (ownership hand-off is
   * never accepted from the client) and fills the cached name snapshot when
   * configured/absent. Admins' payloads pass through untouched.
   */
  function stampOwnership(plain, ctx) {
    if (!ctx || ctx.isAdmin || mode !== 'scoped') return;
    plain[ownerField] = ctx.employeeId;
    if (ownerNameField && !plain[ownerNameField]) plain[ownerNameField] = ctx.employee?.fullName || '';
  }

  /**
   * Server-side data-integrity guards for the incoming docs: renumbers any
   * colliding/missing reference numbers (when configured) and rejects duplicate
   * reference entities (when configured). Runs BEFORE any write so the DB-level
   * unique index is only ever the race-condition backstop, not the norm.
   */
  async function runIntegrityGuards(docs, ctx, { alwaysRenumber = false } = {}) {
    const list = Array.isArray(docs) ? docs : [docs];
    if (numberCfg && ctx?.companyId) {
      const hasNumber = list.some((d) => d && typeof d === 'object' && numberCfg.field in d);
      if (alwaysRenumber || hasNumber) {
        await reconcileNumbers(model, list, numberCfg, ctx.companyId);
      }
    }
    if (entityKey) {
      // DB-005: the shared cross-entity registry (data-foundation/uniqueness.js) drives
      // this check. It fails closed (403) when the request has no tenant scope,
      // so an unscoped write can never bypass a uniqueness guarantee.
      await assertNoEntityDuplicates(entityKey, list, ctx?.companyId);
    }
  }

  /**
   * Validates an incoming batch for array-POST upserts. Returns
   * `{ status, error? }` — rejects the whole batch when any element targets a
   * document the requester is not allowed to write.
   */
  async function guardBatchUpsert(docs, ctx) {
    if (ctx.isAdmin || mode === 'reference') {
      if (mode === 'reference' && !ctx.isAdmin) {
        return { status: 403, error: 'Only admins can modify this data' };
      }
      return { status: 0 };
    }
    if (!ctx.employeeId) return { status: 403, error: 'No employee record linked to this account' };
    const ids = docs
      .map((d) => d && typeof d === 'object' && !Array.isArray(d) ? d._id : null)
      .filter((v) => typeof v === 'string' && isObjectIdHex(v));
    if (ids.length > 0) {
      const existing = await model
        .find({ _id: { $in: ids.map(toObjectId) }, ...tenantFilter(ctx) })
        .select(`_id ${ownerField}`)
        .lean();
      const owners = new Map(existing.map((d) => [String(d._id), String(d[ownerField] ?? '')]));
      for (const id of ids) {
        if (owners.get(id) !== ctx.employeeId) {
          return { status: 403, error: 'You can only modify records you are responsible for' };
        }
      }
    }
    return { status: 0 };
  }

  async function saveOwnedDoc(doc, ctx, session = null) {
    // API-005: validate the RAW incoming document (before API-002 strips it to
    // `{}`), so a non-object element in a batch POST is rejected instead of
    // silently creating an empty record. `partial: false` applies CREATE rules.
    if (validateInput) {
      const issues = validateInput(doc, { partial: false });
      if (issues) return { status: 400, error: 'Invalid payload', errors: issues };
    }
    if (beforeSave) {
      const err = await beforeSave(doc, ctx);
      if (err) return { status: 409, error: err };
    }
    const plain = toPlain(doc);
    const id = plain._id;
    if (id !== undefined && !isObjectIdHex(id)) {
      return { status: 400, error: `Invalid _id: ${id}` };
    }
    delete plain._id;
    // API-002: keep only the collection's writable fields, then re-stamp the
    // values the server owns so a client can never supply them.
    const clean = sanitizeBody(plain);
    stampOwnership(clean, ctx);
    stampCompany(clean, ctx);
    // DB-003: the server owns the audit timestamps. `updatedAt` is always
    // stamped; on this upsert's insert branch `createdAt` keeps a valid client
    // value (offline-first) or is stamped, and is left untouched on update.
    const ts = takeServerTimestamps(clean);

    const filter = id
      ? { _id: toObjectId(id), ...tenantFilter(ctx) }
      : { _id: new mongoose.Types.ObjectId(), ...tenantFilter(ctx) };
    // DB-001: schema validators (enums, ranges, required-on-write) run on this
    // upsert like every other update path; failures become 400s via the
    // central error handler instead of silently persisting invalid data.
    // DB-002: enable setDefaultsOnInsert so a doc created by this upsert gets
    // the same schema defaults as a normal save (e.g. Booking.stayStatus).
    const saved = await model.findOneAndUpdate(
      filter,
      { $set: { ...clean, ...ts.set }, $setOnInsert: { ...ts.setOnInsert } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true, ...(session ? { session } : {}) },
    );
    return { saved };
  }

  return {
    tenantFilter,
    readFilter,
    stampCompany,
    sanitizeBody,
    forbidden,
    validationFailure,
    MutationAbort,
    sendAbort,
    ownsDoc,
    findDoc,
    findDocuments,
    updateOwnedDoc,
    deleteOwnedDoc,
    guardWrite,
    stampOwnership,
    runIntegrityGuards,
    guardBatchUpsert,
    saveOwnedDoc,
  };
}
