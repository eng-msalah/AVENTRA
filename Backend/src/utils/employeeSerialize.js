/**
 * Safe serialization for Employee documents.
 *
 * Employees double as login accounts, so raw documents carry `passwordHash`
 * (a bcrypt hash) plus account-managed fields (`role`, `active`). This helper
 * strips the hash and normalizes ids before a document leaves the server.
 * Credential/account fields (`role`, `active`) are included so the directory
 * can display account state, but the password hash is NEVER emitted.
 */
export function toEmployeeJson(emp) {
  if (!emp) return null;
  const plain = typeof emp.toObject === 'function'
    ? emp.toObject()
    : { ...emp };
  delete plain.passwordHash;
  delete plain.sessionVersion;
  return {
    ...plain,
    _id: String(emp._id),
    companyId: emp.companyId ? String(emp.companyId) : emp.companyId ?? undefined,
  };
}

/** Drops credential fields from an incoming (client-supplied) employee doc. */
export function stripEmployeeSecrets(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const plain = { ...doc };
  delete plain.passwordHash;
  delete plain.password;
  delete plain.sessionVersion;
  delete plain.role;
  delete plain.active;
  return plain;
}
