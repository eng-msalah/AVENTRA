import mongoose from 'mongoose';
import { isObjectIdHex } from '../../../database/helpers.js';
import { UpdateValidationError } from '../../../data-foundation/updateValidation.js';
import { takeServerTimestamps } from '../../../data-foundation/timestamps.js';
import { classifyIncoming } from './stateConflict.js';
import { HttpError } from './stateErrors.js';

export function validateBatch(modelName, docs) {
  if (!Array.isArray(docs)) {
    throw new HttpError(400, `Expected an array for ${modelName}`);
  }
  const incomingIds = [];
  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    if (!doc || typeof doc !== 'object') {
      throw new UpdateValidationError('Invalid payload', [
        { index: i, field: '(root)', message: `${modelName} item ${i} is not an object` },
      ]);
    }
    if (!isObjectIdHex(doc._id)) {
      throw new HttpError(
        400,
        `${modelName} item ${i} has an invalid _id (expected 24-char hex): ${String(doc._id)}`,
      );
    }
    incomingIds.push(doc._id);
  }
  return incomingIds;
}

export async function writeCandidates(model, candidates, options) {
  const {
    cid,
    guard = null,
    slice,
    session = null,
    now = null,
    storedById = undefined,
  } = options;

  if (guard && guard.perRecord) {
    const res = await classifyIncoming(model, cid, candidates, {
      lastSeenServerAt: guard.lastSeenServerAt,
      resolve: guard.resolve,
      session,
      serverNow: guard.serverNow,
      storedById,
    });
    for (const c of res.conflicts) guard.conflicts.push({ slice, ...c });
    for (const o of res.overwritten) guard.overwritten.push({ slice, ...o });
    if (res.applyOps.length === 0) return [];
    const result = await model.bulkWrite(res.applyOps, {
      ordered: false,
      session: session || undefined,
    });
    const upserted = result.upsertedIds || {};
    return res.applyMeta.filter((_, i) => upserted[i] !== undefined).map((m) => m.doc);
  }

  const ops = candidates.map((c) => {
    const ts = takeServerTimestamps(c.plain, now);
    return {
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(c.id), companyId: cid },
        update: { $set: { ...c.plain, ...ts.set }, $setOnInsert: { ...ts.setOnInsert } },
        upsert: true,
      },
    };
  });
  if (ops.length === 0) return [];
  const result = await model.bulkWrite(ops, {
    ordered: false,
    session: session || undefined,
  });
  const upserted = result.upsertedIds || {};
  return candidates.filter((_, i) => upserted[i] !== undefined).map((c) => c.doc);
}
