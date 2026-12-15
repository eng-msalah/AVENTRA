/**
 * Server-authoritative exchange rates (FIN-002).
 *
 * Reports must not trust base currency and rates supplied by the client: a buggy
 * or malicious caller could otherwise produce arbitrary converted totals. This
 * service makes the rate set server-owned by fetching the SAME public source the
 * web app uses (open.er-api.com, USD-pivoted) and caching it in-process.
 *
 * The pure helpers (`normalizeRatesSnapshot`, `ratesAgree`,
 * `resolveCurrencyContext`) contain all the decision logic so they can be unit
 * tested without any network. `getServerRates` is the only I/O touchpoint and
 * its provider is injectable for tests (`setRateProvider`).
 *
 * Knock-on behaviour is fail-open-by-fallback, never fail-closed: if the
 * upstream fetch fails and no cached snapshot exists, the caller's supplied
 * rates are used and the report is tagged `rateSource: 'client-fallback'` so the
 * degradation is auditable.
 */

import { logger } from '../../../utils/logger.js';

/** Internal pivot every fetched rate is relative to (mirrors the web app). */
export const RATES_PIVOT = 'USD';

/** Human/audit label for where the rates came from. */
export const RATE_SOURCE = 'open.er-api.com';

/** Upstream endpoint returning rates for every currency keyed from USD. */
export const RATE_API_URL = 'https://open.er-api.com/v6/latest/USD';

/** Freshness window for the in-process cache (mirrors the web's 1h refresh). */
export const RATE_CACHE_TTL_MS = 60 * 60 * 1000;

/** Hard timeout so a slow upstream never stalls a report request. */
export const RATE_FETCH_TIMEOUT_MS = 5000;

/**
 * After a failed fetch, suppress retries for this long. Without it, an
 * environment with no egress would re-attempt (and stall up to the timeout) on
 * every single report request.
 */
export const RATE_FAILURE_COOLDOWN_MS = 60 * 1000;

/** ISO-4217-shaped currency code (3 letters, any case). */
const CURRENCY_RE = /^[A-Z]{3}$/;

/** @type {{ snapshot: object, expiresAt: number } | null} */
let cache = null;

/** Epoch-ms of the last failed fetch (0 = no recent failure). */
let lastFailureAt = 0;

/** @type {() => Promise<unknown>} */
let provider = defaultRateProvider;

/** The real upstream fetch: returns the raw open.er-api.com JSON payload. */
async function defaultRateProvider() {
  const res = await fetch(RATE_API_URL, {
    signal: AbortSignal.timeout(RATE_FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`rates upstream HTTP ${res.status}`);
  return res.json();
}

/* ── Test seams (never used in production paths) ────────────────── */

/** Replace the upstream fetch with a deterministic stub (tests only). */
export function setRateProvider(fn) {
  if (typeof fn !== 'function') throw new TypeError('rate provider must be a function');
  provider = fn;
}

/** Restore the real upstream fetch. */
export function resetRateProvider() {
  provider = defaultRateProvider;
}

/** Drop any cached snapshot (and failure backoff) so the next read re-fetches. */
export function clearRateCache() {
  cache = null;
  lastFailureAt = 0;
}

/* ── Pure helpers ───────────────────────────────────────────────── */

/**
 * Turns a raw open.er-api.com payload into the internal snapshot, or null when
 * the payload is unusable. Only finite, strictly-positive rates survive; the
 * pivot (USD) is always present so conversions to the pivot can't 1:1 by
 * accident on an incomplete payload.
 */
export function normalizeRatesSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw.rates;
  if (!source || typeof source !== 'object') return null;

  const rates = {};
  for (const [code, value] of Object.entries(source)) {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) rates[String(code).toUpperCase()] = n;
  }
  if (Object.keys(rates).length === 0) return null;
  if (rates[RATES_PIVOT] == null) rates[RATES_PIVOT] = 1;

  const base = typeof raw.base_code === 'string' && raw.base_code
    ? raw.base_code.toUpperCase()
    : RATES_PIVOT;

  let version = null;
  if (typeof raw.time_last_update_unix === 'number' && Number.isFinite(raw.time_last_update_unix)) {
    version = new Date(raw.time_last_update_unix * 1000).toISOString();
  } else if (typeof raw.time_last_update_utc === 'string' && raw.time_last_update_utc) {
    version = raw.time_last_update_utc;
  }

  return { base, source: RATE_SOURCE, rates, version, fetchedAt: new Date().toISOString() };
}

/**
 * True when every currency the client supplied AND the server knows agree within
 * a relative tolerance. Currencies only one side has are ignored (the client map
 * may legitimately cover more/less), but a complete lack of overlap is treated
 * as unverifiable -> false.
 */
export function ratesAgree(clientRates, serverRates, { relTol = 1e-6 } = {}) {
  if (!clientRates || typeof clientRates !== 'object') return false;
  if (!serverRates || typeof serverRates !== 'object') return false;

  const shared = Object.keys(clientRates).filter((code) => code in serverRates);
  if (shared.length === 0) return false;

  for (const code of shared) {
    const c = Number(clientRates[code]);
    const s = Number(serverRates[code]);
    if (!Number.isFinite(c) || !Number.isFinite(s)) return false;
    const tolerance = Math.max(Math.abs(s), 1) * relTol;
    if (Math.abs(c - s) > tolerance) return false;
  }
  return true;
}

const normalizeCode = (value) => (typeof value === 'string' ? value.trim().toUpperCase() : '');

/**
 * Resolves the currency context a report should use, given the server snapshot
 * and the client's request.
 *
 * - Display currency: the client's chosen currency is honoured ONLY when the
 *   server can convert to it (a 3-letter code present in the authoritative set);
 *   otherwise it falls back to the tenant's stored base currency, then USD.
 * - Rates: the server snapshot wins whenever available (the client's set is used
 *   only as an offline fallback). `ratesValidated` records whether a supplied
 *   client set matched the server set, for audit.
 *
 * @returns {{ base:string, rates:object, rateSource:'server'|'client-fallback'|'none',
 *             ratesVersion:string|null, ratesValidated:boolean }}
 */
export function resolveCurrencyContext({ snapshot, tenantBaseCurrency, clientBaseCurrency, clientRates } = {}) {
  const serverRates = snapshot?.rates && typeof snapshot.rates === 'object' ? snapshot.rates : null;
  const clientCode = normalizeCode(clientBaseCurrency);
  const tenantCode = normalizeCode(tenantBaseCurrency);
  const known = (code) => !serverRates || code in serverRates;

  let base = null;
  if (CURRENCY_RE.test(clientCode) && known(clientCode)) base = clientCode;
  if (!base && CURRENCY_RE.test(tenantCode) && known(tenantCode)) base = tenantCode;
  if (!base) base = RATES_PIVOT;

  const hasClientRates = !!clientRates
    && typeof clientRates === 'object'
    && Object.keys(clientRates).length > 0;

  if (serverRates) {
    return {
      base,
      rates: serverRates,
      rateSource: 'server',
      ratesVersion: snapshot.version || snapshot.fetchedAt || null,
      ratesValidated: !hasClientRates || ratesAgree(clientRates, serverRates),
    };
  }

  if (hasClientRates) {
    return {
      base,
      rates: clientRates,
      rateSource: 'client-fallback',
      ratesVersion: null,
      ratesValidated: false,
    };
  }

  return { base, rates: {}, rateSource: 'none', ratesVersion: null, ratesValidated: false };
}

/* ── Rate retrieval (cached I/O) ────────────────────────────────── */

/**
 * Returns the current server rate snapshot, fetching and caching it on demand.
 * Serves a stale cached snapshot if a refresh fails; returns null only when
 * there is neither a fresh fetch nor a cached copy (caller then falls back to
 * client-supplied rates).
 *
 * @param {{ force?:boolean, now?:number }} [opts]
 */
export async function getServerRates({ force = false, now = Date.now() } = {}) {
  if (!force && cache && cache.expiresAt > now) return cache.snapshot;
  // Back off after a recent failure so an offline environment doesn't stall
  // every report request on the fetch timeout.
  if (!force && lastFailureAt && now - lastFailureAt < RATE_FAILURE_COOLDOWN_MS) {
    return cache?.snapshot ?? null;
  }

  try {
    const snapshot = normalizeRatesSnapshot(await provider());
    if (!snapshot) throw new Error('rates upstream payload was unusable');
    cache = { snapshot, expiresAt: now + RATE_CACHE_TTL_MS };
    lastFailureAt = 0;
    return snapshot;
  } catch (err) {
    logger.warn(`[exchangeRates] fetch failed: ${err?.message || err}`);
    lastFailureAt = now;
    return cache?.snapshot ?? null;
  }
}

export default {
  RATES_PIVOT,
  RATE_SOURCE,
  RATE_API_URL,
  RATE_CACHE_TTL_MS,
  RATE_FETCH_TIMEOUT_MS,
  RATE_FAILURE_COOLDOWN_MS,
  normalizeRatesSnapshot,
  ratesAgree,
  resolveCurrencyContext,
  getServerRates,
  setRateProvider,
  resetRateProvider,
  clearRateCache,
};
