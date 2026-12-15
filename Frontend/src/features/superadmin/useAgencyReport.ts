import { useCallback, useMemo } from 'react';
import { useAppSelector } from '@/shared/store/hooks';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import {
  apiErrorMessage,
  useGetAgencyReportQuery,
} from '@/features/superadmin/superAdminApi';
import type { AgencyReport } from '@/features/superadmin/superAdminRequests';

export type UseAgencyReportStatus = 'loading' | 'ready' | 'error';

/**
 * Cross-agency analytics for the Super Admin dashboards
 * (POST /api/superadmin/report). `companyId` optional — omit for the whole
 * platform, pass a tenant id to scope the report to one agency. The base
 * currency comes from app settings (defaults to USD) and exchange rates from
 * the standard rate source.
 *
 * Backed by the `superAdminApi` RTK Query cache: the request is keyed on
 * `{ base, rates, companyId }`, so identical subscriptions dedupe and switching
 * scope reuses cached reports. `refresh` forces a refetch.
 */
export function useAgencyReport(companyId?: string) {
  const { rates } = useExchangeRates();
  const base = useAppSelector((s) => s.settings.baseCurrency) || 'USD';

  const args = useMemo(
    () => ({ base, rates, companyId: companyId || undefined }),
    [base, rates, companyId],
  );

  const { data, isLoading, isError, error, refetch } =
    useGetAgencyReportQuery(args);

  const status: UseAgencyReportStatus = isLoading
    ? 'loading'
    : isError
      ? 'error'
      : 'ready';

  const refresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  return {
    report: (data ?? null) as AgencyReport | null,
    status,
    error: isError ? apiErrorMessage(error, 'Failed to load analytics') : '',
    base,
    refresh,
  };
}
