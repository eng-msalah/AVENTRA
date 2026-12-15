import { createHash } from 'node:crypto';

/** Deterministic JSON stringification (sorted keys) used for the block hash. */
function stableStringify(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256hex(input) {
  return createHash('sha256').update(String(input), 'utf8').digest('hex');
}

/**
 * Recursively normalizes a value so that what gets hashed is byte-identical to
 * what gets stored (MongoDB never persists `undefined`, so leaving
 * `undefined`/`NaN` in the hash input would break every later verification).
 */
export function cleanBlockValue(value) {
  if (value === null) return null;
  if (value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return '';
  if (Array.isArray(value)) return value.map(cleanBlockValue);
  if (typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      const cleaned = cleanBlockValue(value[key]);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }
  return value;
}

/** Computes the block hash over the canonical concatenation of all fields. */
export function computeBlockHash(block) {
  const actor = block.actor || {};
  const target = block.target || {};
  const canonical = [
    block.seq,
    block.action,
    block.severity,
    actor.name,
    actor.email,
    actor.role,
    target.kind,
    target.label,
    target.ref,
    block.detail,
    stableStringify(block.meta || {}),
    block.ip,
    block.userAgent,
    block.timestamp,
    block.previousHash,
  ].join('\u0001');
  return sha256hex(canonical);
}
