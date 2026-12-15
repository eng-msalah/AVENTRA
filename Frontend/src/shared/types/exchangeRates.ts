import type { CurrencyCode } from './common';

/**
 * Exchange-rate snapshots fetched from the upstream provider.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

export interface ExchangeRateData {
  /** Base currency the rates are relative to (always USD internally) */
  base: CurrencyCode;
  /** Currency code -> rate relative to base (1 unit of base currency) */
  rates: Record<CurrencyCode, number>;
  /** Timestamp of the last successful fetch from the upstream API */
  lastUpdated: string;
  /** Expected time of the next upstream update */
  nextUpdate?: string;
  /** Human readable source, e.g. "open.er-api.com" */
  source: string;
}
