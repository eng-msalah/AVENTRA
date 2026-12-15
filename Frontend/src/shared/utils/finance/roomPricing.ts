import type { CurrencyCode, HotelRoomType, RoomPricePeriod } from '@/shared/types';
import { todayIso } from '@/shared/utils/auth/expiry';

/**
 * Date-range pricing for room types: the default `cost` applies everywhere,
 * but a seasonal `pricePeriods` entry (dates inclusive, `YYYY-MM-DD`) overrides
 * it whenever the booking date falls inside its range.
 */

export interface RoomPriceForDate {
  /** Effective per-night/person cost for the given date. */
  cost: number;
  /** Currency of that cost (period override, else the room default). */
  costCurrency: CurrencyCode;
  /** The matching period, when one covers the date. */
  period?: RoomPricePeriod;
}

/** Effective price for a specific `YYYY-MM-DD` date, or null when unknown. */
export function roomPriceForDate(
  room: HotelRoomType | undefined,
  date: string,
): RoomPriceForDate | null {
  if (!room || typeof date !== 'string' || !date) return null;
  const period =
    (room.pricePeriods ?? []).find(
      (p) => p.startDate && p.endDate && p.startDate <= date && date <= p.endDate,
    ) ?? undefined;
  if (period && Number.isFinite(period.cost) && period.cost >= 0) {
    return {
      cost: period.cost,
      costCurrency: period.costCurrency || room.costCurrency,
      period,
    };
  }
  if (!Number.isFinite(room.cost)) return null;
  return { cost: room.cost, costCurrency: room.costCurrency };
}

/** "Today's" effective price — for pickers/cards that have no specific date. */
export function currentRoomPrice(room: HotelRoomType | undefined): RoomPriceForDate | null {
  return roomPriceForDate(room, todayIso());
}

/** Lowest available per-night price across the default and all periods. */
export function lowestRoomPrice(
  room: HotelRoomType | undefined,
): { cost: number; costCurrency: CurrencyCode } | null {
  if (!room) return null;
  const amounts = [room.cost, ...(room.pricePeriods ?? []).map((p) => p.cost)]
    .filter((c): c is number => Number.isFinite(c) && c >= 0);
  if (amounts.length === 0) return null;
  const cost = Math.min(...amounts);
  const period = (room.pricePeriods ?? []).find((p) => p.cost === cost);
  return {
    cost,
    costCurrency: period?.costCurrency ?? room.costCurrency,
  };
}

/**
 * A room's price is closed for NEW bookings only when its contract `expiresAt`
 * has passed. Seasonal periods are pure price overrides: dates outside every
 * period still use the default room price, so they never close the room.
 */
export function isRoomPriceExpired(room: HotelRoomType | undefined): boolean {
  return isRoomContractExpired(room);
}

/** True when the room's own contract/expiry date has passed. */
export function isRoomContractExpired(room: HotelRoomType | undefined): boolean {
  if (!room?.expiresAt) return false;
  return room.expiresAt < todayIso();
}