import { ownershipContext } from '../../../http/middleware/ownership.js';
import { readStateSnapshot } from '../../data/services/stateSnapshotService.js';
import { syncState } from '../../data/services/stateSyncService.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

function jsonError(res, status, error, details, code) {
  return sendError(res, status, error, {
    ...(code ? { code } : {}),
    ...(details ? { errors: details } : {}),
  });
}

export async function getState(req, res) {
  try {
    const ctx = await ownershipContext(req);
    const { meta, data } = await readStateSnapshot(ctx, req.query);
    sendSuccess(res, { updatedAt: meta ? meta.updatedAt : null, data });
  } catch (err) {
    jsonError(res, err.status || 500, err.message);
  }
}

export async function syncStateSnapshot(req, res) {
  try {
    const result = await syncState(req.body || {}, {
      auth: req.auth,
      resolveOwnershipContext: () => ownershipContext(req),
      auditRequest: req,
    });
    const { ok, error, ...payload } = result.body || {};
    if (ok === false) {
      return sendError(res, result.status, error, payload);
    }
    return sendSuccess(res, payload, result.status);
  } catch (err) {
    if (err?.code === 11000 || err?.code === 11001) {
      return jsonError(res, 409, 'Duplicate value prevented by a unique constraint.');
    }
    if (err?.name === 'ValidationError' || err?.name === 'CastError') {
      const details = err.errors
        ? Object.values(err.errors).map((error) => ({ field: error.path, message: error.message }))
        : [{ field: err.path, message: err.message }];
      return jsonError(res, 400, 'Invalid payload', details, 'VALIDATION_ERROR');
    }
    jsonError(res, err.status || 500, err.message, err.details, err.code);
  }
}
