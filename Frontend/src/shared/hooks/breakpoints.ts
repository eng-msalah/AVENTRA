/** Single source of truth for JavaScript media queries.
 *
 *  The CSS mirror of this scale (and the full rationale for the handful of
 *  retained non-canonical seam widths) lives in the comment block at the top
 *  of `styles/tokens.css`. Keep the two in lock-step.
 *
 *  Canonical width scale (min-width, px). Every min-width media query in the
 *  codebase should use one of these values; any max-width twin is the next
 *  breakpoint minus 0.02px (see `maxWidthTwin`).
 */
export const BREAKPOINTS = {
  sm: 480,
  md: 640,
  lg: 768,
  xl: 1024,
  xxl: 1280,
} as const;

export type Breakpoint = keyof typeof BREAKPOINTS;

/** `min-width` media query string for a canonical breakpoint (or raw px). */
export function minWidth(px: number): string {
  return `(min-width: ${px}px)`;
}

/** `max-width` twin of a canonical breakpoint: one value below the next step.
 *  0.02px keeps the twin strictly under the following min-width query while
 *  still covering every fractional width down to `<bp>.01px`. */
export function maxWidthTwin(px: number): string {
  return `(max-width: ${(px - 0.02).toFixed(2)}px)`;
}

/** App-shell breakpoint: at or above it the shell shows its fixed sidebar;
 *  below it the sidebar collapses into the mobile drawer. The matching CSS
 *  lives in `appChrome.css`, `layout.css` and `dashboardOps.css`. */
export const SHELL_DESKTOP_BREAKPOINT = BREAKPOINTS.xl;
export const SHELL_DESKTOP_QUERY = minWidth(SHELL_DESKTOP_BREAKPOINT);
