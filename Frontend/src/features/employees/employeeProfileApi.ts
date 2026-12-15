import type { EmployeeStatsRange, EmployeeStatsResponse } from '@/shared/types';
import { authedFetch } from '@/shared/api/client';

/**
 * Fetches booking statistics for an employee from the backend
 * (`GET /api/employees/:id/stats` or `/api/employees/me/stats`). The response
 * aggregates counts/status/over-time buckets and per-currency amounts; the
 * caller converts the amounts with the live exchange rates it already holds.
 */

export async function fetchEmployeeStats(
  employeeId: string,
  range: EmployeeStatsRange = 'monthly',
): Promise<EmployeeStatsResponse> {
  const res = await authedFetch(
    'GET',
    `/employees/${encodeURIComponent(employeeId)}/stats?range=${range}`,
  );
  return res as EmployeeStatsResponse;
}

/** Fetches the signed-in user's own stats (resolved by their login account). */
export async function fetchMyEmployeeStats(
  range: EmployeeStatsRange = 'monthly',
): Promise<EmployeeStatsResponse> {
  const res = await authedFetch('GET', `/employees/me/stats?range=${range}`);
  return res as EmployeeStatsResponse;
}
