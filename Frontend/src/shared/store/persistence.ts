import type { Middleware } from '@reduxjs/toolkit';

/**
 * ARCH-003: declarative state-persistence middleware.
 *
 * Replaces the hand-rolled block that used to live in `store.ts` — a 250ms
 * debounced `store.subscribe` closure holding 18 module-level `prev*` globals
 * plus a `persistTimer`/`pushQueued` pair. That version was fragile: adding or
 * removing a slice meant hand-editing several lines (a missed capture left the
 * slice unpersisted), the change-detection state was shared globally across
 * the whole module, and none of it could be tested without booting the app.
 *
 * Here the mechanism is generic and declarative. A caller supplies a list of
 * {@link PersistSpec}s — each a pure projection (`detect`) plus a storage
 * writer (`persist`) — and this factory returns a single Redux middleware that
 * mirrors changed slices to storage and schedules a coalesced transport push.
 * All mutable machinery (debounce timer, last-seen references, push coalescing)
 * lives inside the returned closure, so there are no module-level globals and
 * every instance is independent and injectable in tests.
 *
 * Timing is identical to the legacy implementation:
 *  - the first change schedules ONE flush 250ms later; further changes inside
 *    that window are folded into it (a non-resetting coalescing timer, NOT a
 *    lodash-style debounce that would starve under a continuous stream);
 *  - each changed slice is written on a separate `setTimeout(0)` so a large
 *    dataset is spread across macrotasks instead of blocking the main thread;
 *  - at most one transport push is queued per flush, `pushDelayMs` later.
 *
 * The transport (`push`) is injected and heavily guarded by its caller (see
 * `cloudSync.requestPush`), so a push that finds nothing to do is a no-op.
 */

/** One persisted slice: how to detect change, and how to write it. */
export interface PersistSpec<TRoot> {
  /**
   * Value whose *reference* change marks the slice dirty (compared with
   * `!==`, matching how RTK replaces array/object references on update).
   */
  detect: (state: TRoot) => unknown;
  /**
   * Storage writer. Receives the whole root state captured at flush time so it
   * can derive whatever shape it needs to serialise. A throwing writer is
   * swallowed so localStorage quota errors can never break the app.
   */
  persist: (state: TRoot) => void;
}

export interface PersistOptions {
  /** Debounce before a flush reads state and schedules writes. Default 250. */
  debounceMs?: number;
  /** Delay before the coalesced transport push. Default 50. */
  pushDelayMs?: number;
  /** Coalesced transport push (e.g. cloud sync). */
  push: () => void;
}

/** Default debounce before a flush (matches the legacy `store.subscribe`). */
const DEFAULT_DEBOUNCE_MS = 250;
/** Default delay before the coalesced transport push. */
const DEFAULT_PUSH_DELAY_MS = 50;

export function createPersistMiddleware<TRoot>(
  specs: readonly PersistSpec<TRoot>[],
  options: PersistOptions,
): Middleware {
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const pushDelayMs = options.pushDelayMs ?? DEFAULT_PUSH_DELAY_MS;
  const { push } = options;

  // Per-instance change-detection state (was 18 module-level `prev*` globals).
  // One slot per spec; `undefined` matches the legacy first-flush semantics.
  const prev: unknown[] = specs.map(() => undefined);
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  let pushQueued = false;

  return (storeApi) => (next) => (action) => {
    const result = next(action);

    // Coalesce everything dispatched inside the debounce window into one flush
    // (the legacy timer did not reset on subsequent changes).
    if (flushTimer) return result;
    flushTimer = setTimeout(() => {
      flushTimer = undefined;
      const state = storeApi.getState() as TRoot;
      const shouldPush = !pushQueued;
      pushQueued = true;

      specs.forEach((spec, index) => {
        const value = spec.detect(state);
        if (value === prev[index]) return; // unchanged: skip this slice
        setTimeout(() => {
          try {
            spec.persist(state);
          } catch {
            // localStorage quota errors etc. must never break the app.
          }
          // Capture after writing (and even on failure) so a bad slice never
          // retries every flush — matching the legacy `persistSlice` order.
          prev[index] = value;
        }, 0);
      });

      if (shouldPush) {
        // Give the localStorage writes a beat to finish, then push to cloud.
        setTimeout(() => {
          pushQueued = false;
          push();
        }, pushDelayMs);
      }
    }, debounceMs);

    return result;
  };
}
