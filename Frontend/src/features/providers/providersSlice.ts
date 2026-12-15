import { createSlice } from '@reduxjs/toolkit';
import type { ExcursionProvider } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type ProvidersState = CrudState<'providers', ExcursionProvider>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateProviders`.
const initialState: ProvidersState = {
  providers: [],
};

export const providersSlice = createSlice({
  name: 'providers',
  initialState,
  reducers: {
    ...createCrudReducers<ExcursionProvider, 'providers', 'Provider'>({
      key: 'providers',
      singular: 'Provider',
    }),
  },
});

export const {
  addProvider,
  updateProvider,
  deleteProvider,
  archiveProvider,
  restoreProvider,
  hydrateProviders,
} = providersSlice.actions;

export default providersSlice.reducer;
