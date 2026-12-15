import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export type SyncStatus =
  | 'loading' // initial cloud fetch in progress
  | 'saving' // a save is currently being sent to the cloud
  | 'saved' // everything synced to the cloud
  | 'offline' // network unavailable, changes queued locally
  | 'error' // last attempt failed (retrying in background)
  | 'conflict'; // data changed elsewhere, waiting for the user's decision

/** A record the server rejected because a newer version exists elsewhere. */
export interface SyncConflict {
  slice: string;
  id: string;
  serverUpdatedAt: string;
}

export interface SyncState {
  status: SyncStatus;
  lastSavedAt: string | null;
  lastError: string | null;
  serverUpdatedAt: string | null;
  /** Per-record conflicts reported by the last push (BOOKING-002). */
  conflicts: SyncConflict[];
  /** True while the very first cloud hydration is running. */
  hydrating: boolean;
}

const initialState: SyncState = {
  status: 'loading',
  lastSavedAt: null,
  lastError: null,
  serverUpdatedAt: null,
  conflicts: [],
  hydrating: true,
};

export const syncSlice = createSlice({
  name: 'sync',
  initialState,
  reducers: {
    syncHydrating(state, action: PayloadAction<{ hydrating: boolean }>) {
      state.hydrating = action.payload.hydrating;
    },
    syncLoading(state) {
      state.status = 'loading';
      state.lastError = null;
    },
    syncSaving(state) {
      state.status = 'saving';
      state.lastError = null;
    },
    syncSaved(state, action: PayloadAction<{ updatedAt: string | null | undefined }>) {
      state.status = 'saved';
      state.lastSavedAt = action.payload.updatedAt ?? new Date().toISOString();
      state.serverUpdatedAt = action.payload.updatedAt ?? null;
      state.lastError = null;
    },
    syncOffline(state) {
      if (state.status !== 'conflict') state.status = 'offline';
    },
    syncError(state, action: PayloadAction<{ message: string }>) {
      state.status = 'error';
      state.lastError = action.payload.message;
    },
    syncConflict(
      state,
      action: PayloadAction<{ serverUpdatedAt: string; conflicts?: SyncConflict[] }>,
    ) {
      state.status = 'conflict';
      state.serverUpdatedAt = action.payload.serverUpdatedAt;
      state.conflicts = action.payload.conflicts ?? [];
    },
    clearConflict(state) {
      if (state.status === 'conflict') state.status = 'saved';
      state.serverUpdatedAt = null;
      state.conflicts = [];
    },
  },
});

export const {
  syncHydrating,
  syncLoading,
  syncSaving,
  syncSaved,
  syncOffline,
  syncError,
  syncConflict,
  clearConflict,
} = syncSlice.actions;

export default syncSlice.reducer;
