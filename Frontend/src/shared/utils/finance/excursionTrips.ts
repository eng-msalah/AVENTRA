import type { Excursion, ExcursionTrip } from '@/shared/types';

/**
 * Resolves the full itinerary of an excursion.
 *
 * Multi-stop excursions store the stops in `trips`; the primary
 * `tripType`/`tripDate`/`tripTime` fields mirror the first stop and are used
 * as a fallback for records saved before the multi-stop feature.
 */
export function getExcursionTrips(e: Excursion): ExcursionTrip[] {
  const trips = Array.isArray(e.trips)
    ? e.trips.filter(
        (t) =>
          t && typeof t === 'object' && (t.tripType?.trim() || t.tripDate || t.tripTime),
      )
    : [];
  if (trips.length > 0) return trips;
  if (e.tripType || e.tripDate || e.tripTime) {
    return [{ tripType: e.tripType, tripDate: e.tripDate, tripTime: e.tripTime ?? '' }];
  }
  return [];
}
