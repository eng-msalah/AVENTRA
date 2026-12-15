import { createSlice } from '@reduxjs/toolkit';
import type { Flight } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type FlightsState = CrudState<'flights', Flight>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateFlights`.
const initialState: FlightsState = {
  flights: [],
};

export const flightsSlice = createSlice({
  name: 'flights',
  initialState,
  reducers: {
    ...createCrudReducers<Flight, 'flights', 'Flight'>({
      key: 'flights',
      singular: 'Flight',
      reference: { field: 'flightNumber', kind: 'flight' },
    }),
  },
});

export const {
  addFlight,
  updateFlight,
  deleteFlight,
  archiveFlight,
  restoreFlight,
  hydrateFlights,
} = flightsSlice.actions;

export default flightsSlice.reducer;
