const MONGO_URI_CREDS = /\b(mongodb(?:\+srv)?:\/\/)([^\s@/]+)@/gi;
const REDACTED_AUTH = '$1[REDACTED]@';

export function sanitizeSensitiveText(value) {
  if (typeof value !== 'string' || value.length === 0) return value;
  if (!value.includes('mongodb')) return value;
  return value.replace(MONGO_URI_CREDS, REDACTED_AUTH);
}

function isPlainObject(value) {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function sanitizeErrorForReporting(value, seen = new WeakSet()) {
  if (value == null) return value;
  if (typeof value === 'string') return sanitizeSensitiveText(value);
  if (typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (value instanceof Error) {
    const clone = new Error(sanitizeSensitiveText(String(value.message || '')));
    clone.name = value.name || 'Error';
    if (typeof value.stack === 'string') clone.stack = sanitizeSensitiveText(value.stack);
    if (Object.prototype.hasOwnProperty.call(value, 'cause')) {
      try { clone.cause = sanitizeErrorForReporting(value.cause, seen); } catch { /* ignore */ }
    }
    for (const key of Reflect.ownKeys(value)) {
      if (key === 'name' || key === 'message' || key === 'stack' || key === 'cause') continue;
      try {
        const desc = Object.getOwnPropertyDescriptor(value, key);
        if (!desc || ('get' in desc && typeof desc.get === 'function' && !('value' in desc))) continue;
        clone[key] = sanitizeErrorForReporting(value[key], seen);
      } catch {
        // ignore unreadable property
      }
    }
    return clone;
  }

  if (Array.isArray(value)) return value.map((item) => sanitizeErrorForReporting(item, seen));
  if (value instanceof Date || value instanceof RegExp || Buffer.isBuffer?.(value)) return value;

  if (isPlainObject(value)) {
    const out = {};
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string') continue;
      try { out[key] = sanitizeErrorForReporting(value[key], seen); } catch { /* ignore */ }
    }
    return out;
  }

  // Non-plain objects (e.g. Mongo driver objects) - return a shallow sanitized plain copy when safe.
  const out = {};
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') continue;
    try {
      const v = value[key];
      if (typeof v === 'function') continue;
      out[key] = sanitizeErrorForReporting(v, seen);
    } catch { /* ignore */ }
  }
  return Object.keys(out).length ? out : sanitizeSensitiveText(String(value));
}
