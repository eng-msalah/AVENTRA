import type { CurrencyCode, Hotel, HotelMarkup, HotelRoomType } from '@/shared/types';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { round2 } from '@/shared/utils/format';

/**
 * Client-price derivation for hotels.
 *
 * The markup is always computed FIRST in the room's own cost currency:
 *   clientPrice = cost + (cost × value / 100)   when mode is 'percentage'
 *   clientPrice = cost + value                  when mode is 'fixed'
 * and then converted to the booking's chosen currency with the live rates.
 */

/** The markup that applies to a hotel (override, else the global default). */
export function resolveHotelMarkup(
  hotel: Hotel | undefined,
  globalDefault: HotelMarkup,
): HotelMarkup {
  if (hotel?.markupOverride && Number.isFinite(hotel.markupOverride.value)) {
    return hotel.markupOverride;
  }
  return Number.isFinite(globalDefault.value) ? globalDefault : { mode: 'percentage', value: 0 };
}

/** Applies the markup to a cost (both in the same currency). */
export function applyHotelMarkup(cost: number, markup: HotelMarkup): number {
  if (!Number.isFinite(cost) || cost <= 0) return 0;
  if (markup.mode === 'fixed') return round2(cost + markup.value);
  return round2(cost + (cost * markup.value) / 100);
}

/** The markup delta (clientPrice − cost) in the cost's currency. */
export function hotelMarkupDelta(cost: number, markup: HotelMarkup): number {
  return applyHotelMarkup(cost, markup) - cost;
}

/** Number of nights between check-in and check-out (ISO dates). */
export function hotelNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const from = new Date(`${checkIn}T00:00:00`);
  const to = new Date(`${checkOut}T00:00:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  const days = Math.round((to.getTime() - from.getTime()) / 86400000);
  return Math.max(0, days);
}

/**
 * Total agency cost for a room type across the stay:
 *  - 'night' basis: per-night cost × nights × rooms
 *  - 'person' basis: per-person cost × nights × guests
 */
export function roomTypeTotalCost(
  room: HotelRoomType | undefined,
  nights: number,
  rooms: number,
  guests: number,
): number {
  if (!room || !Number.isFinite(room.cost)) return 0;
  const multiplier =
    room.pricingBasis === 'person'
      ? Math.max(1, Math.floor(guests))
      : Math.max(1, Math.floor(rooms));
  return round2(room.cost * Math.max(0, nights) * multiplier);
}

export interface HotelPriceSuggestion {
  /** Agency cost for the whole stay, in the room's cost currency. */
  cost: number;
  costCurrency: CurrencyCode;
  /** Client total after markup, in the room's cost currency. */
  clientTotal: number;
  /** Client total converted to the booking's target currency (null when no rate). */
  convertedTotal: number | null;
  targetCurrency: CurrencyCode;
  markup: HotelMarkup;
}

/**
 * Computes the auto-fill suggestion for the Booking form: the agency cost
 * (room cost × nights × rooms/persons), the markup-applied client total, and
 * that total converted to the booking's currency. Returns null when there is
 * no selected room type.
 */
export function suggestHotelPrice(
  room: HotelRoomType | undefined,
  nights: number,
  rooms: number,
  guests: number,
  markup: HotelMarkup,
  targetCurrency: CurrencyCode,
  rates: RateMap | null | undefined,
): HotelPriceSuggestion | null {
  if (!room || !Number.isFinite(room.cost) || nights <= 0) return null;
  const cost = roomTypeTotalCost(room, nights, rooms, guests);
  if (cost <= 0) return null;
  const clientTotal = applyHotelMarkup(cost, markup);
  const convertedTotal = convertAmount(
    clientTotal,
    room.costCurrency,
    targetCurrency,
    rates,
  );
  return {
    cost,
    costCurrency: room.costCurrency,
    clientTotal,
    convertedTotal,
    targetCurrency,
    markup,
  };
}
