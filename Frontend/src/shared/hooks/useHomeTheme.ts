import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useEffectiveTheme } from '@/shared/hooks/useEffectiveTheme';

/**
 * Dashboard (Home) page palette — mirrors the app-wide design tokens
 * defined in `src/styles/tokens.css` (orange / navy / white / light-gray)
 * so the dashboard looks identical to the rest of the system. Values are
 * kept in sync with `--accent-*`, `--color-*`, `--track-neutral`, surface
 * and text tokens; light values are the reference palette, dark values the
 * `[data-theme='dark']` equivalents.
 */
export interface HomeTheme {
  /** Page background (light neutral gray) */
  bg: string;
  /** Card background (pure white in light mode) */
  card: string;
  /** Subtle fill for soft rows / chips inside cards */
  cardSoft: string;
  /** Primary accent — vivid orange */
  orange: string;
  /** Hover state of the orange accent */
  orangeStrong: string;
  /** Very light orange tint for soft badges / icon chips */
  orangeSoft: string;
  /** Secondary accent — deep navy (active pill, secondary bars) */
  navy: string;
  /** Lighter navy for subtle fills / hover on dark accents */
  navySoft: string;
  /** Tertiary / neutral — light gray track for empty progress */
  track: string;
  /** Hairline borders inside cards */
  border: string;
  /** Primary text (deep navy) */
  text: string;
  /** Secondary / caption text (medium gray) */
  textMuted: string;
  /** Tertiary text (faint gray) */
  textFaint: string;
  /** Green up-trend indicator */
  green: string;
  /** Red down-trend indicator */
  red: string;
  /** Floating tooltip card background (dark navy) */
  tooltip: string;
  tooltipText: string;
  tooltipMuted: string;
  /** Soft card shadow (not heavy) */
  shadow: string;
}

const LIGHT: HomeTheme = {
  bg: '#f2f2f5',
  card: '#ffffff',
  cardSoft: '#f7f7fa',
  orange: '#ff6b35',
  orangeStrong: '#f25a20',
  orangeSoft: '#fff0ea',
  navy: '#1a1f36',
  navySoft: '#eef0f6',
  track: '#e4e4ea',
  border: '#ebebf0',
  text: '#1a1f36',
  textMuted: '#5c6070',
  textFaint: '#8a8fa0',
  green: '#10b981',
  red: '#ef4444',
  tooltip: '#1a1f36',
  tooltipText: '#ffffff',
  tooltipMuted: '#c8cdd9',
  shadow: '0 8px 24px rgba(26, 31, 54, 0.1)',
};

const DARK: HomeTheme = {
  bg: '#10121b',
  card: '#191c2b',
  cardSoft: '#20243a',
  orange: '#ff7a47',
  orangeStrong: '#ff8f63',
  orangeSoft: 'rgba(255, 122, 71, 0.16)',
  navy: '#2a3356',
  navySoft: '#232948',
  track: '#2c3148',
  border: '#2a2f46',
  text: '#ececf4',
  textMuted: '#a2a7ba',
  textFaint: '#6f7488',
  green: '#34d399',
  red: '#f87171',
  tooltip: '#2a3356',
  tooltipText: '#ffffff',
  tooltipMuted: '#c9cedd',
  shadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
};

/**
 * Returns the active home palette plus a style object exposing it as
 * page-scoped CSS custom properties (`--home-*`), so markup and charts
 * share ONE source of truth for the colors.
 */
export function useHomeTheme() {
  const theme = useEffectiveTheme();
  const colors = theme === 'dark' ? DARK : LIGHT;

  const vars = useMemo<CSSProperties>(
    () =>
      ({
        '--home-bg': colors.bg,
        '--home-card': colors.card,
        '--home-card-soft': colors.cardSoft,
        '--home-orange': colors.orange,
        '--home-orange-strong': colors.orangeStrong,
        '--home-orange-soft': colors.orangeSoft,
        '--home-navy': colors.navy,
        '--home-navy-soft': colors.navySoft,
        '--home-track': colors.track,
        '--home-border': colors.border,
        '--home-text': colors.text,
        '--home-text-muted': colors.textMuted,
        '--home-text-faint': colors.textFaint,
        '--home-green': colors.green,
        '--home-red': colors.red,
        '--home-tooltip': colors.tooltip,
        '--home-tooltip-text': colors.tooltipText,
        '--home-tooltip-muted': colors.tooltipMuted,
        '--home-shadow': colors.shadow,
      }) as CSSProperties,
    [colors],
  );

  return { theme, colors, vars };
}
