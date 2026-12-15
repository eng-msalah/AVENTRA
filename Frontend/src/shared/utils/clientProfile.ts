import type { Booking, Transfer, Excursion, Flight, Client } from '@/shared/types';
import { isObjectId } from '@/shared/utils/ids/mongoId';
import { countryByDial } from '@/shared/utils/geo/countries';
import { normalizePhoneE164 as normalizeSharedPhoneE164 } from '@shared/validation/phone.js';

/** Normalized display-name key (legacy grouping + legacy name routes). */
export function normalizeClientName(name: unknown): string {
  if (typeof name !== 'string') return '';
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Normalized phone key used to group records into one client when a stable
 * `clientId` is not (yet) present. Digits-only, leading +/00 stripped — the
 * same style of normalization the WhatsApp / Client Statement features use, so
 * "+20 100 123 4567" and "01001234567" collapse to the same client. Falls back
 * to the normalized name when no phone exists.
 */
export function normalizePhoneKey(phone: unknown): string {
  if (typeof phone !== 'string') return '';
  let raw = phone.trim();
  if (raw.startsWith('+')) raw = raw.slice(1);
  else if (raw.startsWith('00')) raw = raw.slice(2);
  return raw.replace(/\D/g, '');
}

/**
 * Country-code-aware phone normalization that produces a canonical
 * digits-only string suitable for uniqueness comparison.
 *
 * Given a raw phone string and an optional `countryCode` (ISO 3166-1 alpha-2,
 * e.g. "EG"), strips the leading `+`/`00`, removes non-digits, and prepends the
 * country's dial prefix if the local number doesn't already start with it.
 *
 * Returns `""` when the phone is empty/unparseable.
 *
 * Examples:
 *   normalizePhoneE164('01001234567', 'EG') => '201001234567'
 *   normalizePhoneE164('+20 100 123 4567', 'EG') => '201001234567'
 *   normalizePhoneE164('1001234567', 'EG') => '201001234567'
 */
export function normalizePhoneE164(phone: unknown, countryCode?: string): string {
  return normalizeSharedPhoneE164(phone, countryCode);
}

/**
 * Compute the `phoneNormalized` field for a Client from its `phone` and
 * `defaultCountryCode` (dial-prefix style, e.g. "+20").
 */
export function computePhoneNormalized(client: Client): string | undefined {
  if (!client.phone) return undefined;
  // defaultCountryCode is stored as "+20" — find the ISO code via the dial prefix
  const iso = client.defaultCountryCode ? countryByDial(client.defaultCountryCode)?.code : undefined;
  const n = normalizePhoneE164(client.phone, iso);
  return n || undefined;
}

/**
 * Find the first non-archived client (excluding `excludeId`) whose normalized
 * phone matches the given phone + countryCode. Returns `null` when no
 * duplicate exists.
 */
export function findDuplicatePhoneClient(
  clients: Client[],
  phone: string,
  countryCode: string,
  excludeId?: string,
): Client | null {
  if (!phone.trim()) return null;
  const key = normalizePhoneE164(phone, countryCode);
  if (!key) return null;
  for (const c of clients) {
    if (c.archived) continue;
    if (excludeId && c._id === excludeId) continue;
    // Compute normalized phone from the existing client's stored fields
    const iso = c.defaultCountryCode ? countryByDial(c.defaultCountryCode)?.code : undefined;
    const cKey = normalizePhoneE164(c.phone, iso);
    if (cKey && cKey === key) return c;
  }
  return null;
}

/**
 * The key used to group a record into a client: the linked `clientId` when
 * present (post-migration this is always the case), otherwise the phone/name
 * matching key derived from the record's denormalized cache fields. Prefixes
 * make the two namespaces collision-free.
 */
export function clientMatchKey(
  clientId: unknown,
  clientName: unknown,
  clientPhone: unknown,
): string {
  if (typeof clientId === 'string' && clientId) return `id:${clientId}`;
  const phone = normalizePhoneKey(clientPhone);
  if (phone) return `phone:${phone}`;
  const name = normalizeClientName(clientName);
  return name ? `name:${name}` : '';
}

/** URL-encoded normalized name — legacy route param, kept for old bookmarks. */
export function clientProfileKey(name: string): string {
  return encodeURIComponent(normalizeClientName(name));
}

/**
 * Legacy name-based profile route. Post-migration links should use
 * `clientProfileLink(clientId, name)` (an `_id`-keyed URL) instead; this is
 * only kept so records without a stable clientId and old bookmarks still work.
 * A blank/whitespace-only name falls back to the Dashboard.
 */
export function clientProfilePath(name: string): string {
  const key = clientProfileKey(name);
  return key ? `/clients/${key}` : '/';
}

/**
 * Preferred link builder for records: uses the stable client `_id` route when
 * available, falling back to the legacy name-based route for records that
 * predate the Clients migration.
 */
export function clientProfileLink(
  clientId: string | undefined,
  name: string,
): string {
  if (clientId) return `/clients/${encodeURIComponent(clientId)}`;
  return clientProfilePath(name);
}

export interface ClientProfile {
  /**
   * Grouping key: the linked client `_id` when present (post-migration), else
   * the normalized name used by legacy records.
   */
  key: string;
  /** Stable reference to the canonical Client document (post-migration). */
  clientId?: string;
  /** Display name of the most recently seen record. */
  name: string;
  phone?: string;
  /** From the most recent record that has one. */
  defaultCountryCode?: string;
  /** From the most recent booking that has one. */
  nationality?: string;
  companionName?: string;
  companionNationality?: string;
  bookings: Booking[];
  transfers: Transfer[];
  excursions: Excursion[];
  flights: Flight[];
  /** Earliest record createdAt (ISO) */
  firstActivityDate?: string;
  /** Latest record createdAt (ISO) */
  lastActivityDate?: string;
}

function newestFirst(a: { createdAt?: string }, b: { createdAt?: string }): number {
  return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
}

type ServiceRecord = Booking | Transfer | Excursion | Flight;

function profileKeyOf(record: ServiceRecord): string {
  const name = 'clientName' in record ? record.clientName : '';
  const phone = 'clientPhone' in record ? record.clientPhone : undefined;
  return clientMatchKey(
    'clientId' in record ? record.clientId : undefined,
    name,
    phone,
  );
}

/**
 * Groups all records into client profiles. Post-migration records are grouped
 * by their stable `clientId` reference (exact and reliable); legacy records
 * without a `clientId` fall back to the same phone/name matching used by the
 * Client Statements feature. Mirrors the grouping used on the Client Profile
 * and Clients pages.
 */
export function buildClientProfiles(
  bookings: Booking[],
  transfers: Transfer[],
  excursions: Excursion[],
  flights: Flight[],
): ClientProfile[] {
  const map = new Map<string, ClientProfile>();
  const upsert = (record: ServiceRecord) => {
    const key = profileKeyOf(record);
    if (!key) return null;
    let c = map.get(key);
    if (!c) {
      const name = 'clientName' in record ? record.clientName : '';
      const phone = 'clientPhone' in record ? record.clientPhone : undefined;
      c = {
        key,
        clientId: 'clientId' in record ? record.clientId : undefined,
        name,
        phone,
        bookings: [],
        transfers: [],
        excursions: [],
        flights: [],
      };
      map.set(key, c);
    }
    if (!c.phone) {
      const phone = 'clientPhone' in record ? record.clientPhone : undefined;
      if (phone) c.phone = phone;
    }
    if (!c.defaultCountryCode && 'clientDefaultCountryCode' in record) {
      const cc = (record as { clientDefaultCountryCode?: string }).clientDefaultCountryCode;
      if (cc) c.defaultCountryCode = cc;
    }
    const id = 'clientId' in record ? record.clientId : undefined;
    if (id && !c.clientId) c.clientId = id;
    return c;
  };

  for (const b of bookings) {
    if (b && typeof b === 'object') upsert(b)?.bookings.push(b);
  }
  for (const tr of transfers) {
    if (tr && typeof tr === 'object') upsert(tr)?.transfers.push(tr);
  }
  for (const e of excursions) {
    if (e && typeof e === 'object') upsert(e)?.excursions.push(e);
  }
  for (const f of flights) {
    if (f && typeof f === 'object') upsert(f)?.flights.push(f);
  }

  const profiles = [...map.values()].sort((a, z) => a.name.localeCompare(z.name));

  for (const p of profiles) {
    const recs = [...p.bookings, ...p.transfers, ...p.excursions, ...p.flights].sort(newestFirst);
    const dates: string[] = [];
    for (const r of recs) {
      if (r.createdAt) dates.push(r.createdAt);
      if ('clientNationality' in r) {
        if (!p.nationality && r.clientNationality) p.nationality = r.clientNationality;
        if (!p.companionName && r.companionName) p.companionName = r.companionName;
        if (!p.companionNationality && r.companionNationality) p.companionNationality = r.companionNationality;
      }
      if (!p.defaultCountryCode && 'clientDefaultCountryCode' in r) {
        const cc = (r as { clientDefaultCountryCode?: string }).clientDefaultCountryCode;
        if (cc) p.defaultCountryCode = cc;
      }
    }
    if (dates.length) {
      dates.sort();
      p.firstActivityDate = dates[0];
      p.lastActivityDate = dates[dates.length - 1];
    }
    if (p.name === '') p.name = p.key;
  }

  return profiles;
}

/**
 * Resolves the profile for a URL key. Links now carry the client's ObjectId
 * `_id`; legacy links (old bookmarks / pre-migration records) still use the
 * normalized name and are matched by `key`/name.
 */
export function findClientProfile(
  clientKey: string | undefined,
  profiles: ClientProfile[],
): ClientProfile | undefined {
  let key = clientKey ?? '';
  try {
    key = decodeURIComponent(key);
  } catch {
    /* keep the raw key — bad encoding just won't match */
  }
  if (isObjectId(key)) {
    const byId = profiles.find((p) => p.clientId === key);
    if (byId) return byId;
  }
  const normalized = normalizeClientName(key);
  return profiles.find(
    (p) => p.key === normalized || normalizeClientName(p.name) === normalized,
  );
}

/**
 * Scoped lookup for the Client Profile page: filters the raw record lists down
 * to the single target client *before* any aggregation, so the full dataset is
 * never grouped into profiles (avoids re-aggregating every client on every
 * visit). URL key is an ObjectId `_id` (post-migration) or a normalized name
 * (legacy bookmarks). Aggregation itself is reused from `buildClientProfiles`.
 */
export function findClientProfileById(
  clientKey: string | undefined,
  bookings: Booking[],
  transfers: Transfer[],
  excursions: Excursion[],
  flights: Flight[],
): ClientProfile | undefined {
  let key = clientKey ?? '';
  try {
    key = decodeURIComponent(key);
  } catch {
    /* keep the raw key — bad encoding just won't match */
  }
  const isId = isObjectId(key);
  const normalized = normalizeClientName(key);

  const take = <T extends ServiceRecord>(records: T[]): T[] =>
    records.filter((r) => {
      if (!r || typeof r !== 'object') return false;
      const id = 'clientId' in r ? r.clientId : undefined;
      if (isId) return !!id && id === key;
      const name = 'clientName' in r ? r.clientName : '';
      return normalized !== '' && normalizeClientName(name) === normalized;
    });

  const profiles = buildClientProfiles(
    take(bookings),
    take(transfers),
    take(excursions),
    take(flights),
  );
  return profiles[0];
}
