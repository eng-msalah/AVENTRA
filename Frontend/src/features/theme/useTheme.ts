import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { cycleTheme, setTheme, type ThemeMode } from './themeSlice';
import { resolveTheme } from './themePreferences';
import { useSystemThemePreference } from './useSystemThemePreference';

export function useTheme() {
  const dispatch = useAppDispatch();
  const mode = useAppSelector((state) => state.theme.theme);
  const prefersDark = useSystemThemePreference();
  const resolvedTheme = resolveTheme(mode, prefersDark);

  const setMode = useCallback((nextMode: ThemeMode) => {
    dispatch(setTheme(nextMode));
  }, [dispatch]);

  const cycleMode = useCallback(() => {
    dispatch(cycleTheme());
  }, [dispatch]);

  return { mode, resolvedTheme, setMode, cycleMode };
}
