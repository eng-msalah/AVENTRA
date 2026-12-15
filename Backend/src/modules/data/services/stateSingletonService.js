import { toObjectId, toPlain } from '../../../database/helpers.js';
import { assertValidUpdate } from '../../../data-foundation/updateValidation.js';
import { runInTransaction } from '../../../data-foundation/transactionSupport.js';
import MessageTemplate from '../../messaging/models/MessageTemplate.js';
import { guardedDeleteMany, auditBulkDelete } from './stateAuditService.js';
import { HttpError } from './stateErrors.js';

/** Replaces the message-template collection, keyed by the frontend `id`. */
export async function replaceMessageTemplates(templates, companyId, options = {}) {
  const { allowDelete = false, actor = null, req = null, slice = 'messageTemplates' } = options;
  if (!Array.isArray(templates)) {
    throw new HttpError(400, 'Expected an array for messageTemplates');
  }
  const cid = toObjectId(companyId);
  const ids = templates.map((t) => t && typeof t === 'object' ? t.id : null);
  const valid = templates.filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && t.id);
  const ops = [];
  for (let i = 0; i < valid.length; i++) {
    const plain = toPlain(valid[i]);
    delete plain._id;
    plain.companyId = cid;
    // DB-001: bulkWrite never runs schema validators - validate the exact
    // $set payload before the transaction opens so an invalid template can
    // never partially persist (upsert + prune share one transaction).
    await assertValidUpdate(MessageTemplate, plain, { index: i });
    ops.push({
      updateOne: {
        filter: { id: valid[i].id, companyId: cid },
        update: { $set: plain },
        upsert: true,
      },
    });
  }

  // Upserts and the omission-prune share one transaction (BOOKING-003).
  const { deleted } = await runInTransaction(async (session) => {
    if (ops.length > 0) {
      await MessageTemplate.bulkWrite(ops, { ordered: false, session: session || undefined });
    }
    const deletedCount = await guardedDeleteMany(MessageTemplate, {
      id: { $nin: valid.map((t) => t.id) },
      companyId: cid,
    }, { allowDelete, slice, session });
    return { deleted: deletedCount };
  });

  await auditBulkDelete({ model: MessageTemplate, companyId: cid, slice, deleted, wholeCollection: false, actor, req });

  return ids.length === valid.length ? null : 'Some templates were skipped (missing id)';
}

/**
 * Upserts the caller's company singleton document (settings / savedValues).
 * One document per company — keyed by companyId, not a fixed _id.
 */
export async function replaceSingleton(model, value, companyId) {
  if (!value || typeof value !== 'object') {
    throw new HttpError(400, `Expected an object for ${model.modelName}`);
  }
  const plain = toPlain(value);
  delete plain._id;
  // DB-001: runValidators covers the $set payload; $setOnInsert (companyId) is
  // a server-computed ObjectId and cannot fail schema validation.
  // DB-002: a partial singleton payload (e.g. savedValues with only some arrays
  // sent) now receives the model defaults for the omitted paths on insert.
  await model.findOneAndUpdate(
    { companyId: toObjectId(companyId) },
    { $set: plain, $setOnInsert: { companyId: toObjectId(companyId) } },
    { upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
}

/**
 * Validates the admin-managed `roles` slice: a flat list of reusable
 * position/role names. Rejects non-arrays and non-string entries (400) so a
 * malformed push cannot corrupt a tenant's configuration, then trims entries
 * and drops blanks to match the client's normalisation.
 */
export function validateRolesPayload(value) {
  if (!Array.isArray(value)) {
    throw new HttpError(400, 'Expected an array for roles');
  }
  const out = [];
  for (const entry of value) {
    if (typeof entry !== 'string') {
      throw new HttpError(400, 'Roles must be an array of strings');
    }
    const trimmed = entry.trim();
    if (trimmed) out.push(trimmed);
  }
  return out;
}
