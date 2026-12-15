import { describe, expect, it } from 'vitest';
import type { HotelRoomType } from '@/shared/types';
import {
  currentRoomPrice,
  isRoomPriceExpired,
  lowestRoomPrice,
  roomPriceForDate,
} from '@/shared/utils/finance/roomPricing';

const makeRoom = (over: Partial<HotelRoomType> = {}): HotelRoomType => ({
  id: 'room-1',
  name: 'Deluxe',
  cost: 100,
  costCurrency: 'EGP',
  pricingBasis: 'night',
  ...over,
});

describe('roomPriceForDate', () => {
  it('uses the default cost when no period covers the date', () => {
    const room = makeRoom({
      pricePeriods: [
        { id: 'p1', startDate: '2026-06-01', endDate: '2026-09-30', cost: 250 },
      ],
    });
    expect(roomPriceForDate(room, '2026-03-10')?.cost).toBe(100);
  });

  it('picks the period covering the date (both ends inclusive)', () => {
    const room = makeRoom({
      pricePeriods: [
        { id: 'p1', startDate: '2026-06-01', endDate: '2026-09-30', cost: 250 },
      ],
    });
    expect(roomPriceForDate(room, '2026-06-01')?.cost).toBe(250);
    expect(roomPriceForDate(room, '2026-09-30')?.cost).toBe(250);
    expect(roomPriceForDate(room, '2026-10-01')?.cost).toBe(100);
  });

  it('uses the period currency when the period overrides it', () => {
    const room = makeRoom({
      pricePeriods: [
        { id: 'p1', startDate: '2026-06-01', endDate: '2026-09-30', cost: 60, costCurrency: 'USD' },
      ],
    });
    const price = roomPriceForDate(room, '2026-07-01');
    expect(price?.cost).toBe(60);
    expect(price?.costCurrency).toBe('USD');
  });
});

describe('currentRoomPrice', () => {
  it('resolves a period whose range includes today', () => {
    const room = makeRoom({
      pricePeriods: [
        { id: 'p1', startDate: '2000-01-01', endDate: '2099-12-31', cost: 300 },
      ],
    });
    expect(currentRoomPrice(room)?.cost).toBe(300);
  });
});

describe('lowestRoomPrice', () => {
  it('returns the minimum across default and periods', () => {
    const room = makeRoom({
      pricePeriods: [
        { id: 'p1', startDate: '2026-06-01', endDate: '2026-09-30', cost: 80 },
        { id: 'p2', startDate: '2026-12-01', endDate: '2026-12-31', cost: 150 },
      ],
    });
    expect(lowestRoomPrice(room)?.cost).toBe(80);
  });
});

describe('isRoomPriceExpired', () => {
  it('is open when there are no periods and no contract expiry', () => {
    expect(isRoomPriceExpired(makeRoom())).toBe(false);
  });

  it('is expired when the contract expiry date has passed', () => {
    expect(isRoomPriceExpired(makeRoom({ expiresAt: '2020-01-01' }))).toBe(true);
  });

  it('stays open when every period has ended but the contract has not', () => {
    const room = makeRoom({
      pricePeriods: [{ id: 'p1', startDate: '2020-01-01', endDate: '2020-12-31', cost: 100 }],
    });
    expect(isRoomPriceExpired(room)).toBe(false);
  });

  it('stays open for an upcoming period too (dates outside periods use the default)', () => {
    const room = makeRoom({
      pricePeriods: [
        { id: 'p1', startDate: '2020-01-01', endDate: '2020-12-31', cost: 100 },
        { id: 'p2', startDate: '2099-01-01', endDate: '2099-12-31', cost: 200 },
      ],
    });
    expect(isRoomPriceExpired(room)).toBe(false);
  });
});