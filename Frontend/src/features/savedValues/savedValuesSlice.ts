import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

/** Field categories that get reusable autocomplete memory. */
export type SavedValueCategory =
  | 'clientNames'
  | 'hotelNames'
  | 'employeeNames'
  | 'driverNames'
  | 'carModels'
  | 'tripTypes'
  | 'bookingSources'
  | 'fromLocations'
  | 'toLocations';

export interface SavedValuesState {
  clientNames: string[];
  hotelNames: string[];
  employeeNames: string[];
  driverNames: string[];
  carModels: string[];
  tripTypes: string[];
  bookingSources: string[];
  fromLocations: string[];
  toLocations: string[];
}

const MAX_PER_CATEGORY = 100;

/** Match the storage hydration contract for untrusted persisted/cloud values. */
function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, MAX_PER_CATEGORY);
}

/** Starter trip types offered on a fresh install; users can type their own. */
const DEFAULT_TRIP_TYPES = [
  'Pyramids & Sphinx',
  'Sound & Light Show',
  'Luxor Day Trip',
  'Nile Cruise',
  'Desert Safari',
  'Hurghada / Red Sea',
  'Alexandria Day Trip',
  'Cairo Museum Tour',
  'Siwa Oasis',
  'Dahab / South Sinai',
];

function seedTripTypes(stored: unknown): string[] {
  const list = normalizeStringList(stored);
  if (list.length > 0) return list;
  return [...DEFAULT_TRIP_TYPES];
}

/** Starter booking sources offered on a fresh install; users can type their own. */
const DEFAULT_BOOKING_SOURCES = [
  'Booking.com',
  'Expedia',
  'Agoda',
  'Direct',
  'Phone Call',
  'Walk-in',
  'Travel Agency',
];

function seedBookingSources(stored: unknown): string[] {
  const list = normalizeStringList(stored);
  if (list.length > 0) return list;
  return [...DEFAULT_BOOKING_SOURCES];
}

/** Creates a complete, fresh SavedValues state with the standard starter lists. */
export function createInitialSavedValuesState(): SavedValuesState {
  return {
    clientNames: [],
    hotelNames: [],
    employeeNames: [],
    driverNames: [],
    carModels: [],
    tripTypes: seedTripTypes([]),
    bookingSources: seedBookingSources([]),
    fromLocations: [],
    toLocations: [],
  };
}

// ARCH-004: initialState is pure. Seeded defaults (tripTypes/bookingSources)
// are derived from empty inputs, not localStorage. Persisted values are
// hydrated at boot via `hydrateSavedValues`.
const initialState: SavedValuesState = createInitialSavedValuesState();

function mergeValues(existing: string[], incoming: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const raw of [...existing, ...incoming]) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(trimmed);
    if (merged.length >= MAX_PER_CATEGORY) break;
  }
  return merged;
}

export const savedValuesSlice = createSlice({
  name: 'savedValues',
  initialState,
  reducers: {
    rememberValues(
      state,
      action: PayloadAction<{ category: SavedValueCategory; values: string[] }>,
    ) {
      const { category, values } = action.payload;
      state[category] = mergeValues(state[category], values);
    },
    hydrateSavedValues(state, action: PayloadAction<Partial<SavedValuesState>>) {
      state.clientNames = normalizeStringList(action.payload.clientNames);
      state.hotelNames = normalizeStringList(action.payload.hotelNames);
      state.employeeNames = normalizeStringList(action.payload.employeeNames);
      state.driverNames = normalizeStringList(action.payload.driverNames);
      state.carModels = normalizeStringList(action.payload.carModels);
      state.tripTypes = seedTripTypes(action.payload.tripTypes);
      state.bookingSources = seedBookingSources(action.payload.bookingSources);
      state.fromLocations = normalizeStringList(action.payload.fromLocations);
      state.toLocations = normalizeStringList(action.payload.toLocations);
    },
  },
});

export const { rememberValues, hydrateSavedValues } = savedValuesSlice.actions;

export default savedValuesSlice.reducer;
