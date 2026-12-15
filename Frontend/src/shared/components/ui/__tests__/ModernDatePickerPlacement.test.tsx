// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import type { SettingsState } from '@/features/settings/settingsSlice';
import { ModernDateRangePicker } from '../ModernDateRangePicker';

if (typeof window !== 'undefined' && typeof window.requestAnimationFrame !== 'function') {
  window.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    setTimeout(cb, 0)) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = ((id: number) =>
    clearTimeout(id)) as typeof window.cancelAnimationFrame;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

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

interface Geometry {
  anchorTop: number;
  anchorBottom: number;
  menuHeight: number;
  vw: number;
  vh: number;
}

const VW = 400;
const VH = 500;
const MENU_LEFT = 20;
const MENU_RIGHT = MENU_LEFT + 304;

function domRect(o: Record<string, number>): DOMRect {
  return o as unknown as DOMRect;
}

function rectOverrides(menuRect: DOMRect, anchorRect: DOMRect) {
  return function (this: Element): DOMRect {
    if (this.classList && this.classList.contains('mdc__menu')) return menuRect;
    if (this.classList && this.classList.contains('mdc')) return anchorRect;
    return domRect({ left: 20, right: 320, top: 20, bottom: 55, width: 300, height: 35, x: 20, y: 20 });
  };
}

describe('usePopupPlacement — calendar popup stays within the viewport', () => {
  it('flips the range popup above when opening downward would spill past the bottom edge', () => {
    // A 380px-tall popup opening below a trigger whose bottom sits at y=440 in a
    // 500px viewport would overflow the bottom → must flip up (mdc__menu--up).
    const g: Geometry = { anchorTop: 405, anchorBottom: 440, menuHeight: 380, vw: VW, vh: VH };
    const menuRect = domRect({
      left: MENU_LEFT,
      right: MENU_RIGHT,
      top: g.anchorBottom + 8,
      bottom: g.anchorBottom + 8 + g.menuHeight,
      width: MENU_RIGHT - MENU_LEFT,
      height: g.menuHeight,
      x: MENU_LEFT,
      y: g.anchorBottom + 8,
    });
    const anchorRect = domRect({ left: 20, right: 320, top: g.anchorTop, bottom: g.anchorBottom, width: 300, height: g.anchorBottom - g.anchorTop, x: 20, y: g.anchorTop });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      rectOverrides(menuRect, anchorRect),
    );
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      get: () => g.vw,
    });
    Object.defineProperty(document.documentElement, 'clientHeight', {
      configurable: true,
      get: () => g.vh,
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    act(() => {
      createRoot(host).render(
        <Provider store={store}>
          <RangeHarness />
        </Provider>,
      );
    });

    const trigger = host.querySelector('.mdc__trigger') as HTMLButtonElement;
    act(() => {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const menu = document.body.querySelector('.mdc__menu');
    expect(menu).not.toBeNull();
    expect(menu!.classList.contains('mdc__menu--up')).toBe(true);
  });

  it('keeps the range popup downward (no flip) when it fits below the trigger', () => {
    // Trigger high on the page with a short popup: plenty of room below, so it
    // must stay downward (no mdc__menu--up).
    const g: Geometry = { anchorTop: 20, anchorBottom: 55, menuHeight: 200, vw: VW, vh: VH };
    const menuRect = domRect({
      left: MENU_LEFT,
      right: MENU_RIGHT,
      top: g.anchorBottom + 8,
      bottom: g.anchorBottom + 8 + g.menuHeight,
      width: MENU_RIGHT - MENU_LEFT,
      height: g.menuHeight,
      x: MENU_LEFT,
      y: g.anchorBottom + 8,
    });
    const anchorRect = domRect({ left: 20, right: 320, top: g.anchorTop, bottom: g.anchorBottom, width: 300, height: g.anchorBottom - g.anchorTop, x: 20, y: g.anchorTop });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      rectOverrides(menuRect, anchorRect),
    );
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      get: () => g.vw,
    });
    Object.defineProperty(document.documentElement, 'clientHeight', {
      configurable: true,
      get: () => g.vh,
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    act(() => {
      createRoot(host).render(
        <Provider store={store}>
          <RangeHarness />
        </Provider>,
      );
    });

    const trigger = host.querySelector('.mdc__trigger') as HTMLButtonElement;
    act(() => {
      trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const menu = document.body.querySelector('.mdc__menu');
    expect(menu).not.toBeNull();
    expect(menu!.classList.contains('mdc__menu--up')).toBe(false);
  });
});

function RangeHarness() {
  const [value, setValue] = useState<{ from: string; to: string }>({ from: '', to: '' });
  return (
    <ModernDateRangePicker
      value={value}
      onChange={(r) => setValue({ from: r.from, to: r.to })}
    />
  );
}
