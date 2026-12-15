import { createSlice } from '@reduxjs/toolkit';
import type { Airline } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type AirlinesState = CrudState<'airlines', Airline>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateAirlines`.
const initialState: AirlinesState = {
  airlines: [],
};

export const airlinesSlice = createSlice({
  name: 'airlines',
  initialState,
  reducers: {
    ...createCrudReducers<Airline, 'airlines', 'Airline'>({ key: 'airlines', singular: 'Airline' }),
  },
});

export const {
  addAirline,
  updateAirline,
  deleteAirline,
  archiveAirline,
  restoreAirline,
  hydrateAirlines,
} = airlinesSlice.actions;

export default airlinesSlice.reducer;
