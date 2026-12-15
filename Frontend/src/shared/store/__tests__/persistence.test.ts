import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { createPersistMiddleware, type PersistSpec } from '../persistence';

/**
 * ARCH-003 unit tests: the persistence middleware must persist changed slices,
 * skip unchanged ones, preserve the legacy debounce/coalescing timing, and
 * survive a throwing storage writer. Storage and the transport push are fully
 * injected here, so no DOM or network is involved.
 */

interface TestState {
  a: number[];
  b: number[];
}

const reducer = (
  state: TestState = { a: [], b: [] },
  action: { type: string; payload?: number[] },
): TestState => {
  if (action.type === 'setA') return { ...state, a: action.payload ?? [] };
  if (action.type === 'setB') return { ...state, b: action.payload ?? [] };
  return state; // 'noop' and anything else leaves state untouched
};

function buildStore(specs: PersistSpec<TestState>[], push: () => void) {
  const store = configureStore({
    reducer,
    middleware: (gdm) => gdm().concat(createPersistMiddleware<TestState>(specs, { push })),
  });
  return store;
}

/** Flushes the pending debounce + write + push so a test starts from a settled state. */
function settle(store: ReturnType<typeof buildStore>) {
  store.dispatch({ type: 'noop' });
  vi.advanceTimersByTime(300);
}

describe('ARCH-003 persistence middleware', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function specStore() {
    const persistA = vi.fn();
    const persistB = vi.fn();
    const push = vi.fn();
    const store = buildStore(
      [
        { detect: (s) => s.a, persist: (s) => persistA(s.a) },
        { detect: (s) => s.b, persist: (s) => persistB(s.b) },
      ],
      push,
    );
    return { store, persistA, persistB, push };
  }

  it('persists only the slices that changed and skips the rest', () => {
    const { store, persistA, persistB } = specStore();
    settle(store);
    persistA.mockClear();
    persistB.mockClear();

    store.dispatch({ type: 'setA', payload: [1, 2] });
    vi.advanceTimersByTime(300);

    expect(persistA).toHaveBeenCalledTimes(1);
    expect(persistA).toHaveBeenCalledWith([1, 2]);
    expect(persistB).not.toHaveBeenCalled(); // b reference never changed
  });

  it('does not persist before the debounce elapses, then writes it', () => {
    const { store, persistA } = specStore();
    settle(store);
    persistA.mockClear();

    store.dispatch({ type: 'setA', payload: [9] });
    vi.advanceTimersByTime(249);
    expect(persistA).not.toHaveBeenCalled(); // still inside the debounce window

    vi.advanceTimersByTime(51); // crosses the 250ms flush + the 0ms write tick
    expect(persistA).toHaveBeenCalledTimes(1);
    expect(persistA).toHaveBeenCalledWith([9]);
  });

  it('coalesces many changes inside the window into a single write', () => {
    const { store, persistA } = specStore();
    settle(store);
    persistA.mockClear();

    store.dispatch({ type: 'setA', payload: [1] });
    store.dispatch({ type: 'setA', payload: [2] });
    store.dispatch({ type: 'setA', payload: [3] });
    vi.advanceTimersByTime(300);

    expect(persistA).toHaveBeenCalledTimes(1); // one flush, one write
    expect(persistA).toHaveBeenCalledWith([3]); // flush reads the latest state
  });

  it('queues at most one transport push per flush', () => {
    const { store, push } = specStore();
    settle(store);
    push.mockClear();

    store.dispatch({ type: 'setA', payload: [1] });
    vi.advanceTimersByTime(300);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('still schedules a push on a flush even when no slice changed', () => {
    const { store, persistA, push } = specStore();
    settle(store);
    persistA.mockClear();
    push.mockClear();

    store.dispatch({ type: 'noop' }); // no slice changes
    vi.advanceTimersByTime(300);

    expect(persistA).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledTimes(1); // legacy pushed on every flush
  });

  it('swallows a throwing writer and never retries that slice', () => {
    const persistBad = vi.fn(() => {
      throw new Error('quota exceeded');
    });
    const persistGood = vi.fn();
    const store = buildStore(
      [
        { detect: (s) => s.a, persist: () => persistBad() },
        { detect: (s) => s.b, persist: (s) => persistGood(s.b) },
      ],
      vi.fn(),
    );
    settle(store);
    persistBad.mockClear();
    persistGood.mockClear();

    store.dispatch({ type: 'setA', payload: [1] });
    vi.advanceTimersByTime(300);
    expect(persistBad).toHaveBeenCalledTimes(1); // attempted (and threw)

    // Changing only b must NOT re-attempt the already-captured slice a.
    persistBad.mockClear();
    store.dispatch({ type: 'setB', payload: [5] });
    vi.advanceTimersByTime(300);
    expect(persistBad).not.toHaveBeenCalled();
    expect(persistGood).toHaveBeenCalledWith([5]);
  });
});
