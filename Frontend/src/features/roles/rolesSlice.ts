import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

/** Default positions offered before any custom role is added. */
export const DEFAULT_ROLES = ['Sales', 'Reservation'];

const MAX_ROLES = 100;

export interface RolesState {
  /** Reusable list of employee position / role names (presets + custom). */
  roles: string[];
}

// ARCH-004: initialState is pure (the shipped defaults). Persisted roles are
// hydrated at boot via `hydrateRoles`.
const initialState: RolesState = {
  roles: [...DEFAULT_ROLES],
};

function normalizeRoles(list: string[] | undefined): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= MAX_ROLES) break;
  }
  return out;
}

export const rolesSlice = createSlice({
  name: 'roles',
  initialState,
  reducers: {
    /** Persist a custom role/position so it becomes reusable across the app. */
    rememberRole(state, action: PayloadAction<string>) {
      const trimmed = action.payload.trim();
      if (!trimmed) return;
      const key = trimmed.toLocaleLowerCase();
      const exists = state.roles.some((r) => r.toLocaleLowerCase() === key);
      if (exists) return;
      state.roles = [...state.roles, trimmed].slice(0, MAX_ROLES);
    },
    removeRole(state, action: PayloadAction<string>) {
      const key = action.payload.toLocaleLowerCase();
      state.roles = state.roles.filter((r) => r.toLocaleLowerCase() !== key);
    },
    hydrateRoles(state, action: PayloadAction<string[]>) {
      state.roles = normalizeRoles(action.payload);
    },
  },
});

export const { rememberRole, removeRole, hydrateRoles } = rolesSlice.actions;

export default rolesSlice.reducer;