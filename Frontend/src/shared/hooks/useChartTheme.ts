import { useEffectiveTheme } from '@/shared/hooks/useEffectiveTheme';

export interface ChartTheme {
  axis: string;
  grid: string;
  legend: string;
  pieStroke: string;
  tooltipBg: string;
  tooltipBorder: string;
  series: string[];
}

const LIGHT_SERIES = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6', '#f97316'];
const DARK_SERIES = ['#818cf8', '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa', '#2dd4bf', '#fb923c'];

/**
 * Recharts colors are inline SVG props, so they can't inherit from CSS
 * tokens. This hook derives the effective theme (system/light/dark resolved)
 * into a theme-aware palette.
 */
export function useChartTheme(): ChartTheme {
  const dark = useEffectiveTheme() === 'dark';
  return {
    axis: dark ? '#a8a6c0' : '#64748b',
    grid: dark ? '#2c2c45' : '#e2e8f0',
    legend: dark ? '#c9c9e0' : '#475569',
    pieStroke: dark ? '#1b1b2a' : '#ffffff',
    tooltipBg: dark ? '#23233a' : '#ffffff',
    tooltipBorder: dark ? '#3a3a5c' : '#e2e8f0',
    series: dark ? DARK_SERIES : LIGHT_SERIES,
  };
}
