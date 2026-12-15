import { toObjectId, toPlain } from '../../../database/helpers.js';
import { assertValidUpdate, UpdateValidationError } from '../../../data-foundation/updateValidation.js';
import { runInTransaction } from '../../../data-foundation/transactionSupport.js';
import { deleteMissingProtected } from './stateConflict.js';
import { guardedDeleteMany, auditBulkDelete } from './stateAuditService.js';
import { HttpError } from './stateErrors.js';
import { validateBatch, writeCandidates } from './stateBatch.js';

/**
 * Reconciles one company's view of a whole collection with the incoming docs,
 * preserving each doc's `_id` (validated as 24-char hex) and stamping every
 * write with the tenant companyId.
 *
 * Upserts always apply. Removing docs omitted from the batch - or every doc
 * when the batch is empty - is destructive and therefore gated behind an
 * explicit `allowDelete` confirmation (BOOKING-001): a client that cannot prove
 * it holds the complete collection can never delete tenant data by accident,
 * it merely performs an upsert-only merge.
 */
export async function replaceCollection(model, docs, companyId, options = {}) {
  const {
    allowDelete = false,
    actor = null,
    req = null,
    slice = model.modelName,
    guard = null,
    itemValidator = null,
    now = null,
  } = options;
  const cid = toObjectId(companyId);
  if (!cid) throw new HttpError(403, 'No company scope on this session');
  const incomingIds = validateBatch(model.modelName, docs);

  const empty = docs.length === 0;
  // An empty batch means "delete the whole collection"; a partial batch means
  // "delete the docs no longer listed". Both are destructive and gated by
  // guardedDeleteMany. Only this company's records are ever touched.
  const deleteFilter = empty
    ? { companyId: cid }
    : { _id: { $nin: incomingIds.map((id) => toObjectId(id)) }, companyId: cid };

  // DB-001: bulkWrite never runs schema validators, so every incoming doc is
  // validated against its schema BEFORE the transaction opens. One invalid doc
  // rejects the whole slice with a field-level 400 and neither the upserts nor
  // the delete phase are ever attempted — no partial persistence.
  const candidates = [];
  if (!empty) {
    for (let i = 0; i < docs.length; i++) {
      const plain = toPlain(docs[i]);
      delete plain._id;
      plain.companyId = cid;
      await assertValidUpdate(model, plain, { index: i });
      // API-005: slice-specific rules (e.g. booking field types) on the exact
      // payload about to be written.
      if (itemValidator) {
        const issues = itemValidator(plain, i);
        if (issues) throw new UpdateValidationError('Invalid payload', issues);
      }
      candidates.push({ id: String(docs[i]._id), plain, doc: docs[i] });
    }
  }

  // The upsert phase and the delete phase touch the SAME collection and MUST
  // land together: a failure mid-batch would otherwise leave the collection
  // half-updated and half-deleted, which is then broadcast as authoritative
  // (BOOKING-003). `ordered: false` is safe inside the transaction - a rejected
  // op aborts the whole transaction, so nothing is applied.
  const { createdDocs, deleted } = await runInTransaction(async (session) => {
    const created = await writeCandidates(model, candidates, {
      cid,
      guard,
      slice,
      session,
      now,
    });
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

    return { createdDocs: created, deleted: deletedCount };
  });

  await auditBulkDelete({ model, companyId: cid, slice, deleted, wholeCollection: empty, actor, req });

  return createdDocs;
}
