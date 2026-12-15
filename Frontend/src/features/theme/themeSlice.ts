import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ThemeMode } from './themePreferences';

export { readStoredTheme, THEME_STORAGE_KEY } from './themePreferences';
export type { ThemeMode } from './themePreferences';

interface ThemeState {
  theme: ThemeMode;
}

const THEME_CYCLE: ThemeMode[] = ['light', 'dark', 'system'];

// ARCH-004: initialState is pure. The per-device preference is applied at boot
// via `hydrateTheme(readStoredTheme())`.
const initialState: ThemeState = { theme: 'system' };

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setTheme(state, action: PayloadAction<ThemeMode>) {
      state.theme = action.payload;
    },
    cycleTheme(state) {
      const next = THEME_CYCLE[(THEME_CYCLE.indexOf(state.theme) + 1) % THEME_CYCLE.length]!;
      state.theme = next;
    },
    hydrateTheme(state, action: PayloadAction<ThemeMode>) {
      state.theme = action.payload;
    },
  },
});

export const { setTheme, cycleTheme, hydrateTheme } = themeSlice.actions;
export default themeSlice.reducer;