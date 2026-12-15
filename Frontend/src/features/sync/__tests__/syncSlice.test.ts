import { describe, it, expect } from 'vitest';
import reducer, {
  syncConflict,
  clearConflict,
  syncSaved,
  type SyncState,
} from '../syncSlice';

const initial = (): SyncState => reducer(undefined, { type: '@@init' }) as SyncState;

describe('syncSlice conflict handling (BOOKING-002)', () => {
  it('starts with no conflicts', () => {
    expect(initial().conflicts).toEqual([]);
    expect(initial().status).toBe('loading');
  });

  it('records per-record conflicts on syncConflict', () => {
    const conflicts = [
      { slice: 'bookings', id: 'a'.repeat(24), serverUpdatedAt: '2026-01-01T00:00:00.000Z' },
    ];
    const state = reducer(initial(), syncConflict({ serverUpdatedAt: 'base', conflicts }));
    expect(state.status).toBe('conflict');
    expect(state.serverUpdatedAt).toBe('base');
    expect(state.conflicts).toEqual(conflicts);
  });

  it('defaults conflicts to empty when a legacy conflict omits them', () => {
    const state = reducer(initial(), syncConflict({ serverUpdatedAt: 'base' }));
    expect(state.status).toBe('conflict');
    expect(state.conflicts).toEqual([]);
  });

  it('clears conflicts on clearConflict', () => {
    const conflicts = [
      { slice: 'clients', id: 'b'.repeat(24), serverUpdatedAt: '2026-01-01T00:00:00.000Z' },
    ];
    const conflicted = reducer(initial(), syncConflict({ serverUpdatedAt: 'base', conflicts }));
    const cleared = reducer(conflicted, clearConflict());
    expect(cleared.status).toBe('saved');
    expect(cleared.conflicts).toEqual([]);
  });

  it('keeps syncSaved independent of conflicts', () => {
    const state = reducer(initial(), syncSaved({ updatedAt: 'v2' }));
    expect(state.status).toBe('saved');
    expect(state.conflicts).toEqual([]);
  });
});
