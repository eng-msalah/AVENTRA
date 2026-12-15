// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * ARCH-003 regression: the real store must still repopulate the offline cache
 * from localStorage on boot, and must write changed slices back to it. This
 * exercises the declarative persistence middleware against the genuine
 * configureStore wiring (not a stand-in), seeded through real localStorage.
 *
 * Modules are reset per test so each test gets a fresh store built from its own
 * seeded cache. Timers are faked so the boot-time flush is fully controlled and
 * no transport push can escape to the network.
 */

const BOOKINGS_KEY = 'silvertours.bookings.v1';
const CLIENTS_KEY = 'silvertours.clients.v1';

// 24-char hex ids so the loaders keep them as-is (they regenerate non-ObjectIds).
const CLIENT_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const NEW_CLIENT_ID = 'cccccccccccccccccccccccc';
const BOOKING_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';

function seedStorage(): void {
  localStorage.clear();
  localStorage.setItem(
    BOOKINGS_KEY,
    JSON.stringify([
      {
        _id: BOOKING_ID,
        clientId: CLIENT_ID, // linked to the seeded client so migration adds no extra
        clientName: 'Ada',
        hotelName: 'H1',
        bookingNumber: '1111111111',
        createdAt: '2025-06-01T00:00:00.000Z',
      },
    ]),
  );
  localStorage.setItem(
    CLIENTS_KEY,
    JSON.stringify([{ _id: CLIENT_ID, fullName: 'Ada', createdAt: '2025-06-01T00:00:00.000Z' }]),
  );
}

describe('store persistence (ARCH-003)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    seedStorage();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('repopulates the offline cache into store state on boot', async () => {
    const { store } = await import('../store');

    const bookings = store.getState().bookings.bookings;
    expect(bookings).toHaveLength(1);
    expect(bookings[0]._id).toBe(BOOKING_ID);

    const clients = store.getState().clients.clients;
    expect(clients).toHaveLength(1);
    expect(clients[0]._id).toBe(CLIENT_ID);
  });

  it('writes a changed slice back to localStorage', async () => {
    const { store } = await import('../store');
    const { addClient } = await import('@/features/clients/clientsSlice');

    store.dispatch(
      addClient({ _id: NEW_CLIENT_ID, fullName: 'Bob', createdAt: '2025-06-01T00:00:00.000Z' }),
    );
    // Flush the debounce (250ms), the 0ms storage write, and the 50ms push.
    vi.advanceTimersByTime(250);
    vi.advanceTimersByTime(50);

    const written = JSON.parse(localStorage.getItem(CLIENTS_KEY) ?? '[]');
    expect(written).toHaveLength(2);
    expect(written[0]._id).toBe(NEW_CLIENT_ID); // add unshifts, matching the slice
    expect(written[1]._id).toBe(CLIENT_ID);

    // The transport push is a guarded no-op while unauthenticated, so the sync
    // slice never leaves its idle state and nothing reaches the network.
    expect(store.getState().sync.status).not.toBe('saving');
  });
});
