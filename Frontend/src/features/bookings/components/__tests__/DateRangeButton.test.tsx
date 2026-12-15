// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import { DEFAULT_LANGUAGE, loadLanguage, translate } from '@/shared/i18n';
import { DateRangeButton } from '../DateRangeButton';

const t = (key: string) => translate(DEFAULT_LANGUAGE, key);

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeStore() {
  return configureStore({ reducer: { settings: settingsReducer } });
}

let roots: Root[] = [];

function mount(from: string, to: string, onChange: (from: string, to: string) => void): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <Provider store={makeStore()}>
        <DateRangeButton from={from} to={to} onChange={onChange} />
      </Provider>,
    );
  });
  return host;
}

function click(el: Element): void {
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

function setDate(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    if (setter) setter.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

afterEach(() => {
  act(() => {
    roots.forEach((root) => root.unmount());
  });
  roots = [];
  document.body.innerHTML = '';
});

describe('DateRangeButton', () => {
  beforeAll(async () => {
    await loadLanguage(DEFAULT_LANGUAGE);
  });

  it('shows the all-dates label when no range is set', () => {
    const host = mount('', '', () => {});
    expect(host.querySelector('.bkd-datebtn span')?.textContent).toBe(t('bookings.dateFilterAll'));
  });

  it('is closed initially and opens a labelled dialog on click', () => {
    const host = mount('', '', () => {});
    expect(document.querySelector('.bkd-dates')).toBeNull();

    click(host.querySelector('.bkd-datebtn') as HTMLButtonElement);

    const dialog = document.querySelector('.bkd-dates');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('role')).toBe('dialog');
    expect(host.querySelector('.bkd-datebtn')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('reports a new from-date while keeping the existing to-date', () => {
    const calls: [string, string][] = [];
    const host = mount('', '2026-02-01', (from, to) => calls.push([from, to]));
    click(host.querySelector('.bkd-datebtn') as HTMLButtonElement);

    const fromInput = document.querySelector('.bkd-dates input') as HTMLInputElement;
    setDate(fromInput, '2026-01-15');

    expect(calls).toEqual([['2026-01-15', '2026-02-01']]);
  });

  it('reports a new to-date while keeping the existing from-date', () => {
    const calls: [string, string][] = [];
    const host = mount('2026-01-15', '', (from, to) => calls.push([from, to]));
    click(host.querySelector('.bkd-datebtn') as HTMLButtonElement);

    const inputs = document.querySelectorAll('.bkd-dates input');
    setDate(inputs[1] as HTMLInputElement, '2026-02-20');

    expect(calls).toEqual([['2026-01-15', '2026-02-20']]);
  });

  it('closes when a pointer-down lands outside the wrapper', () => {
    const host = mount('', '', () => {});
    click(host.querySelector('.bkd-datebtn') as HTMLButtonElement);
    expect(document.querySelector('.bkd-dates')).not.toBeNull();

    act(() => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    expect(document.querySelector('.bkd-dates')).toBeNull();
  });
});
