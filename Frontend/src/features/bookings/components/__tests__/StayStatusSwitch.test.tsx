// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import { DEFAULT_LANGUAGE, loadLanguage, translate } from '@/shared/i18n';
import { STAY_STATUSES } from '@/shared/utils/stayStatus';
import { STAY_LABELS } from '@/features/bookings/bookingsView';
import type { Booking, StayStatus } from '@/shared/types';
import { StayStatusSwitch } from '../StayStatusSwitch';

const t = (key: string) => translate(DEFAULT_LANGUAGE, key);

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const booking: Booking = {
  _id: 'b1',
  clientName: 'Ada Lovelace',
  hotelName: 'H1',
  guests: 2,
  rooms: 1,
  checkIn: '2026-01-01',
  checkOut: '2026-01-03',
  totalAmount: 100,
  totalCurrency: 'USD',
  hotelCost: 0,
  hotelCostCurrency: 'USD',
  amountPaid: 0,
  bookedBy: 'Sam',
  hotelPaymentDate: '2026-01-01',
  notes: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

let roots: Root[] = [];

function mount(stayStatus: StayStatus, onApply: (s: StayStatus) => void): HTMLElement {
  const store = configureStore({ reducer: { settings: settingsReducer } });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <Provider store={store}>
        <StayStatusSwitch booking={booking} stayStatus={stayStatus} onApply={onApply} />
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

afterEach(() => {
  act(() => {
    roots.forEach((root) => root.unmount());
  });
  roots = [];
  document.body.innerHTML = '';
});

describe('StayStatusSwitch', () => {
  beforeAll(async () => {
    await loadLanguage(DEFAULT_LANGUAGE);
  });

  it('labels the pill with the translated current status', () => {
    const host = mount('Scheduled', () => {});
    expect(host.querySelector('.bkd-pill--stay')?.textContent).toBe(t(STAY_LABELS.Scheduled));
  });

  it('shows the live dot only when checked in, and the cancelled modifier', () => {
    expect(mount('Checked In', () => {}).querySelector('.bkd-live-dot')).not.toBeNull();
    expect(mount('Scheduled', () => {}).querySelector('.bkd-live-dot')).toBeNull();
    expect(mount('Cancelled', () => {}).querySelector('.bkd-pill--stay-cancelled')).not.toBeNull();
  });

  it('opens a menu listing every stay status', () => {
    const host = mount('Scheduled', () => {});
    expect(document.querySelector('[role="menu"]')).toBeNull();

    click(host.querySelector('.bkd-pill--stay') as HTMLButtonElement);

    const items = document.querySelectorAll('.bkd-menu__item');
    expect(items).toHaveLength(STAY_STATUSES.length);
    expect(host.querySelector('.bkd-pill--stay')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('applies the chosen status and closes the menu', () => {
    const applied: StayStatus[] = [];
    const host = mount('Scheduled', (s) => applied.push(s));
    click(host.querySelector('.bkd-pill--stay') as HTMLButtonElement);

    const checkedIn = Array.from(document.querySelectorAll('.bkd-menu__item')).find(
      (el) => el.textContent?.includes(t(STAY_LABELS['Checked In'])),
    ) as HTMLElement;
    click(checkedIn);

    expect(applied).toEqual(['Checked In']);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it('closes on Escape', () => {
    const host = mount('Scheduled', () => {});
    click(host.querySelector('.bkd-pill--stay') as HTMLButtonElement);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();

    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
});
