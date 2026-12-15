import { reportError } from '../modules/monitoring/services/errorTracking.js';
import { isObjectIdHex, toObjectId, toPlain } from '../database/helpers.js';
import { findReferences } from './references.js';
import { ownershipContext } from '../http/middleware/ownership.js';
import { runInTransaction } from './transactionSupport.js';
import { takeServerTimestamps } from './timestamps.js';
import { resolvePagination } from './pagination.js';
import { sendSuccess, sendError } from '../http/responses.js';

/**
 * Request handlers for the generic collection router. Business rules and
 * persistence live in crudService.js; this module only validates input,
 * delegates to the helpers and shapes HTTP responses.
 */
export function createCrudController({
  collectionName,
  mode,
  scopeReads,
  afterSave,
  afterCreate,
  afterDelete,
  beforeSave,
  serialize,
  validateInput,
  helpers,
}) {
  const {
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
  } = helpers;

  /** Optional output transform applied before serialization (e.g. strip secrets). */
  const toSerialized = (doc) => {
    if (serialize) return serialize(doc);
    return doc;
  };

  function runAfterSave(saved) {
    if (!afterSave) return;
    afterSave(saved).catch((err) => reportError(err, {
      hook: 'afterSave',
      collection: collectionName,
      id: String(saved?._id ?? ''),
    }));
  }

  async function runAfterCreate(saved) {
    if (!afterCreate) return;
    try {
      await afterCreate(saved);
    } catch (err) {
      reportError(err, {
        hook: 'afterCreate',
        collection: collectionName,
        id: String(saved?._id ?? ''),
      });
    }
  }

  async function list(req, res, next) {
    try {
      const ctx = await ownershipContext(req);
      const filter = readFilter(ctx);
      const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map((s) => s.trim()).filter(Boolean) : [];
      if (ids.length > 0) {
        const bad = ids.filter((id) => !isObjectIdHex(id));
        if (bad.length > 0) {
          return sendError(res, 400, `Invalid id: ${bad[0]}`);
        }
        const query = { _id: { $in: ids.map((id) => toObjectId(id)) } };
        if (filter) Object.assign(query, filter);
        const docs = await findDocuments(query);
        return sendSuccess(res, { data: docs.map(toSerialized) });
      }

      // API-001: opt-in pagination. Absent params (or ?limit=0 / ?all=true)
      // keep the legacy full, unsorted list; any requested page is capped at
      // MAX_PAGE_SIZE and ordered by `_id` so paging is stable.
      const page = resolvePagination(req.query);
      if (page.error) {
        return sendError(res, 400, page.error);
      }
      const query = filter ? { ...filter } : {};
      if (page.cursor) {
        if (!isObjectIdHex(page.cursor)) {
          return sendError(res, 400, `Invalid cursor: ${page.cursor}`);
        }
        const gt = toObjectId(page.cursor);
        const existingId = query._id;
        if (existingId === undefined) query._id = { $gt: gt };
        else if (existingId && typeof existingId === 'object' && !Array.isArray(existingId)) {
          query._id = { ...existingId, $gt: gt };
        } else {
          // Contradictory constraints (equality + greater-than) match nothing,
          // which is the safe fail-closed result.
          query._id = { $eq: existingId, $gt: gt };
        }
      }

      const docs = await findDocuments(query, page);
      const data = docs.map(toSerialized);

      // The full-set response keeps its exact legacy shape (`{ ok, data }`).
      if (page.limit === null && page.cursor === null) {
        return sendSuccess(res, { data });
      }
      const last = docs.length ? docs[docs.length - 1] : null;
      return sendSuccess(res, {
        data,
        page: {
          limit: page.limit,
          skip: page.skip,
          count: data.length,
          hasMore: page.limit !== null && data.length === page.limit,
          nextCursor: last ? String(last._id) : null,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async function getOne(req, res, next) {
    try {
      const ctx = await ownershipContext(req);
      const doc = await findDoc(req.params.id, ctx);
      if (!doc) return sendError(res, 404, 'Not found');
      if (mode === 'scoped' && scopeReads && !ownsDoc(doc, ctx)) {
        return forbidden(res, 'You can only access records you are responsible for');
      }
      sendSuccess(res, { data: toSerialized(doc) });
    } catch (err) {
      next(err);
    }
  }

  async function create(req, res, next) {
    try {
      const ctx = await ownershipContext(req);
      if (mode === 'reference' && !ctx.isAdmin) {
        return forbidden(res, 'Only admins can modify this data');
      }
      if (mode === 'scoped' && !ctx.isAdmin && !ctx.employeeId) {
        return forbidden(res, 'No employee record linked to this account');
      }
      const body = req.body;
      if (Array.isArray(body)) {
        const batchGuard = await guardBatchUpsert(body, ctx);
        if (batchGuard.status !== 0) return forbidden(res, batchGuard.error);
        await runIntegrityGuards(body, ctx, { alwaysRenumber: true });
        let results;
        try {
          // The whole batch is one unit: any per-document failure rolls every
          // upsert back instead of leaving a partially applied batch (ARCH-001).
          results = await runInTransaction(async (session) => {
            const saved = [];
            for (const doc of body) {
              const outcome = await saveOwnedDoc(doc, ctx, session);
              if (outcome.status) throw new MutationAbort(outcome);
              saved.push(outcome.saved);
            }
            return saved;
          });
        } catch (err) {
          if (err instanceof MutationAbort) return sendAbort(res, err.outcome);
          throw err;
        }
        // Side effects fire only AFTER the batch has committed (best-effort).
        for (const saved of results) {
          await runAfterCreate(saved);
          runAfterSave(saved);
        }
        return sendSuccess(res, { data: results.map(toSerialized) });
      }
      if (beforeSave) {
        const err = await beforeSave(body, ctx);
        if (err) return sendError(res, 409, err, { code: 'CONFLICT' });
      }
      await runIntegrityGuards(body, ctx, { alwaysRenumber: true });
      let outcome;
      try {
        // The write commits in its own transaction before any hook runs (ARCH-001).
        outcome = await runInTransaction(async (session) => {
          const result = await saveOwnedDoc(body, ctx, session);
          if (result.status) throw new MutationAbort(result);
          return result;
        });
      } catch (err) {
        if (err instanceof MutationAbort) return sendAbort(res, err.outcome);
        throw err;
      }
      const { saved } = outcome;
      await runAfterCreate(saved);
      runAfterSave(saved);
      return sendSuccess(res, { data: toSerialized(saved) });
    } catch (err) {
      next(err);
    }
  }

  async function replace(req, res, next) {
    try {
      if (!isObjectIdHex(req.params.id)) {
        return sendError(res, 400, `Invalid id: ${req.params.id}`);
      }
      // API-005: type-check the raw payload (partial rules — PUT is an
      // upsert-merge, so untouched required fields are never enforced here).
      // A missing body keeps the legacy no-op; an array body is still rejected.
      if (validateInput && req.body && typeof req.body === 'object') {
        const issues = validateInput(req.body, { partial: true });
        if (issues) return validationFailure(res, issues);
      }
      const ctx = await ownershipContext(req);
      const guard = await guardWrite(req.params.id, ctx);
      if (guard.status !== 0) {
        return sendError(res, guard.status, guard.error, {
          ...(guard.status === 403 ? { code: 'FORBIDDEN' } : {}),
        });
      }
      if (beforeSave) {
        const err = await beforeSave({ ...req.body, _id: req.params.id }, ctx);
        if (err) return sendError(res, 409, err, { code: 'CONFLICT' });
      }
      // API-003: give the guard the target _id so reconcileNumbers recognises
      // the record's OWN number instead of treating it as a foreign collision
      // and spuriously renumbering it on every update. The number field is
      // still only reconciled when the client sends it (partial PATCHes keep
      // the existing number untouched).
      if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
        req.body._id = req.params.id;
      }
      await runIntegrityGuards(req.body || {}, ctx);
      const plain = toPlain(req.body || {});
      delete plain._id;
      // API-002: only writable fields survive the $set; stamps re-apply what
      // the server owns.
      const clean = sanitizeBody(plain);
      stampOwnership(clean, ctx);
      stampCompany(clean, ctx);
      // DB-003: server-owned audit timestamps on this upsert (see saveOwnedDoc).
      const ts = takeServerTimestamps(clean);

      const saved = await runInTransaction((session) =>
        updateOwnedDoc(
          req.params.id,
          ctx,
          { $set: { ...clean, ...ts.set }, $setOnInsert: { ...ts.setOnInsert } },
          // DB-002: this PUT is an upsert, so the insert branch must still
          // receive schema defaults (previously setDefaultsOnInsert:false).
          { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
          session,
        ),
      );
      runAfterSave(saved);
      sendSuccess(res, { data: toSerialized(saved) });
    } catch (err) {
      next(err);
    }
  }

  async function patch(req, res, next) {
    try {
      if (!isObjectIdHex(req.params.id)) {
        return sendError(res, 400, `Invalid id: ${req.params.id}`);
      }
      // API-005: type-check the raw payload (partial rules — a PATCH only
      // touches the paths it sends). A missing body keeps the legacy no-op; an
      // array body is still rejected.
      if (validateInput && req.body && typeof req.body === 'object') {
        const issues = validateInput(req.body, { partial: true });
        if (issues) return validationFailure(res, issues);
      }
      const ctx = await ownershipContext(req);
      const guard = await guardWrite(req.params.id, ctx);
      if (guard.status !== 0) {
        return sendError(res, guard.status, guard.error, {
          ...(guard.status === 403 ? { code: 'FORBIDDEN' } : {}),
        });
      }
      if (beforeSave) {
        const err = await beforeSave({ ...req.body, _id: req.params.id }, ctx);
        if (err) return sendError(res, 409, err, { code: 'CONFLICT' });
      }
      // API-003: give the guard the target _id so reconcileNumbers recognises
      // the record's OWN number instead of treating it as a foreign collision
      // and spuriously renumbering it on every update. The number field is
      // still only reconciled when the client sends it (partial PATCHes keep
      // the existing number untouched).
      if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
        req.body._id = req.params.id;
      }
      await runIntegrityGuards(req.body || {}, ctx);
      const plain = toPlain(req.body || {});
      delete plain._id;
      // API-002: only writable fields survive the $set; stamps re-apply what
      // the server owns.
      const clean = sanitizeBody(plain);
      stampOwnership(clean, ctx);
      stampCompany(clean, ctx);
      // DB-003: PATCH is a pure update — the server stamps `updatedAt` and a
      // client-supplied `createdAt` is dropped so creation time never moves.
      const ts = takeServerTimestamps(clean);

      const saved = await runInTransaction((session) =>
        updateOwnedDoc(
          req.params.id,
          ctx,
          { $set: { ...clean, ...ts.set } },
          { new: true, runValidators: true },
          session,
        ),
      );
      if (!saved) return sendError(res, 404, 'Not found');
      runAfterSave(saved);
      sendSuccess(res, { data: toSerialized(saved) });
    } catch (err) {
      next(err);
    }
  }

  async function remove(req, res, next) {
    try {
      if (!isObjectIdHex(req.params.id)) {
        return sendError(res, 400, `Invalid id: ${req.params.id}`);
      }
      const ctx = await ownershipContext(req);
      const guard = await guardWrite(req.params.id, ctx);
      if (guard.status !== 0) {
        return sendError(res, guard.status, guard.error, {
          ...(guard.status === 403 ? { code: 'FORBIDDEN' } : {}),
        });
      }
      const id = req.params.id;

      if (req.query.archive === 'true' || req.query.archive === '1') {
        // DB-001: validators run on the touched path only, so archiving a
        // legacy document that carries invalid data elsewhere still succeeds.
        // DB-003: an archive is a real write, so the server bumps `updatedAt`.
        const saved = await updateOwnedDoc(
          id,
          ctx,
          { $set: { archived: true, ...takeServerTimestamps({}).set } },
          { new: true, runValidators: true },
        );
        if (!saved) return sendError(res, 404, 'Not found');
        return sendSuccess(res, { data: toSerialized(saved), archived: true });
      }

      const references = await findReferences(collectionName, id, ctx.companyId);
      if (references) {
        return sendError(res, 409, 'Document is still referenced. Archive it instead of deleting.', {
          code: 'REFERENCE_EXISTS',
          conflict: true,
          references,
        });
      }

      // The delete and its side effect (e.g. removing a booking's
      // notifications) commit together, so neither can be left dangling
      // without the other (ARCH-001). The hook receives the active session.
      let doc;
      await runInTransaction(async (session) => {
        doc = await deleteOwnedDoc(id, ctx, session);
        if (doc && afterDelete) await afterDelete(doc, session);
      });
      if (!doc) return sendError(res, 404, 'Not found');
      sendSuccess(res, { deleted: true, id });
    } catch (err) {
      next(err);
    }
  }

  return { list, getOne, create, replace, patch, remove };
}
