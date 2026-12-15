import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Close a popup the moment the PAGE scrolls. Any scroller that is an ancestor
 * of (or contains) either ref triggers `onClose`; scrolling that happens
 * *inside* the popup — e.g. a long internal option list — is ignored so the
 * popup stays open.
 *
 * `menuRef` is the shown popup element. When the popup is rendered through a
 * portal (see `Popover`) it is NOT a DOM descendant of `wrapRef`, so it must
 * be passed here too — its own internal scroll (a long option list) must not
 * close the popup.
 *
 * This is the standard popup/dropdown UX. It also makes a popup immune to
 * scroll-positioning jitter by construction: the popup is never on screen
 * while the page is moving, so no scroll-driven repositioning code can ever
 * interfere.
 */
export function useCloseOnScroll(
  open: boolean,
  wrapRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  menuRef?: RefObject<HTMLElement | null>,
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const handler = (e: Event) => {
      const target = e.target as Node | null;
      if (!target) return;
      // Scroller inside the wrap or popup subtree (internal list) — keep open.
      if (wrapRef.current?.contains(target)) return;
      if (menuRef?.current?.contains(target)) return;
      onCloseRef.current();
    };

    // Passive + capture: we never call preventDefault (this popup closes on
    // scroll rather than fighting it), so the scroll listener must be passive
    // or the browser would have to pause native scrolling on EVERY scroll
    // event anywhere on the page while the popup is open, making scroll/touch
    // feel laggy. Passive lets native scroll motion run immediately.
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    document.addEventListener('scroll', handler, opts);
    return () => document.removeEventListener('scroll', handler, opts);
  }, [open, wrapRef, menuRef]);
}