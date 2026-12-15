import { logger } from '../../../utils/logger.js';
import { reportError } from '../../monitoring/services/errorTracking.js';
import { appendAuditLog, companyTarget } from '../../platform/services/auditService.js';
import { withSession } from '../../../data-foundation/transactionSupport.js';

/**
 * Deletes matching docs, but ONLY when the caller explicitly confirmed a
 * destructive replace (`allowDelete`). Without that signal the removal is
 * suppressed and counted instead, so a sync that does not prove it holds the
 * complete collection can never wipe tenant data by accident.
 *
 * Runs on the caller's session when one is passed (so it rolls back with the
 * accompanying upserts); returns the number of docs actually removed (0 when
 * suppressed). Auditing happens separately, after the transaction commits.
 */
export async function guardedDeleteMany(model, filter, { allowDelete, slice, session = null }) {
  if (!allowDelete) {
    const wouldDelete = await withSession(model.countDocuments(filter), session);
    if (wouldDelete > 0) {
      logger.warn(
        `[state] ${slice}: suppressed destructive replace - ${wouldDelete} ` +
          `${model.modelName} doc(s) would be deleted, but allowDelete was not set`,
      );
    }
    return 0;
  }
  const { deletedCount = 0 } = await withSession(model.deleteMany(filter), session);
  return deletedCount;
}

/**
 * Records an executed bulk deletion in the audit ledger. Called only AFTER the
 * surrounding transaction has committed, so the ledger never advertises a
 * deletion that was rolled back.
 */
export async function auditBulkDelete({ model, companyId, slice, deleted, wholeCollection, actor, req }) {
  if (!deleted) return;
  try {
    await appendAuditLog(
      {
        action: 'state.bulk_delete',
        severity: 'elevated',
        actor: actor || { name: '', email: '', role: '' },
        target: await companyTarget(companyId),
        detail:
          `State sync deleted ${deleted} ${model.modelName} record(s)` +
          (wholeCollection ? ' (entire collection)' : ''),
        meta: { slice, deleted, wholeCollection },
        timestamp: new Date().toISOString(),
      },
      req,
    );
  } catch (err) {
    reportError(err, { hook: 'auditBulkDelete', slice, wholeCollection });
  }
}
