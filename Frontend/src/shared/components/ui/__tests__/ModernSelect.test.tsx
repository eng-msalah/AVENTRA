// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ModernSelect } from '../ModernSelect';

function mount(node: ReactNode): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  act(() => {
    createRoot(host).render(node);
  });
  return host;
}

function openTrigger(host: HTMLElement): void {
  const trigger = host.querySelector('.msel__trigger') as HTMLButtonElement;
  act(() => {
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

// The open menu is rendered through a React portal attached to document.body,
// so it is a sibling of `host`, not a child. Query the whole body instead.
const optSelector = '.msel__option';

// React tracks <input> value via a native setter; a plain `.value = x` +
// dispatchEvent does not fire React's onChange. Use the tracker-aware approach
// (same trick testing-library uses) so the controlled query updates.
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set;
  act(() => {
    if (setter) setter.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ModernSelect', () => {
  it('renders every option in the open menu', () => {
    const host = mount(
      <ModernSelect value="" onChange={() => {}}>
        <option value="">All</option>
        <option value="white-hills">White Hills</option>
        <option value="sunrise">Sunrise Garden Beach</option>
      </ModernSelect>,
    );

    openTrigger(host);

    const options = Array.from(document.body.querySelectorAll(optSelector));
    expect(options).toHaveLength(3);
    const labels = options.map((o) => o.textContent?.trim());
    expect(labels).toContain('All');
    expect(labels).toContain('White Hills');
    expect(labels).toContain('Sunrise Garden Beach');
  });

  it('shows the selected value on the trigger and marks it in the menu', () => {
    const host = mount(
      <ModernSelect value="sunrise" onChange={() => {}}>
        <option value="white-hills">White Hills</option>
        <option value="sunrise">Sunrise Garden Beach</option>
      </ModernSelect>,
    );

    expect(host.querySelector('.msel__value')?.textContent).toBe('Sunrise Garden Beach');

    openTrigger(host);
    expect(document.body.querySelectorAll('.msel__option--selected')).toHaveLength(1);
  });

  it('filters the option list when searchable and typing a query', () => {
    const host = mount(
      <ModernSelect value="" onChange={() => {}} searchable searchPlaceholder="Search…">
        <option value="1">White Hills</option>
        <option value="2">Sunrise Garden Beach</option>
        <option value="3">Marina Inn</option>
      </ModernSelect>,
    );

    openTrigger(host);

    const input = document.body.querySelector('.msel__search-input') as HTMLInputElement;
    expect(input).not.toBeNull();

    typeInto(input, 'sun');

    const labels = Array.from(document.body.querySelectorAll(optSelector)).map((o) =>
      o.textContent?.trim(),
    );
    expect(labels).toEqual(['Sunrise Garden Beach']);
  });

  it('shows the no-match message when a search query matches nothing', () => {
    const host = mount(
      <ModernSelect
        value=""
        onChange={() => {}}
        searchable
        searchPlaceholder="Search…"
        noMatchText="Nothing found"
      >
        <option value="1">White Hills</option>
      </ModernSelect>,
    );

    openTrigger(host);

    const input = document.body.querySelector('.msel__search-input') as HTMLInputElement;
    typeInto(input, 'xyzzz');

    const noMatch = document.body.querySelector('.msel__no-match');
    expect(noMatch?.textContent).toContain('Nothing found');
    expect(document.body.querySelectorAll(optSelector)).toHaveLength(0);
  });

  it('picking a filtered option fires onChange and closes the menu', () => {
    let picked = '';
    const host = mount(
      <ModernSelect
        value=""
        onChange={(e) => {
          picked = e.target.value;
        }}
        searchable
        searchPlaceholder="Search…"
      >
        <option value="1">White Hills</option>
        <option value="2">Sunrise Garden Beach</option>
      </ModernSelect>,
    );

    openTrigger(host);

    const input = document.body.querySelector('.msel__search-input') as HTMLInputElement;
    typeInto(input, 'sun');

    const option = document.body.querySelector(optSelector) as HTMLElement;
    act(() => {
      option.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(picked).toBe('2');
    expect(document.body.querySelectorAll(optSelector)).toHaveLength(0);
  });

  it('flattens options generated from an array (filter-pill usage)', () => {
    const hotels = ['White Hills', 'Sunrise Garden Beach', 'Marina Inn'];
    const host = mount(
      <ModernSelect value="" onChange={() => {}}>
        <option value="">
          Hotel: All
        </option>
        {hotels.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </ModernSelect>,
    );

    openTrigger(host);
    const labels = Array.from(document.body.querySelectorAll(optSelector)).map((o) => o.textContent?.trim());
    expect(labels).toEqual(['Hotel: All', 'White Hills', 'Sunrise Garden Beach', 'Marina Inn']);
  });
});