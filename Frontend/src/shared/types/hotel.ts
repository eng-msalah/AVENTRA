import type { CurrencyCode } from './common';

/**
 * Hotel inventory: room types, markup, photos, rate sheets and statistics.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/**
 * How a hotel's client price is derived from the room cost:
 * `percentage` = Cost + (Cost × value / 100), `fixed` = Cost + value.
 * The markup is computed in the room's cost currency first, then converted
 * to the booking's chosen currency.
 */
export type MarkupMode = 'percentage' | 'fixed';

/** Markup configuration (global default or per-hotel override). */
export interface HotelMarkup {
  mode: MarkupMode;
  /** Percentage points when mode is percentage, absolute amount when fixed. */
  value: number;
}

/** A single bookable room type with its per-night cost to the agency. */
export interface HotelRoomType {
  /** Local stable id within the hotel document (ObjectId-format). */
  id: string;
  /** Room type name, e.g. "Deluxe Sea View". */
  name: string;
  /** Cost charged to the agency, in costCurrency. */
  cost: number;
  costCurrency: CurrencyCode;
  /** How the cost is quoted: per room per night, or per person per night. */
  pricingBasis?: 'night' | 'person';
  /** Meal plan / board basis, e.g. "Half Board". */
  mealPlan?: string;
  /** Max adults this room type fits (optional). */
  maxOccupancy?: number;
  notes?: string;
  /** Price validity end (`YYYY-MM-DD`, inclusive). Expired prices are hidden
      from new bookings. */
  expiresAt?: string;
  /** Seasonal price periods (dates inclusive) overriding the default `cost`
      whenever a booking date falls inside their range. */
  pricePeriods?: RoomPricePeriod[];
}

/**
 * A seasonal price period for a room type: a different per-night cost that
 * applies only between `startDate` and `endDate` (both inclusive).
 */
export interface RoomPricePeriod {
  /** Local stable id within the room type. */
  id: string;
  /** Period start (`YYYY-MM-DD`, inclusive). */
  startDate: string;
  /** Period end (`YYYY-MM-DD`, inclusive). */
  endDate: string;
  /** Cost charged to the agency, per night/person, during this period. */
  cost: number;
  /** Defaults to the room type's costCurrency when omitted. */
  costCurrency?: CurrencyCode;
}

/** A photo attached to a hotel, stored as a shared Drive image URL. */
export interface HotelPhoto {
  /** Local stable id within the hotel document. */
  id: string;
  /** Shareable image URL (Drive), used directly in <img> and WhatsApp. */
  url: string;
  caption?: string;
}

/**
 * A rate sheet attached to a hotel: either a link to an externally hosted
 * document or a PDF uploaded through the backend.
 */
export interface HotelRateSheet {
  /** Local stable id within the hotel document. */
  id: string;
  /** Display title, e.g. "Winter 2026 rates". */
  name: string;
  /** Uploaded-file URL (kind 'pdf') or external link URL (kind 'link'). */
  url: string;
  kind?: 'link' | 'pdf';
  createdAt?: string;
  /** Rates validity end (`YYYY-MM-DD`, inclusive). */
  expiresAt?: string;
}

/**
 * A hotel as a first-class entity: per-room-type costs, an optional markup
 * override and photos. Bookings link to it via `hotelId` + `roomTypeId` while
 * caching `hotelName` / `roomTypeName` for fast reads.
 */
export interface Hotel {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Hotel / resort name, e.g. "Sunrise Garden Beach Resort". */
  hotelName: string;
  /** Optional city / area, e.g. "Hurghada". */
  city?: string;
  /** Optional hotel phone. */
  phone?: string;
  /** Country code for phone normalization (e.g. "+20"). */
  defaultCountryCode?: string;
  /** Optional contact person at the hotel. */
  contactPerson?: string;
  /** Multiple labeled email addresses for hotel communication. */
  emails?: { label: string; address: string }[];
  /** Bookable room types with their per-night agency costs. */
  roomTypes: HotelRoomType[];
  /**
   * Per-hotel markup override. When absent the global default from Settings
   * (`settings.hotelMarkup`) applies.
   */
  markupOverride?: HotelMarkup;
  /** Photos attached to the hotel (shared Drive image URLs + captions). */
  photos: HotelPhoto[];
  /** Rate sheets (PDF uploads or links) shown on the hotel profile. */
  rateSheets: HotelRateSheet[];
  notes?: string;
  /** Archived hotels are hidden from new bookings but keep their history. */
  archived?: boolean;
  /** Contracted rates validity end (`YYYY-MM-DD`, inclusive). Expired hotels
      are hidden from new bookings. */
  expiresAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface HotelFilters {
  search: string;
  city: string;
}

export interface HotelStats {
  /** Total bookings linked to this hotel (by id or cached name). */
  total: number;
  /** Counts by payment status (the app's booking status model). */
  byStatus: { paid: number; partial: number; unpaid: number };
  /** Bookings per period bucket, keys depend on the requested range. */
  overTime: { key: string; count: number }[];
  /** Sum of `totalAmount` grouped by the booking's own currency. */
  revenueByCurrency: Record<string, number>;
  /** Sum of `amountPaid` grouped by the booking's own currency. */
  paidByCurrency: Record<string, number>;
  /** Last 10 linked bookings, newest first. */
  recentBookings: HotelRecentBooking[];
}

export interface HotelRecentBooking {
  _id: string;
  bookingNumber?: string;
  clientName: string;
  checkIn?: string;
  checkOut?: string;
  totalAmount?: number;
  totalCurrency?: string;
  amountPaid?: number;
  status: 'paid' | 'partial' | 'unpaid';
  createdAt?: string;
}

export interface HotelStatsResponse {
  ok: boolean;
  hotel?: Hotel;
  stats?: HotelStats;
  code?: string;
  error?: string;
}

export type HotelStatsRange = 'monthly' | 'weekly' | 'daily' | 'yearly';
