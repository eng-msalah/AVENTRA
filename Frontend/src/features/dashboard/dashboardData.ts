import type { Booking, CurrencyCode } from '@/shared/types';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';

export const DASHBOARD_PERIODS = ['Daily', 'Weekly', 'Monthly', 'Annually'] as const;
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

export interface DashboardBucket {
  key: string;
  label: string;
  bookings: number;
  revenue: number | null;
}

export interface DashboardSummary {
  bookings: Booking[];
  periodBookings: Booking[];
  buckets: DashboardBucket[];
  totalRevenue: number | null;
  totalPaid: number | null;
  outstanding: number | null;
  payments: { paid: number; partial: number; unpaid: number };
  activeStays: number;
  activeRooms: number;
  channels: { name: string; count: number }[];
  properties: { name: string; count: number; rooms: number }[];
  hasUnconvertedCurrency: boolean;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function createBuckets(period: DashboardPeriod, now: Date): DashboardBucket[] {
  const starts: Date[] = [];
  if (period === 'Daily') {
    for (let offset = 29; offset >= 0; offset -= 1) {
      starts.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset));
    }
  } else if (period === 'Weekly') {
    const currentMonday = mondayOf(now);
    for (let offset = 11; offset >= 0; offset -= 1) {
      const monday = new Date(currentMonday);
      monday.setDate(monday.getDate() - offset * 7);
      starts.push(monday);
    }
  } else if (period === 'Monthly') {
    for (let offset = 11; offset >= 0; offset -= 1) {
      starts.push(new Date(now.getFullYear(), now.getMonth() - offset, 1));
    }
  } else {
    for (let offset = 4; offset >= 0; offset -= 1) {
      starts.push(new Date(now.getFullYear() - offset, 0, 1));
    }
  }

  return starts.map((start) => ({
    key:
      period === 'Daily'
        ? dateKey(start)
        : period === 'Weekly'
          ? dateKey(start)
          : period === 'Monthly'
            ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`
            : String(start.getFullYear()),
    label:
      period === 'Daily'
        ? start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : period === 'Weekly'
          ? start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : period === 'Monthly'
            ? start.toLocaleDateString(undefined, { month: 'short' })
            : String(start.getFullYear()),
    bookings: 0,
    revenue: 0,
  }));
}

function bucketKey(period: DashboardPeriod, date: Date): string {
  if (period === 'Daily') return dateKey(date);
  if (period === 'Weekly') return dateKey(mondayOf(date));
  if (period === 'Monthly') return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  return String(date.getFullYear());
}

function bookingTime(booking: Booking): number {
  const timestamp = Date.parse(booking.createdAt);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function paymentState(booking: Booking): 'paid' | 'partial' | 'unpaid' {
  const total = Number(booking.totalAmount) || 0;
  const paid = Number(booking.amountPaid) || 0;
  if (paid <= 0.001) return 'unpaid';
  if (total - paid <= 0.001) return 'paid';
  return 'partial';
}

function inBaseCurrency(amount: number, currency: CurrencyCode, base: CurrencyCode, rates: RateMap): number | null {
  return convertAmount(amount, currency, base, rates);
}

export function buildDashboardSummary(
  allBookings: Booking[],
  period: DashboardPeriod,
  baseCurrency: CurrencyCode,
  rates: RateMap,
  now = new Date(),
): DashboardSummary {
  const bookings = allBookings
    .filter((booking) => !booking.archived)
    .slice()
    .sort((a, b) => bookingTime(b) - bookingTime(a));
  const buckets = createBuckets(period, now);
  const bucketIndex = new Map(buckets.map((bucket, index) => [bucket.key, index]));
  const lowerBound = Date.parse(`${buckets[0]?.key}${period === 'Monthly' ? '-01' : period === 'Annually' ? '-01-01' : ''}`);
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const periodBookings = bookings.filter((booking) => {
    const timestamp = bookingTime(booking);
    if (!timestamp || timestamp >= nextDay) return false;
    return Number.isFinite(lowerBound) ? timestamp >= lowerBound : true;
  });

  let revenue = 0;
  let paid = 0;
  let outstanding = 0;
  let hasUnconvertedCurrency = false;
  const payments = { paid: 0, partial: 0, unpaid: 0 };
  const channelCounts = new Map<string, number>();
  const propertyCounts = new Map<string, { count: number; rooms: number }>();

  for (const booking of periodBookings) {
    const state = paymentState(booking);
    payments[state] += 1;

    const amount = Number(booking.totalAmount) || 0;
    const amountPaid = Number(booking.amountPaid) || 0;
    const revenueBase = inBaseCurrency(amount, booking.totalCurrency, baseCurrency, rates);
    const paidBase = inBaseCurrency(amountPaid, booking.totalCurrency, baseCurrency, rates);
    const outstandingBase = inBaseCurrency(Math.max(0, amount - amountPaid), booking.totalCurrency, baseCurrency, rates);
    if (revenueBase === null || paidBase === null || outstandingBase === null) {
      hasUnconvertedCurrency = true;
    } else {
      revenue += revenueBase;
      paid += paidBase;
      outstanding += outstandingBase;
    }

    const date = new Date(bookingTime(booking));
    const index = bucketIndex.get(bucketKey(period, date));
    if (index !== undefined) {
      const bucket = buckets[index];
      bucket.bookings += 1;
      if (bucket.revenue !== null && revenueBase !== null) bucket.revenue += revenueBase;
      else bucket.revenue = null;
    }

    const channel = booking.bookingSource?.trim() || 'Unspecified';
    channelCounts.set(channel, (channelCounts.get(channel) || 0) + 1);
    const property = booking.hotelName?.trim() || 'Unspecified';
    const propertyData = propertyCounts.get(property) || { count: 0, rooms: 0 };
    propertyData.count += 1;
    propertyData.rooms += Number(booking.rooms) || 0;
    propertyCounts.set(property, propertyData);
  }

  const today = dateKey(now);
  const activeBookings = bookings.filter((booking) => {
    if (bookingTime(booking) >= nextDay) return false;
    if (booking.stayStatus === 'Cancelled' || booking.stayStatus === 'No Show') return false;
    return booking.checkIn <= today && booking.checkOut > today;
  });

  const totalsAvailable = !hasUnconvertedCurrency;
  return {
    bookings,
    periodBookings,
    buckets,
    totalRevenue: totalsAvailable ? revenue : null,
    totalPaid: totalsAvailable ? paid : null,
    outstanding: totalsAvailable ? outstanding : null,
    payments,
    activeStays: activeBookings.length,
    activeRooms: activeBookings.reduce((sum, booking) => sum + (Number(booking.rooms) || 0), 0),
    channels: [...channelCounts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 4),
    properties: [...propertyCounts]
      .map(([name, values]) => ({ name, ...values }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
    hasUnconvertedCurrency,
  };
}

export function getBookingPaymentState(booking: Booking): 'paid' | 'partial' | 'unpaid' {
  return paymentState(booking);
}
