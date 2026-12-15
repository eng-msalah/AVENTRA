import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Close a popup/dropdown when the user clicks (pointerdown) anywhere outside
 * the wrap + popup refs. Clicks on the trigger or within the popup itself are
 * ignored so toggling and picking still work normally.
 *
 * `menuRef` is the shown popup element. When the popup is rendered through a
 * portal (see `Popover`) it is NOT a DOM descendant of `wrapRef`, so it must
 * be passed here too — otherwise a click inside the portaled popup would be
 * treated as outside and close it immediately.
 *
 * Uses `pointerdown` (not `click`) so it fires before other elements' click
 * handlers and before the trigger's own toggle, giving standard dropdown
 * close-on-outside-click behavior without a reopen race.
 */
export function useClickOutside(
  open: boolean,
  wrapRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  menuRef?: RefObject<HTMLElement | null>,
) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const handler = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapRef.current?.contains(target)) return;
      if (menuRef?.current?.contains(target)) return;
      onCloseRef.current();
    };

    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [open, wrapRef, menuRef]);
}
