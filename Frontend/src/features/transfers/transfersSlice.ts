import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { Transfer } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type TransfersState = CrudState<'transfers', Transfer>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateTransfers`.
const initialState: TransfersState = {
  transfers: [],
};

export const transfersSlice = createSlice({
  name: 'transfers',
  initialState,
  reducers: {
    ...createCrudReducers<Transfer, 'transfers', 'Transfer'>({
      key: 'transfers',
      singular: 'Transfer',
      reference: { field: 'transferNumber', kind: 'transfer' },
    }),
    /** Removes the car reference from every transfer that used it (used when a
     *  car is hard-deleted so transfers keep their data but lose the link). */
    detachCar(state, action: PayloadAction<string>) {
      state.transfers = state.transfers.map((t) =>
        t.carId === action.payload ? { ...t, carId: '' } : t,
      );
    },
  },
});

export const {
  addTransfer,
  updateTransfer,
  deleteTransfer,
  archiveTransfer,
  restoreTransfer,
  detachCar,
  hydrateTransfers,
} = transfersSlice.actions;

export default transfersSlice.reducer;
