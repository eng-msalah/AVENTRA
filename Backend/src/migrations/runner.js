export async function getApplied(db) {
  if (!db?.collection) return { keys: () => new Set() };
  const ledger = db.collection('_migrations');
  const rows = await ledger.find({}, { projection: { _id: 1 } }).toArray();
  return { keys: () => new Set(rows.map((row) => String(row._id))) };
}

export function planMigrations(registry, applied = []) {
  const appliedIds = applied instanceof Set ? applied : new Set(applied);
  return {
    pending: registry.filter((migration) => !appliedIds.has(migration.id)),
    applied: registry.filter((migration) => appliedIds.has(migration.id)),
  };
}
