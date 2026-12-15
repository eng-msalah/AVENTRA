import AuditLog from '../../audit/models/AuditLog.js';
import { computeBlockHash } from './auditHash.js';

/** Verifies every block hash + the previous-hash chain links. */
export async function verifyAuditChain() {
  const blocks = await AuditLog.find({}).sort({ seq: 1 }).lean();
  let previousHash = '0';
  let expectSeq = 1;
  for (const block of blocks) {
    if (block.seq !== expectSeq) {
      return { valid: false, blocksChecked: blocks.length, rootSeq: null, rootHash: null, failure: `seq gap at ${block.seq}`, verifiedAt: new Date().toISOString() };
    }
    if (block.previousHash !== previousHash) {
      return { valid: false, blocksChecked: blocks.length, rootSeq: null, rootHash: null, failure: `link broken at #${block.seq}`, verifiedAt: new Date().toISOString() };
    }
    if (computeBlockHash(block) !== block.hash) {
      return { valid: false, blocksChecked: blocks.length, rootSeq: null, rootHash: null, failure: `hash mismatch at #${block.seq}`, verifiedAt: new Date().toISOString() };
    }
    previousHash = block.hash;
    expectSeq += 1;
  }
  const last = blocks[blocks.length - 1];
  return {
    valid: true,
    blocksChecked: blocks.length,
    rootSeq: last?.seq ?? 0,
    rootHash: last?.hash ?? '0',
    verifiedAt: new Date().toISOString(),
  };
}
