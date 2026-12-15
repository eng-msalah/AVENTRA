import { useTheme } from '@/features/theme/useTheme';

/**
 * Resolves the user's theme preference (`system` | `light` | `dark`) into the
 * concrete palette: `system` follows the OS `prefers-color-scheme` media
 * query and stays live if the OS switches. Everything that needs an actual
 * light/dark value (root `data-theme`, chart palettes, page CSS vars) should
 * read from this hook — never `s.theme.theme` directly.
 */
export function useEffectiveTheme(): 'light' | 'dark' {
  return useTheme().resolvedTheme;
}