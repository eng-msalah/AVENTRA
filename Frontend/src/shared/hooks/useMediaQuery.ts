import { useEffect, useState } from 'react';

/** Re-exported for compatibility: the breakpoint scale itself lives in
 *  `hooks/breakpoints.ts` (single source of truth for JS media queries). */
export { SHELL_DESKTOP_QUERY, BREAKPOINTS, minWidth, maxWidthTwin } from './breakpoints';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}
