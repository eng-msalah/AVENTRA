import { createPortal } from 'react-dom';
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';

/**
 * Render a floating popup (dropdown / select menu / calendar / tooltip /
 * action menu) into a React portal attached to `document.body`, positioned
 * over the trigger element via `position: fixed`.
 *
 * Why a portal (and why this fixes the app's systemic popup-clipping bug):
 * any non-portaled popup that uses `position: absolute` inside its trigger's
 * wrapper is still a DOM descendant of every ancestor *between* it and
 * `<body>`. If any of those ancestors has `overflow: hidden`/`auto`/`scroll`
 * (e.g. a card that clips its content to keep rounded corners), that ancestor
 * clips the floating popup too, because CSS `absolute` escapes the layout
 * flow but does NOT escape an ancestor's overflow clipping.
 *
 * A `createPortal(...)` to `document.body` removes the popup from that DOM
 * subtree entirely, so no ancestor-between-trigger-and-body can ever clip it.
 * The portal shell is sized and positioned to the trigger's bounding box, and
 * the popup's existing `position:absolute` styles then anchor off that shell —
 * so the popup keeps its exact current visual layout and CSS classes, just
 * floating above everything with no containment clipping.
 *
 * `triggerRef` is the wrapper element the popup is anchored to. `children` is
 * the open popup itself (kept exactly as-is, including its own modifiers).
 *
 * The popup's children are mounted on the same commit as `open` (before the
 * shell has its measured geometry), so a parent's popup-placement hook can
 * always measure the menu's size even on the very first frame. The shell's
 * coordinates settle in a layout effect before paint.
 */
interface PopoverProps {
  /** When false, nothing is portal-rendered. */
  open: boolean;
  /** The trigger/wrapper the floating popup is anchored to. */
  triggerRef: RefObject<HTMLElement | null>;
  /** Extra class(es) for the portal shell (styling / z-index). */
  className?: string;
  children: ReactNode;
}

export function Popover({ open, triggerRef, className, children }: PopoverProps) {
  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number } | null>(
    null,
  );

  const skip = useRef(false);

  // Measure the trigger once when the popup first opens and re-measure on
  // resize. Positions are captured as viewport coordinates (fixed), so once
  // the popup is open it stays put while the page scrolls — the app closes
  // popups on scroll anyway (see useCloseOnScroll).
  useLayoutEffect(() => {
    skip.current = false;
    if (!open) {
      setBox(null);
      return;
    }
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setBox({ left: r.left, top: r.top, width: r.width, height: r.height });
    const onResize = () => {
      if (skip.current || !triggerRef.current) return;
      const rr = triggerRef.current.getBoundingClientRect();
      setBox({ left: rr.left, top: rr.top, width: rr.width, height: rr.height });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      skip.current = true;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [open, triggerRef]);

  // Children mount on the same commit as `open` so placement can measure them
  // immediately. Until the box is measured the shell sits off to the side
  // (0,0); the layout effect above places it at the trigger before paint.
  if (!open) return null;

  return createPortal(
    <div
      className={className == null ? 'sr-floating-root' : `sr-floating-root ${className}`}
      role="presentation"
      style={{
        position: 'fixed',
        left: box ? box.left : 0,
        top: box ? box.top : 0,
        width: box ? box.width : 0,
        height: box ? box.height : 0,
        margin: 0,
        padding: 0,
        zIndex: 60,
        pointerEvents: 'none',
        visibility: box ? 'visible' : 'hidden',
      }}
    >
      {children}
    </div>,
    document.body,
  );
}