import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RATE_CACHE_TTL_MS,
  RATE_FAILURE_COOLDOWN_MS,
  RATES_PIVOT,
  normalizeRatesSnapshot,
  ratesAgree,
  resolveCurrencyContext,
  getServerRates,
  setRateProvider,
  resetRateProvider,
  clearRateCache,
} from './exchangeRates.js';

/**
 * FIN-002 unit tests for the server-authoritative exchange-rate service. All
 * decision logic is pure; `getServerRates` is exercised with an injected
 * provider so nothing here touches the network.
 */

const RAW = {
  result: 'success',
  base_code: 'USD',
  rates: { USD: 1, EUR: 2, EGP: 48.5, GBP: 0.8 },
  time_last_update_unix: 1_700_000_000,
};

test.afterEach(() => {
  resetRateProvider();
  clearRateCache();
});

/* ── normalizeRatesSnapshot ─────────────────────────────────────── */

test('normalizeRatesSnapshot uppercases codes and derives version from unix', () => {
  const snap = normalizeRatesSnapshot({ ...RAW, rates: { usd: 1, eur: 2 } });
  assert.equal(snap.base, 'USD');
  assert.equal(snap.source, 'open.er-api.com');
  assert.deepEqual(snap.rates, { USD: 1, EUR: 2 });
  assert.equal(snap.version, new Date(1_700_000_000 * 1000).toISOString());
});

test('normalizeRatesSnapshot drops non-positive/non-numeric rates and keeps the pivot', () => {
  const snap = normalizeRatesSnapshot({ base_code: 'USD', rates: { USD: 1, EUR: -3, GBP: 'x', EGP: 0, SAR: 3.75 } });
  assert.deepEqual(snap.rates, { USD: 1, SAR: 3.75 });
});

test('normalizeRatesSnapshot injects the pivot when the payload omits it', () => {
  const snap = normalizeRatesSnapshot({ base_code: 'USD', rates: { EUR: 2 } });
  assert.equal(snap.rates[RATES_PIVOT], 1);
});

test('normalizeRatesSnapshot falls back to the utc string for version', () => {
  const snap = normalizeRatesSnapshot({ base_code: 'USD', rates: { USD: 1 }, time_last_update_utc: 'Mon, 01 Jan 2024 00:00:00 +0000' });
  assert.equal(snap.version, 'Mon, 01 Jan 2024 00:00:00 +0000');
});

test('normalizeRatesSnapshot rejects unusable payloads', () => {
  assert.equal(normalizeRatesSnapshot(null), null);
  assert.equal(normalizeRatesSnapshot({}), null);
  assert.equal(normalizeRatesSnapshot({ rates: {} }), null);
  assert.equal(normalizeRatesSnapshot({ base_code: 'USD', rates: { EUR: -1 } }), null);
});

/* ── ratesAgree ─────────────────────────────────────────────────── */

test('ratesAgree accepts identical and within-tolerance sets', () => {
  assert.equal(ratesAgree({ USD: 1, EUR: 2 }, { USD: 1, EUR: 2 }), true);
  assert.equal(ratesAgree({ USD: 1, EUR: 2.0000001 }, { USD: 1, EUR: 2 }), true);
});

test('ratesAgree rejects mismatches, non-numeric values and no overlap', () => {
  assert.equal(ratesAgree({ USD: 1, EUR: 99 }, { USD: 1, EUR: 2 }), false);
  assert.equal(ratesAgree({ USD: 1, EUR: 'x' }, { USD: 1, EUR: 2 }), false);
  assert.equal(ratesAgree({}, { USD: 1 }), false);
  assert.equal(ratesAgree(null, { USD: 1 }), false);
  assert.equal(ratesAgree({ ZZZ: 1 }, { USD: 1 }), false);
});

/* ── resolveCurrencyContext ─────────────────────────────────────── */

const snap = normalizeRatesSnapshot(RAW);

test('resolveCurrencyContext uses server rates and honours a known display currency', () => {
  const ctx = resolveCurrencyContext({ snapshot: snap, clientBaseCurrency: 'EUR' });
  assert.equal(ctx.base, 'EUR');
  assert.equal(ctx.rateSource, 'server');
  assert.equal(ctx.rates, snap.rates);
  assert.equal(ctx.ratesVersion, snap.version);
  assert.equal(ctx.ratesValidated, true);
});

test('resolveCurrencyContext falls back to the tenant base for an unknown display currency', () => {
  const ctx = resolveCurrencyContext({ snapshot: snap, clientBaseCurrency: 'ZZZ', tenantBaseCurrency: 'EGP' });
  assert.equal(ctx.base, 'EGP');
});

test('resolveCurrencyContext flags mismatched client rates but still uses the server set', () => {
  const ctx = resolveCurrencyContext({
    snapshot: snap,
    clientBaseCurrency: 'USD',
    clientRates: { USD: 1, EUR: 999999 },
  });
  assert.equal(ctx.rateSource, 'server');
  assert.equal(ctx.rates, snap.rates);
  assert.equal(ctx.ratesValidated, false);
});

test('resolveCurrencyContext marks matching client rates as validated', () => {
  const ctx = resolveCurrencyContext({ snapshot: snap, clientBaseCurrency: 'USD', clientRates: { USD: 1, EUR: 2 } });
  assert.equal(ctx.ratesValidated, true);
});

test('resolveCurrencyContext falls back to client rates when no snapshot exists', () => {
  const ctx = resolveCurrencyContext({ snapshot: null, clientBaseCurrency: 'EGP', clientRates: { USD: 1, EGP: 50 } });
  assert.equal(ctx.rateSource, 'client-fallback');
  assert.deepEqual(ctx.rates, { USD: 1, EGP: 50 });
  assert.equal(ctx.ratesValidated, false);
});

test('resolveCurrencyContext degrades to a base-only context with no rates', () => {
  const ctx = resolveCurrencyContext({ snapshot: null, clientBaseCurrency: 'EUR' });
  assert.equal(ctx.rateSource, 'none');
  assert.deepEqual(ctx.rates, {});
  assert.equal(ctx.base, 'EUR');
});

test('resolveCurrencyContext defaults the display currency to the pivot', () => {
  const ctx = resolveCurrencyContext({ snapshot: snap, clientBaseCurrency: 'not-a-code', tenantBaseCurrency: null });
  assert.equal(ctx.base, 'USD');
});

/* ── getServerRates (cache + fallback) ──────────────────────────── */

test('getServerRates normalizes the upstream payload and caches within the TTL', async () => {
  let calls = 0;
  setRateProvider(async () => { calls += 1; return RAW; });
  clearRateCache();

  const first = await getServerRates({ now: 1000 });
  const second = await getServerRates({ now: 1000 + RATE_CACHE_TTL_MS - 1 });
  assert.equal(calls, 1);
  assert.equal(first, second);
  assert.equal(first.rates.EUR, 2);

  const third = await getServerRates({ now: 1000 + RATE_CACHE_TTL_MS + 1 });
  assert.equal(calls, 2);
  assert.notEqual(third, first);
});

test('getServerRates force-refetches and returns null when the upstream fails with no cache', async () => {
  let calls = 0;
  setRateProvider(async () => { calls += 1; return RAW; });
  clearRateCache();
  await getServerRates({ now: 0 });
  await getServerRates({ force: true, now: 0 });
  assert.equal(calls, 2);

  clearRateCache();
  setRateProvider(async () => { throw new Error('offline'); });
  assert.equal(await getServerRates({ now: 0 }), null);
});

test('getServerRates backs off after a failure instead of retrying every call', async () => {
  clearRateCache();
  let calls = 0;
  setRateProvider(async () => { calls += 1; throw new Error('offline'); });
  const t0 = 1_700_000_000_000;

  assert.equal(await getServerRates({ now: t0 }), null);
  assert.equal(calls, 1);
  // Within the cooldown window: no second fetch attempted.
  assert.equal(await getServerRates({ now: t0 + RATE_FAILURE_COOLDOWN_MS - 1 }), null);
  assert.equal(calls, 1);
  // Past the cooldown: retry.
  await getServerRates({ now: t0 + RATE_FAILURE_COOLDOWN_MS + 1 });
  assert.equal(calls, 2);
});

test('getServerRates serves a stale snapshot when a refresh fails', async () => {
  clearRateCache();
  let mode = 'ok';
  setRateProvider(async () => {
    if (mode === 'fail') throw new Error('offline');
    return RAW;
  });
  const good = await getServerRates({ now: 0 });
  mode = 'fail';
  const stale = await getServerRates({ force: true, now: 10 * RATE_CACHE_TTL_MS });
  assert.equal(stale, good);
});
