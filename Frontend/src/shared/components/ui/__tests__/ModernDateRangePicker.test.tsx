// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import type { SettingsState } from '@/features/settings/settingsSlice';
import { MONTHS_AR } from '../ModernDatePicker';
import { ModernDateRangePicker } from '../ModernDateRangePicker';
import type { DateRangeValue } from '../ModernDateRangePicker';

if (typeof window !== 'undefined' && typeof window.requestAnimationFrame !== 'function') {
  // Shim rAF with a MICROTASK (not `setTimeout`). Vitest's `act` flushes
  // microtasks; a `setTimeout(cb, 0)` shim instead schedules a FAKE timer that
  // stays pending until the next `advanceTimersByTime`, leaving React's
  // scheduler flagged "working" and making a later test's `act` throw
  // "Should not already be working." A microtask drains within the same flush.
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    let id = 0;
    Promise.resolve().then(() => cb(id));
    return id;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = ((_id: number) => {}) as typeof window.cancelAnimationFrame;
}

const settingsPreloaded: SettingsState = {
  lang: 'en',
  baseCurrency: 'USD',
  customCurrencies: [],
  agency: { name: 'Silver Tours', logoText: 'ST' },
  defaultCountryCode: '+20',
  whatsappDelaySeconds: 10,
  termsAndConditions: { ar: '', en: '' },
  hotelMarkup: { mode: 'percentage', value: 20 },
  usdBaseMigrated: true,
};

const store = configureStore({
  reducer: { settings: settingsReducer },
  preloadedState: { settings: settingsPreloaded },
});

const arStore = configureStore({
  reducer: { settings: settingsReducer },
  preloadedState: { settings: { ...settingsPreloaded, lang: 'ar' as const } },
});

const mounted: Array<{ root: ReturnType<typeof createRoot>; host: HTMLElement }> = [];

function mount(node: ReactNode): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  mounted.push({ root, host });
  act(() => {
    root.render(node);
  });
  return host;
}

function openTrigger(host: HTMLElement): void {
  const trigger = host.querySelector('.mdc__trigger') as HTMLButtonElement;
  act(() => {
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function monthLabel(_host: HTMLElement): string | null {
  // The open calendar (with its month/year jump selects) is rendered through a
  // React portal into document.body, so query the body, not the trigger host.
  return document.body.querySelector('.mdc__jump--month .msel__value')?.textContent ?? null;
}

function dayByLabel(_host: HTMLElement, label: string): HTMLButtonElement | null {
  // Days render inside the portaled open calendar (document.body).
  return (
    Array.from(document.body.querySelectorAll<HTMLButtonElement>('.mdc__day')).find(
      (b) => b.getAttribute('aria-label') === label,
    ) ?? null
  );
}

function RangeHarness({
  initial,
  onRange,
}: {
  initial: Partial<DateRangeValue>;
  onRange: (r: DateRangeValue) => void;
}) {
  const [value, setValue] = useState<Partial<DateRangeValue>>(initial);
  return (
    <ModernDateRangePicker
      value={value}
      onChange={(r) => {
        setValue(r);
        onRange(r);
      }}
    />
  );
}

function mountRange(initial: Partial<DateRangeValue>, onRange: (r: DateRangeValue) => void) {
  return mount(
    <Provider store={store}>
      <RangeHarness initial={initial} onRange={onRange} />
    </Provider>,
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllTimers();
  // Unmount every root through React (so portal deletion is reconciled on the
  // real-timer scheduler) BEFORE wiping the DOM — this avoids happy-dom's
  // `removeChild "node not a child"` ("Should not already be working") when the
  // next fake-timer `act` test mounts and React later cleans a portal node
  // already stripped by a raw `innerHTML` reset.
  for (const { root } of mounted) {
    act(() => root.unmount());
  }
  mounted.length = 0;
  document.body.innerHTML = '';
});

describe('ModernDateRangePicker calendar grid', () => {
  it('fills leading/trailing cells with muted adjacent-month dates (no blanks)', () => {
    const host = mountRange({ from: '2026-08-15' }, () => {});
    openTrigger(host);

    const days = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.mdc__day'));
    expect(days).toHaveLength(42);

    for (const d of days) {
      expect(d.textContent?.trim()).not.toBe('');
      expect(d.classList.contains('mdc__day')).toBe(true);
    }

    const muted = days.filter((d) => d.classList.contains('mdc__day--muted'));
    expect(muted).toHaveLength(11);

    const first = days[0];
    expect(first.classList.contains('mdc__day--muted')).toBe(true);
    expect(first.getAttribute('aria-label')).toBe('26/07/2026');
    expect(first.textContent?.trim()).toBe('26');

    const last = days[days.length - 1];
    expect(last.classList.contains('mdc__day--muted')).toBe(true);
    expect(last.getAttribute('aria-label')).toBe('05/09/2026');
    expect(last.textContent?.trim()).toBe('5');
  });

  it('every cell shows the correct day-of-month from the precomputed grid (no Date-building per cell)', () => {
    const host = mountRange({ from: '2026-08-15' }, () => {});
    openTrigger(host);

    const days = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.mdc__day'));
    expect(days).toHaveLength(42);

    // The month is August 2026 (31 days, starting on a Saturday, lead = 6).
    // Expected leading muted days: 26..31 July, then 1..31 August, then 1..5 Sept.
    const expected = [
      ...Array.from({ length: 6 }, (_, i) => 26 + i), // 26..31 Jul
      ...Array.from({ length: 31 }, (_, i) => i + 1), // 1..31 Aug
      ...Array.from({ length: 5 }, (_, i) => i + 1), // 1..5 Sep
    ];
    for (let i = 0; i < days.length; i++) {
      // Day buttons render the numeric day directly (precomputed, no per-cell Date).
      expect(days[i].textContent?.trim()).toBe(String(expected[i]));
      // aria-label is the same formatDate(iso); verify it matches the day number.
      const label = days[i].getAttribute('aria-label');
      const labelDay = Number(label?.split('/')[0]);
      expect(labelDay).toBe(expected[i]);
    }
  });

  it('clicking a muted previous-month day selects it and jumps the view there', () => {
    const onRange = vi.fn();
    const host = mountRange({ from: '2026-08-01' }, onRange);
    openTrigger(host);
    expect(monthLabel(host)).toBe('August');

    const mutedDay = dayByLabel(host, '26/07/2026');
    expect(mutedDay).not.toBeNull();
    expect(mutedDay!.classList.contains('mdc__day--muted')).toBe(true);

    act(() => {
      mutedDay!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onRange).toHaveBeenCalledWith({ from: '2026-07-26', to: '2026-08-01' });

    expect(monthLabel(host)).toBe('July');
    const landed = dayByLabel(host, '26/07/2026');
    expect(landed).not.toBeNull();
    expect(landed!.classList.contains('mdc__day--muted')).toBe(false);
    expect(landed!.classList.contains('mdc__day--selected')).toBe(true);
  });

  it('clicking a muted next-month day selects it and jumps the view there', () => {
    const onRange = vi.fn();
    const host = mountRange({ from: '2026-08-01' }, onRange);
    openTrigger(host);
    expect(monthLabel(host)).toBe('August');

    const mutedDay = dayByLabel(host, '05/09/2026');
    expect(mutedDay).not.toBeNull();

    act(() => {
      mutedDay!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onRange).toHaveBeenCalledWith({ from: '2026-08-01', to: '2026-09-05' });
    expect(monthLabel(host)).toBe('September');

    const landed = dayByLabel(host, '05/09/2026');
    expect(landed).not.toBeNull();
    expect(landed!.classList.contains('mdc__day--muted')).toBe(false);
    expect(landed!.classList.contains('mdc__day--selected')).toBe(true);
  });
});

describe('ModernDateRangePicker month navigation + animation', () => {
  it('next arrow slides the grid out/in and debounces rapid input', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-08-01' }, () => {});
    openTrigger(host);

    const grid = document.body.querySelector('.mdc__grid') as HTMLElement;
    const next = document.body.querySelector('.mdc__nav--next') as HTMLButtonElement;
    const prev = document.body.querySelector('.mdc__nav--prev') as HTMLButtonElement;
    expect(monthLabel(host)).toBe('August');

    act(() => {
      next.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(true);

    // A gesture during the transition must be ignored (no stacked animations).
    act(() => {
      prev.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    act(() => vi.advanceTimersByTime(140));
    expect(grid.classList.contains('mdc__grid--in-right')).toBe(true);
    expect(monthLabel(host)).toBe('September');

    act(() => vi.advanceTimersByTime(150));
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(false);
    expect(grid.classList.contains('mdc__grid--in-right')).toBe(false);
    expect(monthLabel(host)).toBe('September');
  });

  it('horizontal wheel scroll navigates months (trackpad / shift+wheel)', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-08-01' }, () => {});
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    const grid = document.body.querySelector('.mdc__grid') as HTMLElement;
    expect(monthLabel(host)).toBe('August');

    act(() => {
      menu.dispatchEvent(
        new WheelEvent('wheel', {
          deltaX: -60,
          deltaY: 0,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(true);

    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('September');
  });

  it('one long, slow, continuous scroll gesture still changes exactly one month', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-08-01' }, () => {});
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    const grid = document.body.querySelector('.mdc__grid') as HTMLElement;
    expect(monthLabel(host)).toBe('August');

    // Simulate a long, slow, continuous horizontal swipe: many small wheel
    // deltas arriving with no pause long enough to count as a new gesture.
    // The old accumulator model would have crossed the 40px threshold ~5x
    // here; the gesture lock must still fire only once.
    for (let i = 0; i < 60; i++) {
      act(() => {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX: -12, deltaY: 0, bubbles: true, cancelable: true }),
        );
      });
      act(() => vi.advanceTimersByTime(10));
    }

    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('September');
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(false);

    // No queued/delayed second change ever fires after the gesture ends.
    act(() => vi.advanceTimersByTime(1000));
    expect(monthLabel(host)).toBe('September');
  });

  it('a long, fast, continuous swipe (same-tick bursts + momentum tail) still changes exactly one month', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-08-01' }, () => {});
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    const grid = document.body.querySelector('.mdc__grid') as HTMLElement;
    expect(monthLabel(host)).toBe('August');

    // Same-tick burst: several wheel events dispatched synchronously with no
    // render between them — exactly how a fast trackpad fires events. Only the
    // first may ever cause a change; the rest must read the just-set lock.
    act(() => {
      for (let i = 0; i < 6; i++) {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX: -120, deltaY: 0, bubbles: true, cancelable: true }),
        );
      }
    });

    // Long, fast, continuous stream: dense qualifying events with no pause.
    for (let i = 0; i < 40; i++) {
      act(() => {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX: -35, deltaY: 0, bubbles: true, cancelable: true }),
        );
      });
      act(() => vi.advanceTimersByTime(5));
    }

    // Momentum tail: sub-threshold events keep the trackpad "alive". The lock
    // must NOT be released by the quiet moment between them, so a later
    // qualifying event in the same physical gesture cannot double-fire.
    for (let i = 0; i < 6; i++) {
      act(() => {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX: -6, deltaY: 0, bubbles: true, cancelable: true }),
        );
      });
      act(() => vi.advanceTimersByTime(60));
    }
    act(() => {
      menu.dispatchEvent(
        new WheelEvent('wheel', { deltaX: -35, deltaY: 0, bubbles: true, cancelable: true }),
      );
    });

    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('September');
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(false);

    // Nothing queued/delayed: even after the gesture fully settles, still one.
    act(() => vi.advanceTimersByTime(1000));
    expect(monthLabel(host)).toBe('September');
  });

  it('two clearly separate swipes (fingers lifted) change two months, one per swipe', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-08-01' }, () => {});
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    expect(monthLabel(host)).toBe('August');

    const flick = (deltaX: number) =>
      act(() => {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX, deltaY: 0, bubbles: true, cancelable: true }),
        );
      });

    // Swipe 1: several dense events, then fingers lifted (gesture ended).
    flick(-30);
    flick(-25);
    act(() => vi.advanceTimersByTime(290)); // animation completes
    act(() => vi.advanceTimersByTime(250)); // gesture-end window fully closed
    expect(monthLabel(host)).toBe('September');

    // Swipe 2: a distinctly NEW motion after the fingers lifted → one more.
    flick(-30);
    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('October');
  });

  it('repeated distinct swipes never build a permanent lock (each advances one month)', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-01-01' }, () => {});
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    expect(monthLabel(host)).toBe('January');

    const flick = (deltaX: number) =>
      act(() => {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX, deltaY: 0, bubbles: true, cancelable: true }),
        );
      });

    const expected = ['February', 'March', 'April', 'May', 'June'];
    expected.forEach((month) => {
      // Distinct gesture: new motion, then a full settle (animation + >130ms
      // gesture-end debounce). A stuck lock would swallow every swipe after the
      // first; the debounced gesture-end detector re-arms it each time.
      flick(-30);
      flick(-25);
      act(() => vi.advanceTimersByTime(290)); // animation completes
      act(() => vi.advanceTimersByTime(250)); // gesture-end window fully closed
      expect(monthLabel(host)).toBe(month);
    });
  });

  it('a second swipe after only a short ~0.3s pause is recognized promptly', () => {
    vi.useFakeTimers();
    const host = mountRange({ from: '2026-08-01' }, () => {});
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    expect(monthLabel(host)).toBe('August');

    const flick = (deltaX: number) =>
      act(() => {
        menu.dispatchEvent(
          new WheelEvent('wheel', { deltaX, deltaY: 0, bubbles: true, cancelable: true }),
        );
      });

    // Swipe 1 → August → September.
    flick(-30);
    flick(-25);
    act(() => vi.advanceTimersByTime(290)); // animation settles
    expect(monthLabel(host)).toBe('September');

    // Lift fingers and, after only a short pause (~0.3s, just past the 130ms
    // gesture-end debounce), swipe again — it must register as a NEW gesture
    // promptly rather than being swallowed by a lingering lock.
    act(() => vi.advanceTimersByTime(300));
    flick(-30);
    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('October');

    // And a third time, to confirm it keeps working in sequence.
    act(() => vi.advanceTimersByTime(300));
    flick(-30);
    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('November');
  });

  it('touch swipe navigates months and swallows the trailing click', () => {
    vi.useFakeTimers();
    const onRange = vi.fn();
    const host = mountRange({ from: '2026-08-01' }, onRange);
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    const grid = document.body.querySelector('.mdc__grid') as HTMLElement;
    expect(monthLabel(host)).toBe('August');

    act(() => {
      menu.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerType: 'touch',
          clientX: 200,
          clientY: 100,
          bubbles: true,
        }),
      );
      menu.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerType: 'touch',
          clientX: 80,
          clientY: 105,
          bubbles: true,
        }),
      );
    });
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(true);

    const someDay = document.body.querySelector('.mdc__day') as HTMLButtonElement;
    act(() => {
      someDay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onRange).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe('September');
  });

  it('mirrors swipe/animation direction in RTL (Arabic)', () => {
    vi.useFakeTimers();
    const host = mount(
      <Provider store={arStore}>
        <RangeHarness initial={{ from: '2026-08-01' }} onRange={() => {}} />
      </Provider>,
    );
    openTrigger(host);

    const menu = document.body.querySelector('.mdc__menu') as HTMLElement;
    const grid = document.body.querySelector('.mdc__grid') as HTMLElement;
    expect(monthLabel(host)).toBe(MONTHS_AR[7]); // August

    // RTL: a left swipe goes BACKWARD (previous month) — mirrored from LTR.
    act(() => {
      menu.dispatchEvent(
        new PointerEvent('pointerdown', {
          pointerType: 'touch',
          clientX: 200,
          clientY: 100,
          bubbles: true,
        }),
      );
      menu.dispatchEvent(
        new PointerEvent('pointerup', {
          pointerType: 'touch',
          clientX: 80,
          clientY: 105,
          bubbles: true,
        }),
      );
    });
    expect(grid.classList.contains('mdc__grid--out-left')).toBe(true);
    act(() => vi.advanceTimersByTime(290));
    expect(monthLabel(host)).toBe(MONTHS_AR[6]); // July
  });
});