/**
 * Shared primitives used across every domain: currencies, sorting and
 * profit-split enums plus the agency branding record.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

export type CurrencyCode = string;

export interface Currency {
  /** ISO-style 3-letter code, e.g. "EGP" */
  code: CurrencyCode;
  /** Symbol used when rendering amounts, e.g. "E£" */
  symbol: string;
  /** English display name */
  name: string;
  /** Arabic display name */
  nameAr?: string;
  /** True when the currency was added by the user in Settings */
  isCustom?: boolean;
}

/**
 * A user-managed tourist city / area (e.g. "Sharm El Sheikh").
 * The list is editable in Settings → Cities and feeds the hotel
 * "City / area" quick-select dropdown.
 */
export interface TouristCity {
  /** Mongo ObjectId-compatible id (24-char hex string). */
  _id: string;
  /** Canonical English name, stored on hotels. */
  nameEn: string;
  /** Optional Arabic display name. */
  nameAr?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** How the booking's profit is shared between the (up to two) employees. */
export type ProfitSplitMode = 'single' | 'equal' | 'manual';

export type SortDirection = 'asc' | 'desc';

export interface AgencyInfo {
  name: string;
  logoText?: string;
  logoUrl?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  /** Country code for phone normalization (e.g. "+20"). */
  defaultCountryCode?: string;
  email?: string;
  website?: string;
  /** Manually-set brand subtitle shown under the document title on printed
   *  invoices / vouchers (e.g. "TRAVEL & EXCURSIONS COMPANY"). Falls back to
   *  `name` when empty. */
  subtitle?: string;
}
