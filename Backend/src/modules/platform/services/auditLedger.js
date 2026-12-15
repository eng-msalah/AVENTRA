import AuditLog from '../../audit/models/AuditLog.js';
import { cleanBlockValue, computeBlockHash } from './auditHash.js';
import { deriveHistoricalEvents } from './auditHistory.js';

/**
 * Sequential append queue so concurrent writes chain correctly (the unique
 * `seq` index would otherwise abort a second attempt).
 */
let tail = Promise.resolve();

/** The real append primitive — reads the current tip and inserts the block. */
async function appendBlock(block, req) {
  const dedupe = await AuditLog.findOne({
    action: block.action,
    'target.ref': block.target?.ref || '',
    timestamp: block.timestamp,
  })
    .select('_id seq hash')
    .lean();
  if (dedupe) return { _id: dedupe._id, seq: dedupe.seq, hash: dedupe.hash, deduped: true };

  const latest = await AuditLog.findOne().sort({ seq: -1 }).select('seq hash').lean();
  const next = {
    seq: (latest?.seq ?? 0) + 1,
    previousHash: latest?.hash ?? '0',
    timestamp: block.timestamp || new Date().toISOString(),
    ip: block.ip ?? req?.ip ?? '',
    userAgent: block.userAgent ?? req?.headers?.['user-agent'] ?? '',
    ...block,
  };
  const cleaned = cleanBlockValue(next);
  cleaned.hash = computeBlockHash(cleaned);
  const doc = await AuditLog.create(cleaned);
  return doc.toJSON();
}

/**
 * Appends a governance event to the ledger (chain-safe, ordered via `tail`).
 *
 * @param {object} entry { action, severity, actor, target, detail, meta, timestamp, ip, userAgent }
 * @param {object} [req] Express request — ip + user-agent are copied from it.
 */
export function appendAuditLog(entry, req) {
  tail = tail.then(() => appendBlock(entry, req));
  return tail;
}

/**
 * Seeds the ledger once from real lifecycle documents (no-op afterwards).
 * Guarded by the append queue so it can never race an in-flight mutation.
 */
export function bootstrapAuditTrail() {
  tail = tail.then(async () => {
    const existing = await AuditLog.countDocuments();
    if (existing > 0) return { seeded: false, events: 0 };
    const events = await deriveHistoricalEvents();
    let appended = 0;
    for (const event of events) {
      const res = await appendBlock(event);
      if (!res.deduped) appended += 1;
    }
    return { seeded: appended > 0, events: appended };
  });
  return tail;
}
