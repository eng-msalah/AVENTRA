// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSystemThemePreference } from './useSystemThemePreference';
import {
  applyTheme,
  readStoredTheme,
  resolveTheme,
  THEME_STORAGE_KEY,
  writeStoredTheme,
} from './themePreferences';

describe('theme preferences', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('uses the system preference when no valid mode is stored', () => {
    expect(readStoredTheme()).toBe('system');
    localStorage.setItem(THEME_STORAGE_KEY, 'unknown');
    expect(readStoredTheme()).toBe('system');
  });

  it('persists the selected mode and resolves system mode to a palette', () => {
    writeStoredTheme('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('applies the resolved palette to the document root', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('shares and cleans up one operating-system theme listener', () => {
    let isDark = false;
    const listeners = new Set<EventListener>();
    const addEventListener = vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function') listeners.add(listener);
    });
    const removeEventListener = vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function') listeners.delete(listener);
    });
    const mediaQuery = {
      get matches() {
        return isDark;
      },
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addEventListener,
      removeEventListener,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    } satisfies MediaQueryList;
    const previousMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => mediaQuery),
    });

    try {
      const first = renderHook(() => useSystemThemePreference());
      const second = renderHook(() => useSystemThemePreference());
      expect(addEventListener).toHaveBeenCalledTimes(1);

      isDark = true;
      act(() => listeners.forEach((listener) => listener(new Event('change'))));
      expect(first.result.current).toBe(true);
      expect(second.result.current).toBe(true);

      first.unmount();
      expect(removeEventListener).not.toHaveBeenCalled();
      second.unmount();
      expect(removeEventListener).toHaveBeenCalledTimes(1);
    } finally {
      if (previousMatchMedia) {
        Object.defineProperty(window, 'matchMedia', previousMatchMedia);
      } else {
        Reflect.deleteProperty(window, 'matchMedia');
      }
    }
  });
});
