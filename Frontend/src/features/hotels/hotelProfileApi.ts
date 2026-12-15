import type { HotelStatsRange, HotelStatsResponse } from '@/shared/types';
import { authedFetch } from '@/shared/api/client';

/**
 * Fetches booking statistics for a hotel from the backend
 * (`GET /api/hotels/:id/stats`). The response aggregates counts/status/over-time
 * buckets and per-currency amounts; the caller converts the amounts with the
 * live exchange rates it already holds.
 */

export async function fetchHotelStats(
  hotelId: string,
  range: HotelStatsRange = 'monthly',
): Promise<HotelStatsResponse> {
  const res = await authedFetch(
    'GET',
    `/hotels/${encodeURIComponent(hotelId)}/stats?range=${range}`,
  );
  return res as HotelStatsResponse;
}
