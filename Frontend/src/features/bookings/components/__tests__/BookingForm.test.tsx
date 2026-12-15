// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { render, screen, within, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import bookingsReducer from '@/features/bookings/bookingsSlice';
import transfersReducer from '@/features/transfers/transfersSlice';
import carsReducer from '@/features/cars/carsSlice';
import hotelsReducer from '@/features/hotels/hotelsSlice';
import employeesReducer from '@/features/employees/employeesSlice';
import clientsReducer from '@/features/clients/clientsSlice';
import citiesReducer from '@/features/cities/citiesSlice';
import savedValuesReducer from '@/features/savedValues/savedValuesSlice';
import providersReducer from '@/features/providers/providersSlice';
import airlinesReducer from '@/features/airlines/airlinesSlice';
import inquiriesReducer from '@/features/inquiries/inquiriesSlice';
import settingsReducer, { setLanguage } from '@/features/settings/settingsSlice';
import authReducer, { authLoggedIn } from '@/features/auth/authSlice';
import exchangeRatesReducer from '@/features/exchangeRates/exchangeRatesSlice';
import { loadLanguage, translate } from '@/shared/i18n';
import type { AuthUser } from '@/shared/types';
import { BookingForm } from '../BookingForm';

// The form pulls live exchange rates through an RTK Query hook that would hit
// the network (and needs the API middleware in the store). The booking flow
// under test is independent of rates, so the hook is stubbed with a stable
// empty rate map. The shared invoice hook reads the rates slice straight from
// the store, so that reducer is mounted below.
vi.mock('@/features/exchangeRates/useExchangeRates', () => ({
  useExchangeRates: () => ({
    data: null,
    rates: {},
    lastUpdated: null,
    lastFetchedAt: null,
    status: 'idle',
    error: null,
    isFetching: false,
    stale: false,
    refresh: () => {},
  }),
}));

const LANG = 'en' as const;
const t = (key: string) => translate(LANG, key);

const authUser: AuthUser = {
  uid: 'u1',
  email: 'sam@example.com',
  displayName: 'Sam Seller',
  role: 'staff',
  companyId: 'c1',
  company: null,
};

function makeStore() {
  const store = configureStore({
    reducer: {
      bookings: bookingsReducer,
      transfers: transfersReducer,
      cars: carsReducer,
      hotels: hotelsReducer,
      employees: employeesReducer,
      clients: clientsReducer,
      cities: citiesReducer,
      savedValues: savedValuesReducer,
      providers: providersReducer,
      airlines: airlinesReducer,
      inquiries: inquiriesReducer,
      settings: settingsReducer,
      auth: authReducer,
      exchangeRates: exchangeRatesReducer,
    },
  });
  store.dispatch(setLanguage(LANG));
  store.dispatch(authLoggedIn(authUser));
  return store;
}

const prefill = {
  clientName: 'Ada Lovelace',
  hotelName: 'Grand Nile',
  checkIn: '2026-03-01',
  checkOut: '2026-03-04',
  guests: '2',
  rooms: '1',
  amountPaid: '0',
  notes: 'late check-in',
};

function renderForm(onClose: () => void = () => {}) {
  const store = makeStore();
  render(
    <Provider store={store}>
      <MemoryRouter>
        <BookingForm open editing={null} onClose={onClose} prefill={prefill} />
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

/** The two money inputs live inside the "Financials" section, in order:
 *  total amount, hotel cost, amount paid. Returns total + cost. */
function moneyFields(): [HTMLInputElement, HTMLInputElement] {
  const section = screen.getByText(t('form.section.money')).closest('section') as HTMLElement;
  const [total, cost] = within(section).getAllByRole('spinbutton');
  return [total as HTMLInputElement, cost as HTMLInputElement];
}

beforeAll(async () => {
  await loadLanguage(LANG);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BookingForm — new booking flow', () => {
  it('renders the new-booking dialog seeded from the prefill', () => {
    renderForm();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // Client fallback name is rendered in the client picker trigger.
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
  });

  it('blocks submission and reports the blank money fields', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const store = renderForm(onClose);

    await user.click(screen.getByRole('button', { name: t('common.save') }));

    expect(onClose).not.toHaveBeenCalled();
    expect(store.getState().bookings.bookings).toHaveLength(0);
    expect(screen.getAllByText(t('validation.required')).length).toBeGreaterThanOrEqual(2);
  });

  it('creates the booking, remembers it in the store and closes the dialog', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const store = renderForm(onClose);

    const [total, cost] = moneyFields();
    await user.clear(total);
    await user.type(total, '1000');
    await user.clear(cost);
    await user.type(cost, '600');

    await user.click(screen.getByRole('button', { name: t('common.save') }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    const bookings = store.getState().bookings.bookings;
    expect(bookings).toHaveLength(1);
    expect(bookings[0]).toMatchObject({
      clientName: 'Ada Lovelace',
      hotelName: 'Grand Nile',
      totalAmount: 1000,
      hotelCost: 600,
      amountPaid: 0,
      bookedBy: 'Sam Seller',
    });
    expect(bookings[0].bookingNumber).toBeTruthy();
  });
});
