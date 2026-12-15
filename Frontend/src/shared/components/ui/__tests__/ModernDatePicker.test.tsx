// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import type { SettingsState } from '@/features/settings/settingsSlice';
import { ModernDatePicker } from '../ModernDatePicker';

if (typeof window !== 'undefined' && typeof window.requestAnimationFrame !== 'function') {
  window.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    setTimeout(cb, 0)) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = ((id: number) =>
    clearTimeout(id)) as typeof window.cancelAnimationFrame;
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

function mount(node: ReactNode): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  act(() => {
    createRoot(host).render(node);
  });
  return host;
}

function openTrigger(host: HTMLElement): void {
  const trigger = host.querySelector('.mdc__trigger') as HTMLButtonElement;
  act(() => {
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function dayByLabel(_host: HTMLElement, label: string): HTMLButtonElement | null {
  // Days render inside the portaled open calendar (document.body).
  return (
    Array.from(document.body.querySelectorAll<HTMLButtonElement>('.mdc__day')).find(
      (b) => b.getAttribute('aria-label') === label,
    ) ?? null
  );
}

function SingleHarness({
  initial,
  onPick,
}: {
  initial: string;
  onPick: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <ModernDatePicker
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        onPick(e.target.value);
      }}
    />
  );
}

function mountSingle(initial: string, onPick: (value: string) => void) {
  return mount(
    <Provider store={store}>
      <SingleHarness initial={initial} onPick={onPick} />
    </Provider>,
  );
}

afterEach(() => {
  vi.clearAllTimers();
  document.body.innerHTML = '';
});

describe('ModernDatePicker calendar grid', () => {
  it('renders muted adjacent-month days next to the current month', () => {
    const host = mountSingle('2026-08-15', () => {});
    openTrigger(host);

    const days = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.mdc__day'));
    expect(days).toHaveLength(42);

    const muted = days.filter((d) => d.classList.contains('mdc__day--muted'));
    expect(muted).toHaveLength(11);
    expect(days[0].getAttribute('aria-label')).toBe('26/07/2026');
    expect(days[days.length - 1].getAttribute('aria-label')).toBe('05/09/2026');
  });

  it('picking a muted adjacent-month day emits its ISO and closes', () => {
    const onPick = vi.fn();
    const host = mountSingle('2026-08-15', onPick);
    openTrigger(host);

    const mutedDay = dayByLabel(host, '26/07/2026');
    expect(mutedDay).not.toBeNull();
    expect(mutedDay!.classList.contains('mdc__day--muted')).toBe(true);
    expect(mutedDay!.disabled).toBe(false);

    act(() => {
      mutedDay!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onPick).toHaveBeenCalledWith('2026-07-26');
    expect(document.body.querySelector('.mdc__menu')).toBeNull();
  });

  it('keeps min/max enforcement on muted days', () => {
    const onPick = vi.fn();
    const host = mount(
      <Provider store={store}>
        <ModernDatePicker
          value="2026-08-15"
          min="2026-08-01"
          onChange={(e) => onPick(e.target.value)}
        />
      </Provider>,
    );
    openTrigger(host);

    const beforeMin = dayByLabel(host, '31/07/2026');
    expect(beforeMin).not.toBeNull();
    expect(beforeMin!.disabled).toBe(true);

    const inRange = dayByLabel(host, '26/07/2026');
    expect(inRange!.disabled).toBe(true);
    expect(dayByLabel(host, '01/08/2026')!.disabled).toBe(false);
  });
});