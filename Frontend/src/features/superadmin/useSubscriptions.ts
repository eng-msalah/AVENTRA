import { useCallback } from 'react';
import {
  apiErrorMessage,
  useGetSubscriptionsQuery,
} from '@/features/superadmin/superAdminApi';
import type { ManagedSubscription } from '@/features/superadmin/superAdminRequests';

export type UseSubscriptionsStatus = 'loading' | 'ready' | 'error';

/**
 * Tenant subscription list for the Super Admin panel (GET
 * /api/superadmin/subscriptions) — one row per agency. Backed by the
 * `superAdminApi` RTK Query cache and shared across Super Admin pages.
 */
export function useSubscriptions() {
  const { data, isLoading, isError, error, refetch } = useGetSubscriptionsQuery();

  const status: UseSubscriptionsStatus = isLoading
    ? 'loading'
    : isError
      ? 'error'
      : 'ready';

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  return {
    subs: (data ?? []) as ManagedSubscription[],
    status,
    error: isError ? apiErrorMessage(error, 'Failed to load subscriptions') : '',
    reload,
  };
}
