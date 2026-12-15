import { describe, expect, it } from 'vitest';
import type { Booking, Excursion, Flight, Transfer } from '@/shared/types';
import type { ClientProfile } from '@/shared/utils/clientProfile';
import { buildProfileMonthly } from '../clientProfileView';

const BASE = 'USD';
const RATES = { USD: 1 };

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** ISO date for a month offset from the current month (0 = current). */
function isoDate(offset: number, day = 15): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offset, day);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function monthKey(offset: number): string {
  return isoDate(offset).slice(0, 7);
}

function booking(patch: Partial<Booking> = {}): Booking {
  return {
    _id: 'b1',
    clientId: 'c1',
    clientName: 'Ada',
    hotelName: 'H',
    checkIn: isoDate(-2),
    checkOut: isoDate(-2, 20),
    totalAmount: 100,
    totalCurrency: BASE,
    hotelCost: 0,
    hotelCostCurrency: BASE,
    amountPaid: 0,
    createdAt: isoDate(0),
    ...patch,
  } as Booking;
}

function transfer(patch: Partial<Transfer> = {}): Transfer {
  return {
    _id: 't1',
    clientId: 'c1',
    clientName: 'Ada',
    origin: 'client',
    date: isoDate(-3),
    price: 50,
    currency: BASE,
    paidAmount: 0,
    createdAt: isoDate(0),
    ...patch,
  } as Transfer;
}

function excursion(patch: Partial<Excursion> = {}): Excursion {
  return {
    _id: 'e1',
    clientId: 'c1',
    clientName: 'Ada',
    tripDate: isoDate(-4),
    trips: [{ tripType: 'Tour', tripDate: isoDate(-4), tripTime: '08:00' }],
    clientPrice: 75,
    clientCurrency: BASE,
    providerCost: 0,
    providerCostCurrency: BASE,
    amountPaid: 0,
    createdAt: isoDate(0),
    ...patch,
  } as Excursion;
}

function flight(patch: Partial<Flight> = {}): Flight {
  return {
    _id: 'f1',
    clientId: 'c1',
    clientName: 'Ada',
    departureDate: isoDate(-5),
    clientPrice: 25,
    clientCurrency: BASE,
    ticketCost: 0,
    ticketCostCurrency: BASE,
    amountPaid: 0,
    createdAt: isoDate(0),
    ...patch,
  } as Flight;
}

function profile(patch: Partial<ClientProfile> = {}): ClientProfile {
  return {
    key: 'c1',
    clientId: 'c1',
    name: 'Ada',
    bookings: [],
    transfers: [],
    excursions: [],
    flights: [],
    ...patch,
  };
}

function valueAt(months: ReturnType<typeof buildProfileMonthly>, key: string): number {
  return months.find((month) => month.key === key)?.value ?? 0;
}

describe('buildProfileMonthly', () => {
  it('buckets bookings by check-in month, not row creation date', () => {
    const months = buildProfileMonthly(profile({ bookings: [booking()] }), BASE, RATES, 'en', '1y');

    expect(valueAt(months, monthKey(-2))).toBe(100);
    expect(valueAt(months, monthKey(0))).toBe(0);
  });

  it('includes future service dates instead of collapsing them into today', () => {
    const months = buildProfileMonthly(
      profile({ bookings: [booking({ checkIn: isoDate(1) })] }),
      BASE,
      RATES,
      'en',
      '1y',
    );

    expect(valueAt(months, monthKey(1))).toBe(100);
    expect(valueAt(months, monthKey(0))).toBe(0);
  });

  it('uses the transfer date and skips complimentary pickups', () => {
    const months = buildProfileMonthly(
      profile({
        transfers: [
          transfer(),
          transfer({ _id: 't2', origin: 'complimentary_pickup', date: isoDate(-2) }),
        ],
      }),
      BASE,
      RATES,
      'en',
      '1y',
    );

    expect(valueAt(months, monthKey(-3))).toBe(50);
    expect(months.reduce((sum, month) => sum + month.value, 0)).toBe(50);
  });

  it('uses the first excursion stop and the flight departure date', () => {
    const months = buildProfileMonthly(
      profile({
        excursions: [
          excursion({
            tripDate: isoDate(-1),
            trips: [{ tripType: 'Tour', tripDate: isoDate(-4), tripTime: '08:00' }],
          }),
        ],
        flights: [flight()],
      }),
      BASE,
      RATES,
      'en',
      '1y',
    );

    expect(valueAt(months, monthKey(-4))).toBe(75);
    expect(valueAt(months, monthKey(-5))).toBe(25);
    expect(valueAt(months, monthKey(-1))).toBe(0);
  });

  it('starts the all-time chart at the earliest service date', () => {
    const months = buildProfileMonthly(
      profile({ bookings: [booking()], flights: [flight()] }),
      BASE,
      RATES,
      'en',
      'all',
    );

    expect(months).toHaveLength(6);
    expect(months[0].key).toBe(monthKey(-5));
    expect(valueAt(months, monthKey(-5))).toBe(25);
    expect(valueAt(months, monthKey(-2))).toBe(100);
  });

  it('falls back to createdAt when a service date is missing', () => {
    const months = buildProfileMonthly(
      profile({ bookings: [booking({ checkIn: '', createdAt: isoDate(-6) })] }),
      BASE,
      RATES,
      'en',
      '1y',
    );

    expect(valueAt(months, monthKey(-6))).toBe(100);
  });
});
