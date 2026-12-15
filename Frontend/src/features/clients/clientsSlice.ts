import { createSlice } from '@reduxjs/toolkit';
import type { Client } from '@/shared/types';
import { createCrudReducers, type CrudState } from '@/shared/store/createCrudSlice';

export type ClientsState = CrudState<'clients', Client>;

// ARCH-004: initialState is pure; hydrated at boot via `hydrateClients`.
const initialState: ClientsState = {
  clients: [],
};

export const clientsSlice = createSlice({
  name: 'clients',
  initialState,
  reducers: {
    ...createCrudReducers<Client, 'clients', 'Client'>({ key: 'clients', singular: 'Client' }),
  },
});

export const {
  addClient,
  updateClient,
  deleteClient,
  archiveClient,
  restoreClient,
  hydrateClients,
} = clientsSlice.actions;

export default clientsSlice.reducer;
