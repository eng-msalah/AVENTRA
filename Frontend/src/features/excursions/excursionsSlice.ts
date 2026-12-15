import { createSlice } from '@reduxjs/toolkit';
import type { Excursion } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type ExcursionsState = CrudState<'excursions', Excursion>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateExcursions`.
const initialState: ExcursionsState = {
  excursions: [],
};

export const excursionsSlice = createSlice({
  name: 'excursions',
  initialState,
  reducers: {
    ...createCrudReducers<Excursion, 'excursions', 'Excursion'>({
      key: 'excursions',
      singular: 'Excursion',
      reference: { field: 'excursionNumber', kind: 'excursion' },
    }),
  },
});

export const {
  addExcursion,
  updateExcursion,
  deleteExcursion,
  archiveExcursion,
  restoreExcursion,
  hydrateExcursions,
} = excursionsSlice.actions;

export default excursionsSlice.reducer;
