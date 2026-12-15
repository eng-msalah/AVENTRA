import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { applyTheme, writeStoredTheme } from './themePreferences';
import { useTheme } from './useTheme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { mode, resolvedTheme } = useTheme();

  useLayoutEffect(() => {
    applyTheme(resolvedTheme);
    document.documentElement.removeAttribute('data-theme-pending');
  }, [resolvedTheme]);

  useEffect(() => {
    writeStoredTheme(mode);
  }, [mode]);

  return children;
}
