import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { ExchangeRateData } from '@/shared/types';
import { saveRatesState } from '@/shared/utils/storage';
import { exchangeRatesApi } from './exchangeRatesApi';

export type RatesStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export interface ExchangeRatesState {
  data: ExchangeRateData | null;
  /** When the app last fetched (or loaded cached) rates */
  lastFetchedAt: string | null;
  status: RatesStatus;
  error: string | null;
}

export const STALE_AFTER_MS = 30 * 60 * 1000; // 30 minutes

export interface PersistedRatesState {
  data: ExchangeRateData | null;
  lastFetchedAt: string | null;
  status: RatesStatus;
}

// ARCH-004: initialState is pure. Persisted rates are hydrated at boot via
// `hydrateRates` (and the RTK Query cache is seeded from the hydrated state).
const initialState: ExchangeRatesState = {
  data: null,
  lastFetchedAt: null,
  status: 'idle',
  error: null,
};

export const exchangeRatesSlice = createSlice({
  name: 'exchangeRates',
  initialState,
  reducers: {
    hydrateRates(state, action: PayloadAction<PersistedRatesState | null>) {
      const persisted = action.payload;
      state.data = persisted?.data ?? null;
      state.lastFetchedAt = persisted?.lastFetchedAt ?? null;
      state.status = persisted?.data ? 'succeeded' : 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(exchangeRatesApi.endpoints.getRates.matchPending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addMatcher(
        exchangeRatesApi.endpoints.getRates.matchFulfilled,
        (state, action) => {
          state.data = action.payload;
          state.status = 'succeeded';
          state.lastFetchedAt = new Date().toISOString();
          state.error = null;
          const toPersist: PersistedRatesState = {
            data: action.payload,
            lastFetchedAt: state.lastFetchedAt,
            status: 'succeeded',
          };
          saveRatesState(toPersist);
        },
      )
      .addMatcher(
        exchangeRatesApi.endpoints.getRates.matchRejected,
        (state, action) => {
          const message = action.error?.message ?? '';
          if (message === 'Aborted') {
            // Subscription cleanup, not a real failure.
            state.status = state.data ? 'succeeded' : 'idle';
            state.error = null;
          } else {
            state.status = 'failed';
            state.error = message || 'Failed to fetch exchange rates';
          }
        },
      );
  },
});

export const { hydrateRates } = exchangeRatesSlice.actions;

export default exchangeRatesSlice.reducer;
