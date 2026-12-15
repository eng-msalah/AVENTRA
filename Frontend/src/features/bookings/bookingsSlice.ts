import { createSlice } from '@reduxjs/toolkit';
import type { Booking } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type BookingsState = CrudState<'bookings', Booking>;

// ARCH-004: initialState is pure. Cached data is hydrated at boot by
// `hydrateFromStorage` (store/hydrate.ts) via the `hydrateBookings` action.
const initialState: BookingsState = {
  bookings: [],
};

export const bookingsSlice = createSlice({
  name: 'bookings',
  initialState,
  reducers: {
    ...createCrudReducers<Booking, 'bookings', 'Booking'>({
      key: 'bookings',
      singular: 'Booking',
      reference: { field: 'bookingNumber', kind: 'booking' },
    }),
  },
});

export const {
  addBooking,
  updateBooking,
  deleteBooking,
  archiveBooking,
  restoreBooking,
  hydrateBookings,
} = bookingsSlice.actions;

export default bookingsSlice.reducer;
