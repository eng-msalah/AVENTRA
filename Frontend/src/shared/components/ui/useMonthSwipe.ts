import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import debounce from 'lodash.debounce';

const SWIPE_THRESHOLD = 50;
const MIN_DELTA_THRESHOLD = 10;
const GESTURE_END_MS = 130;
const OUT_MS = 140;
const IN_MS = 150;

interface AnimState {
  phase: 'out' | 'in';
  /** Physical slide direction: +1 = right, -1 = left. */
  phys: 1 | -1;
}

interface SwipeState {
  x: number;
  y: number;
  active: boolean;
  swiped: boolean;
}

const idleSwipe: SwipeState = { x: 0, y: 0, active: false, swiped: false };

interface UseMonthSwipeOptions {
  /** Mirror gesture/direction logic for RTL (Arabic). */
  isAr: boolean;
  /** Popup visibility — wheel listener is only attached while mounted. */
  open: boolean;
  menuRef: RefObject<HTMLElement | null>;
  /** Applies the actual month change when the animation midpoint hits. */
  shiftMonth: (delta: number) => void;
}

/**
 * Combined swipe + horizontal-scroll month navigation with a debounced
 * slide-in/out animation for the calendar grid.
 *
 * - Touch swipe (pointer events, touch only): left/right past `SWIPE_THRESHOLD`
 *   triggers a month change. Vertical panning stays native via
 *   `touch-action: pan-y`, so page scrolling is never hijacked.
 * - Trackpad/mouse horizontal wheel (and shift+wheel) over the popup uses a
 *   gesture-active flag plus a `lodash.debounce` "gesture end" detector:
 *     * The FIRST horizontal event with real intent (|delta| >=
 *       `MIN_DELTA_THRESHOLD` px, dominant over the opposite axis) sets a
 *       synchronous `gestureActiveRef` flag and fires exactly ONE month change.
 *     * Every subsequent horizontal wheel event in the same physical gesture
 *       reads that already-true flag and is a no-op for triggering — so no
 *       deltaX accumulation ever produces a second change, no matter how long
 *       or fast the swipe.
 *     * `markGestureEnded()` — a `lodash.debounce`d no-op — is refreshed on
 *       EVERY horizontal event. Its well-tested debounce timer only runs its
 *       inner body after ~`GESTURE_END_MS` of NO horizontal activity, at which
 *       point the gesture is genuinely over and `gestureActiveRef` resets so a
 *       NEW swipe is immediately recognized. Because it resets on every event,
 *       a continuous swipe (including its decaying momentum tail) keeps the
 *       gesture alive; only a real pause ends it.
 * - `go(delta)` drives the arrow buttons too, so every month change animates.
 *   While an animation is running new gestures are ignored (debounce) — rapid
 *   swipes can never stack overlapping transitions.
 *
 * Direction mapping is RTL-aware: in LTR a left swipe/flick goes to the next
 * month; in RTL it is mirrored (right swipe = next month), and the physical
 * slide direction always follows the finger/hand motion.
 */
export function useMonthSwipe({ isAr, open, menuRef, shiftMonth }: UseMonthSwipeOptions) {
  const [anim, setAnim] = useState<AnimState | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const swipe = useRef<SwipeState>(idleSwipe);

  // Gesture-active gate for wheel navigation. A plain synchronous ref (never
  // React state) so check-and-set happen in the same tick as the event — a
  // same-tick second wheel event reads the already-true value and is blocked,
  // structurally preventing the earlier double-fire bug.
  const gestureActiveRef = useRef(false);

  const shiftRef = useRef(shiftMonth);
  shiftRef.current = shiftMonth;

  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };

  const deltaToPhys = (delta: number): 1 | -1 => ((delta * (isAr ? 1 : -1)) as 1 | -1);
  const physToDelta = (phys: number): number => phys * (isAr ? 1 : -1);

  const go = (delta: number) => {
    if (anim) return;
    const phys = deltaToPhys(delta);
    setAnim({ phase: 'out', phys });
    timers.current = [
      setTimeout(() => {
        shiftRef.current(delta);
        setAnim({ phase: 'in', phys });
      }, OUT_MS),
      setTimeout(() => setAnim(null), OUT_MS + IN_MS),
    ];
  };

  const goRef = useRef(go);
  goRef.current = go;
  const physToDeltaRef = useRef(physToDelta);
  physToDeltaRef.current = physToDelta;

  // Gesture-end detector backed by the well-tested lodash.debounce timer rather
  // than hand-rolled setTimeout/clearTimeout bookkeeping. Calling it on every
  // horizontal event keeps rearming its internal timer; only once ~GESTURE_END_MS
  // of silence passes does its inner body run and release the gesture flag —
  // the previous hand-rolled version's faulty timer-ID tracking (which caused a
  // permanent lock) is replaced by standard, reliable library code.
  const markGestureEnded = useMemo(
    () =>
      debounce(() => {
        gestureActiveRef.current = false;
      }, GESTURE_END_MS),
    [],
  );

  const handleWheel = useCallback(
    (event: WheelEvent) => {
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      const straightH = absX > absY;
      const shiftH = event.shiftKey && absY > absX;
      if (!straightH && !shiftH) return;

      // We own every horizontal event, so the page never scrolls/zooms under us.
      event.preventDefault();

      // Refresh the gesture-end debounce on EVERY horizontal event (including
      // sub-threshold momentum-tail events) so a continuous swipe — even one
      // with a brief low-magnitude decay — is not prematurely cut into two.
      markGestureEnded();

      const exceedsThreshold =
        (straightH && absX >= MIN_DELTA_THRESHOLD) || (shiftH && absY >= MIN_DELTA_THRESHOLD);
      if (!exceedsThreshold) return;

      // A gesture is already in progress — same physical swipe continuing. No
      // second trigger.
      if (gestureActiveRef.current) return;

      // First qualifying event of a NEW gesture: lock and fire exactly once.
      gestureActiveRef.current = true;
      const phys: 1 | -1 = shiftH ? (event.deltaY > 0 ? 1 : -1) : (event.deltaX > 0 ? 1 : -1);
      goRef.current(physToDeltaRef.current(phys));
    },
    [markGestureEnded],
  );

  // Attach the wheel listener natively (non-passive so we can preventDefault)
  // only while the popup is open and the menu element is present.
  useEffect(() => {
    const el = menuRef.current;
    if (!open || !el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [open, menuRef, handleWheel]);

  // When the popup closes, cancel animation + any pending gesture-end debounce
  // so nothing fires later or leaks a stale gesture flag into a reopen.
  useEffect(() => {
    if (!open) {
      clearTimers();
      markGestureEnded.cancel();
      gestureActiveRef.current = false;
      setAnim(null);
    }
  }, [open, markGestureEnded]);

  // Cancel the debounced function on unmount.
  useEffect(() => {
    return () => markGestureEnded.cancel();
  }, [markGestureEnded]);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    swipe.current.swiped = false;
    if (e.pointerType !== 'touch') return;
    swipe.current = { x: e.clientX, y: e.clientY, active: true, swiped: false };
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (!swipe.current.active || e.pointerType !== 'touch') return;
    swipe.current.active = false;
    const dx = e.clientX - swipe.current.x;
    const dy = e.clientY - swipe.current.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      swipe.current.swiped = true;
      goRef.current(physToDeltaRef.current(dx > 0 ? 1 : -1));
    }
  };

  const onPointerCancel = () => {
    swipe.current.active = false;
  };

  /** Swallow the click that follows a completed swipe (it would pick a day). */
  const consumeSwipe = () => {
    const was = swipe.current.swiped;
    swipe.current.swiped = false;
    return was;
  };

  const gridAnimClass = anim
    ? anim.phase === 'out'
      ? anim.phys === 1
        ? 'mdc__grid--out-right'
        : 'mdc__grid--out-left'
      : anim.phys === 1
        ? 'mdc__grid--in-left'
        : 'mdc__grid--in-right'
    : '';

  return {
    gridAnimClass,
    go,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    consumeSwipe,
  };
}
