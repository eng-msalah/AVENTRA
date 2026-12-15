import { describe, expect, it } from 'vitest';
import { createInitialSavedValuesState } from '../savedValuesSlice';

describe('createInitialSavedValuesState', () => {
  it('returns every SavedValues collection with its normal fresh-install defaults', () => {
    const state = createInitialSavedValuesState();

    expect(Object.keys(state).sort()).toEqual([
      'bookingSources',
      'carModels',
      'clientNames',
      'driverNames',
      'employeeNames',
      'fromLocations',
      'hotelNames',
      'toLocations',
      'tripTypes',
    ]);
    expect(state.clientNames).toEqual([]);
    expect(state.hotelNames).toEqual([]);
    expect(state.employeeNames).toEqual([]);
    expect(state.driverNames).toEqual([]);
    expect(state.carModels).toEqual([]);
    expect(state.fromLocations).toEqual([]);
    expect(state.toLocations).toEqual([]);
    expect(state.tripTypes.length).toBeGreaterThan(0);
    expect(state.bookingSources.length).toBeGreaterThan(0);
  });

  it('creates independent collection arrays for each state', () => {
    const first = createInitialSavedValuesState();
    const second = createInitialSavedValuesState();

    first.clientNames.push('Local only');
    first.tripTypes.push('Custom trip');
    first.bookingSources.push('Custom source');

    expect(second.clientNames).toEqual([]);
    expect(second.tripTypes).not.toContain('Custom trip');
    expect(second.bookingSources).not.toContain('Custom source');
  });
});
