import { createSlice } from '@reduxjs/toolkit';
import type { Hotel } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type HotelsState = CrudState<'hotels', Hotel>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateHotels`.
const initialState: HotelsState = {
  hotels: [],
};

export const hotelsSlice = createSlice({
  name: 'hotels',
  initialState,
  reducers: {
    ...createCrudReducers<Hotel, 'hotels', 'Hotel'>({ key: 'hotels', singular: 'Hotel' }),
  },
});

export const {
  addHotel,
  updateHotel,
  deleteHotel,
  archiveHotel,
  restoreHotel,
  hydrateHotels,
} = hotelsSlice.actions;

export default hotelsSlice.reducer;
