import { toObjectId, toPlain } from '../../../database/helpers.js';
import { assertValidUpdate, UpdateValidationError } from '../../../data-foundation/updateValidation.js';
import { runInTransaction, withSession } from '../../../data-foundation/transactionSupport.js';
import { deleteMissingProtected } from './stateConflict.js';
import { guardedDeleteMany, auditBulkDelete } from './stateAuditService.js';
import { HttpError } from './stateErrors.js';
import { validateBatch, writeCandidates } from './stateBatch.js';

/**
 * Ownership-aware merge used when a salesperson pushes a scoped slice:
 *
 *   1. In-tenant docs not yet in the DB (new) or already owned by this
 *      employee are upserted. Ownership is force-stamped to the requester's
 *      employee id — a client can never hand a record to someone else by
 *      setting the field — and every write is stamped with the tenant
 *      companyId.
 *   2. Docs owned by other employees (or legacy docs with no owner) are
 *      skipped entirely — never overwritten, never deleted.
 *   3. Of this company's docs missing from the incoming batch, only ones
 *      OWNED by this employee are deleted (a filtered view must still be able
 *      to remove its own records), so other people's data survives every sync.
 *
 * Returns `{ skipped, created }`: the number of skipped foreign docs and the
 * raw docs that were freshly inserted by this sync.
 */
export async function mergeOwnedCollection(cfg, docs, ctx, options = {}) {
  const {
    allowDelete = false,
    actor = null,
    req = null,
    slice = 'scoped',
    guard = null,
    itemValidator = null,
    now = null,
  } = options;
  const { model, ownerField, ownerNameField } = cfg;
  const cid = toObjectId(ctx.companyId);
  if (!cid) throw new HttpError(403, 'No company scope on this session');
  const incomingIds = validateBatch(model.modelName, docs);

  let skipped = 0;
  let created = [];

  // Read the current owners, apply this employee's writes and prune their own
  // vanished rows in ONE transaction so a mid-sync failure cannot leave the
  // collection half-merged (BOOKING-003). The callback resets its accumulators
  // because `withTransaction` may retry it after a write conflict.
  const { deleted } = await runInTransaction(async (session) => {
    skipped = 0;
    created = [];

    // Full stored docs (needed both to decide ownership and, on the
    // BOOKING-002 path, to compare per-record content + server versions).
    const existing = incomingIds.length
      ? await withSession(
          model.find({ _id: { $in: incomingIds.map(toObjectId) }, companyId: cid }),
          session,
        ).lean()
      : [];
    const storedById = new Map(existing.map((d) => [String(d._id), d]));
    // Map<docId, ownerIdString | '' (legacy/unowned)>; absent key = brand new.
    const owners = new Map(existing.map((d) => [String(d._id), String(d[ownerField] ?? '')]));

    const candidates = [];
    const allowedPlains = [];
    for (let docIndex = 0; docIndex < docs.length; docIndex++) {
      const doc = docs[docIndex];
      const idStr = String(doc._id);
      const currentOwner = owners.get(idStr);
      const isNew = !owners.has(idStr);
      if (!isNew && currentOwner !== ctx.employeeId) {
        skipped++;
        continue;
      }
      const plain = toPlain(doc);
      delete plain._id;
      plain[ownerField] = ctx.employeeId;
      plain.companyId = cid;
      if (ownerNameField && !plain[ownerNameField]) {
        plain[ownerNameField] = ctx.employee?.fullName || '';
      }
      candidates.push({ id: idStr, plain, doc });
      // DB-001: the exact `$set` payload of every op this merge will write,
      // kept alongside its position in the incoming batch so the whole set can
      // be validated as a unit BEFORE bulkWrite (which never runs schema
      // validators). Index-aligned with candidates.
      allowedPlains.push({ plain, index: docIndex });
    }

    // DB-001: validate only the docs THIS employee actually writes (foreign
    // docs are skipped, never validated - a salesperson's sync is not blocked
    // by other people's legacy data). Throwing here aborts the transaction, so
    // no op in the batch lands.
    for (const { plain, index } of allowedPlains) {
      await assertValidUpdate(model, plain, { index });
      // API-005: slice-specific rules (e.g. booking field types) on the exact
      // payload this merge will write.
      if (itemValidator) {
        const issues = itemValidator(plain, index);
        if (issues) throw new UpdateValidationError('Invalid payload', issues);
      }
    }

    created = await writeCandidates(model, candidates, {
      cid,
      guard,
      slice,
      session,
      now,
      storedById,
    });

    // Delete only this employee's own in-tenant records that disappeared from
    // their view - and only when the caller confirmed a destructive replace.
    const deleteFilter = {
      _id: { $nin: incomingIds.map((id) => toObjectId(id)) },
      companyId: cid,
      [ownerField]: toObjectId(ctx.employeeId),
    };
    const deletedCount =
      guard && guard.perRecord
        ? await deleteMissingProtected(model, deleteFilter, {
            allowDelete,
            slice,
            session,
            lastSeenServerAt: guard.lastSeenServerAt,
            protectedOut: guard.protectedDeletes,
          })
        : await guardedDeleteMany(model, deleteFilter, { allowDelete, slice, session });

    return { deleted: deletedCount };
  });

  await auditBulkDelete({ model, companyId: cid, slice, deleted, wholeCollection: false, actor, req });

  return { skipped, created };
}
