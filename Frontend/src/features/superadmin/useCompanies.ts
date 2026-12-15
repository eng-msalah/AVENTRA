import { useCallback } from 'react';
import {
  apiErrorMessage,
  useGetCompaniesQuery,
} from '@/features/superadmin/superAdminApi';
import type { ManagedCompany } from '@/features/superadmin/superAdminRequests';

export type UseCompaniesStatus = 'loading' | 'ready' | 'error';

/**
 * Tenant list for the Super Admin panel (GET /api/superadmin/companies), backed
 * by the `superAdminApi` RTK Query cache. `reload` forces a refetch; navigating
 * between panels reuses cached data instead of re-requesting.
 */
export function useCompanies() {
  const { data, isLoading, isError, error, refetch } = useGetCompaniesQuery();

  const status: UseCompaniesStatus = isLoading
    ? 'loading'
    : isError
      ? 'error'
      : 'ready';

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  return {
    companies: (data ?? []) as ManagedCompany[],
    status,
    error: isError ? apiErrorMessage(error, 'Failed to load companies') : '',
    reload,
  };
}
