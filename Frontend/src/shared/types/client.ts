/**
 * Customers (clients) — the entity every service record links to.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/**
 * A client as a first-class entity. Every service record (Booking, Transfer,
 * Excursion, Flight) links to exactly one Client via `clientId`. The record
 * keeps a denormalized `clientName`/`clientPhone` snapshot for fast reads; the
 * Client document is the single source of truth for identity/statistics.
 *
 * MongoDB-style document: `_id` is a 24-char ObjectId-compatible hex string so
 * a future import into a real MongoDB database can reuse these ids as-is.
 */
export interface Client {
  /** Mongo ObjectId-compatible id (24-char hex string). */
  _id: string;
  fullName: string;
  /** Primary matching key, kept normalized for stable grouping. */
  phone?: string;
  /** Per-client country code override (e.g. "+20"). Falls back to the global setting. */
  defaultCountryCode?: string;
  /** Country-code-aware canonical digits-only phone for uniqueness checks. */
  phoneNormalized?: string;
  nationality?: string;
  /** Traveling companion of a different nationality (optional). */
  companionName?: string;
  companionNationality?: string;
  /** Free-form staff notes about this client. */
  notes?: string;
  /** Reference to the canonical Employee who created this client. Drives
   *  edit/delete scoping: salespersons may only modify their own clients.
   *  Legacy records without a creator are admin-editable only. */
  createdById?: string;
  /** Archived clients are hidden from new pickers but keep their history. */
  archived?: boolean;
  /** ISO 8601 timestamp strings. */
  createdAt: string;
  updatedAt?: string;
}
