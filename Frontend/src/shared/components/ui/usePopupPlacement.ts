import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

const EDGE = 8;
const GAP = 8;

/** A visible region a popup may occupy, in viewport coordinates. */
interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Resolve the visible clamp region for an absolutely-positioned popup.
 *
 * The app shell scrolls page content inside a scrollable column (`app-body`),
 * NOT the window — the window stays fixed with `overflow: hidden`. A popup
 * that is clamped only to the window would still be clipped by that column's
 * `overflow` once it reaches the sidebar edge or the column bottom. So we
 * clamp to the nearest scrollable ancestor's visible box (intersected with the
 * window), falling back to the window when no scroll container exists.
 */
function getBounds(
  container: HTMLElement | null,
  vw: number,
  vh: number,
): Bounds {
  const win: Bounds = {
    left: EDGE,
    right: vw - EDGE,
    top: 0,
    bottom: vh,
  };
  if (!container) return win;
  const r = container.getBoundingClientRect();
  return {
    left: Math.max(EDGE, r.left),
    right: Math.min(r.right, vw) - EDGE,
    top: Math.max(EDGE, r.top),
    bottom: Math.min(r.bottom, vh) - EDGE,
  };
}

/**
 * Find the closest ancestor of `el` that acts as a scroll container
 * (`overflow-y: auto|scroll|overlay`). Absolute popups anchored inside it are
 * clipped/scrolled by that box, so it defines the visible clamp region.
 */
function findScrollContainer(el: Element | null): HTMLElement | null {
  let node = el ? el.parentElement : null;
  while (node) {
    const cs = getComputedStyle(node);
    if (/(auto|scroll|overlay)/.test(cs.overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}

interface PopupPlacementState {
  up: boolean;
  dx: number;
  dy: number;
}

interface PopupPlacement extends PopupPlacementState {
  /** Re-run the on-screen clamp (e.g. after the popup's content changes). */
  recompute: () => void;
}

interface PopupPlacementOptions {
  /**
   * Render the popup through a portal (see `Popover`). A portaled popup is no
   * longer a DOM descendant of its trigger's scroll container, so it is never
   * clipped by that container's `overflow` — it only needs to stay inside the
   * viewport. Pass `fixed: true` so the clamp region is the window, not the
   * nearest scrollable ancestor (which would otherwise re-introduce an
   * over-conservative clamp based on the trigger's off-screen ancestor).
   */
  fixed?: boolean;
  /**
   * Which inline edge of the trigger the portaled popup's own inline edge is
   * pinned to inside the portal shell (matches the popup's CSS):
   *  - `'start'` (default) for `inset-inline-start: 0` (or `inset-inline: 0`);
   *  - `'end'` for `inset-inline-end: 0`.
   * Only used when `fixed` is true (a portaled popup can't measure its final
   * shell position on the first frame, so its natural edges are derived from
   * the anchor + the popup's own inline anchoring).
   */
  anchor?: 'start' | 'end';
}

/**
 * Clamp an absolutely-positioned popup menu within the page viewport.
 * Returns `up` (flip the menu above the trigger) and `dx` (physical
 * horizontal shift, applied via `transform: translateX`).
 *
 * The popup is anchored to its trigger through normal-flow CSS
 * (`position: absolute` inside the relative wrapper), so it follows the page
 * scroll for free — no scroll handling is needed here at all. (Popups instead
 * close on page scroll, see `useCloseOnScroll`, so no scroll listener is ever
 * attached by this hook.) Only clamps on open, on viewport resize, and on
 * explicit `recompute` calls are computed here.
 *
 * Both axes are kept within the viewport:
 *  - horizontal is clamped via `translateX` (physical px);
 *  - vertical chooses whichever side of the trigger has room — it flips above
 *    only when opening below would spill past the viewport bottom edge, so a
 *    popup near the bottom of the page is never cut off / rendered off-screen.
 */
export function usePopupPlacement(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  menuRef: RefObject<HTMLElement | null>,
  options?: PopupPlacementOptions,
): PopupPlacement {
  const fixed = Boolean(options?.fixed);
  const anchorSide = options?.anchor ?? 'start';
  const [placement, setPlacement] = useState<PopupPlacementState>({ up: false, dx: 0, dy: 0 });
  const placementRef = useRef<PopupPlacementState>(placement);
  const lastDx = useRef(0);
  // Cached nearest scroll container — resolved once on open (it never changes
  // while a popup is open) so the hot recompute path avoids the ancestor walk.
  const scrollElRef = useRef<HTMLElement | null>(null);

  // Stable across renders (only depends on the stable refs), so it is safe for
  // callers to both register it as an effect dependency and re-invoke it.
  const compute = useCallback(() => {
    const menu = menuRef.current;
    const anchor = anchorRef.current;
    if (!menu || !anchor) return {
      up: placementRef.current.up,
      dx: placementRef.current.dx,
      dy: placementRef.current.dy,
    };
    const mr = menu.getBoundingClientRect();
    const mh = mr.height || 0;
    const mw = mr.width || 0;
    const ar = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;

    // Clamp to the visible region of the nearest scroll container (the app
    // shell's content column), NOT the bare window — the window does not scroll
    // and can be wider/taller than the column a popup is actually clipped by.
    // getBounds() already intersects that rect with the window viewport, so its
    // result is exactly the on-screen area a popup may occupy. A portaled popup
    // (`fixed`) is never clipped by that column, so it uses the window region.
    const b = getBounds(scrollElRef.current, vw, vh);

    // Horizontal clamp (physical px, applied via translateX). The applied clamp
    // is a pure horizontal translate, so measure the untransformed rect
    // arithmetically (left/right are the same whether the popup is up or down).
    // For a portaled popup the shell may not have reached its final position on
    // the very first frame, but the popup is `inset-inline-start: 0` inside that
    // shell (which mirrors the trigger's box) — so derive its intended edges
    // from the anchor rect + measured width, which is timing-immune.
    let baseLeft: number;
    let baseRight: number;
    if (fixed) {
      const rtl = getComputedStyle(anchor).direction === 'rtl';
      if (anchorSide === 'end') {
        // Popup CSS is `inset-inline-end: 0` → its inline-end edge is pinned to
        // the trigger's inline-end edge (the shell mirrors the trigger box).
        if (rtl) {
          baseLeft = ar.left;
          baseRight = ar.left + mw;
        } else {
          baseRight = ar.right;
          baseLeft = ar.right - mw;
        }
      } else if (rtl) {
        baseRight = ar.right;
        baseLeft = ar.right - mw;
      } else {
        baseLeft = ar.left;
        baseRight = ar.left + mw;
      }
    } else {
      baseLeft = mr.left - lastDx.current;
      baseRight = mr.right - lastDx.current;
    }
    const shiftRight = Math.max(b.left - baseLeft, 0) - Math.max(baseRight - b.right, 0);
    const dx = Math.abs(shiftRight) >= 1 ? shiftRight : 0;

    // Vertical orientation is decided from the trigger's position and the
    // popup's height ALONE — never from the popup's current rendered position,
    // which could already be flipped up and would otherwise mislead the check
    // (a recompute mid-gesture would naively see "no bottom overflow" and flip
    // it back down, dumping it off-screen). Keep the popup on the side with
    // room so it never renders outside the visible region of its container.
    const sep = GAP; // trigger <-> popup separation (matches CSS spacing)
    const spaceBelow = b.bottom - ar.bottom - sep;
    const spaceAbove = ar.top - b.top - sep;
    const fitsBelow = spaceBelow >= mh;
    const fitsAbove = spaceAbove >= mh;
    const up = fitsBelow ? false : fitsAbove ? true : spaceBelow < spaceAbove;

    // Even the chosen side can lack room (a tall popup with the trigger near the
    // fold). Apply a physical translateY to pull the popup fully on-screen so it
    // is never cut off at the page edge. targetTop is the expected viewport top
    // of the (not yet transformed) popup for the chosen orientation.
    const targetTop = up ? ar.top - mh - sep : ar.bottom + sep;
    let dy = 0;
    if (targetTop + mh > b.bottom) dy = b.bottom - (targetTop + mh);
    else if (targetTop < b.top) dy = b.top - targetTop;
    dy = Math.abs(dy) >= 1 ? dy : 0;

    lastDx.current = dx;
    if (
      placementRef.current.up !== up ||
      placementRef.current.dx !== dx ||
      placementRef.current.dy !== dy
    ) {
      const next = { up, dx, dy };
      placementRef.current = next;
      setPlacement(next);
    }
    return { up, dx, dy };
  }, [menuRef, anchorRef, fixed, anchorSide]);

  useLayoutEffect(() => {
    if (!open) return;

    // Resolve the scroll container once per open so the clamp bounds reflect
    // the actual clipping column (app shell content area), not the window.
    // A portaled popup (`fixed`) is never clipped by that column, so clamp to
    // the viewport instead by leaving `scrollElRef` null.
    if (!fixed) {
      scrollElRef.current = findScrollContainer(anchorRef.current);
    } else {
      scrollElRef.current = null;
    }
    // Clamp runs synchronously (before paint), so opening never shows an
    // un-clamped popup even for a frame.
    compute();
    const onResize = () => compute();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [open, compute, anchorRef, fixed]);

  // Reset instantly whenever the popup closes so reopening never carries a
  // stale clamp or transform.
  useLayoutEffect(() => {
    if (!open && (placementRef.current.up || placementRef.current.dx !== 0 || placementRef.current.dy !== 0)) {
      lastDx.current = 0;
      placementRef.current = { up: false, dx: 0, dy: 0 };
      setPlacement({ up: false, dx: 0, dy: 0 });
    }
  }, [open]);

  return { ...placement, recompute: compute };
}
