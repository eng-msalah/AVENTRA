import { useCallback, useMemo } from 'react';
import type { RateMap } from '@/shared/utils/finance/currency';
import {
  exchangeRatesApi,
  useGetRatesQuery,
} from '@/features/exchangeRates/exchangeRatesApi';
import { STALE_AFTER_MS } from '@/features/exchangeRates/exchangeRatesSlice';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';

// Keep the whole app on fresh rates: poll every 15 minutes and refetch when
// the window regains focus. The converter page subscribes even more
// aggressively (30s + focus) while it is mounted.
const POLL_INTERVAL_MS = 15 * 60 * 1000;

// Stable fallback so consumers that use `rates` as an effect/memo dependency
// never see a new object on every render while rates are still loading. Without
// this, an unloaded/failed rate fetch produces a fresh `{}` on each render and
// any effect keyed on `rates` (e.g. useAgencyReport) re-runs forever.
const EMPTY_RATES: RateMap = {};

export function useExchangeRates() {
  const dispatch = useAppDispatch();
  const slice = useAppSelector((s) => s.exchangeRates);
  const query = useGetRatesQuery(undefined, {
    pollingInterval: POLL_INTERVAL_MS,
    refetchOnFocus: true,
  });

  const rates: RateMap = useMemo(
    () => slice.data?.rates ?? EMPTY_RATES,
    [slice.data],
  );

  const stale = useMemo(() => {
    if (!slice.lastFetchedAt) return false;
    const elapsed = Date.now() - Date.parse(slice.lastFetchedAt);
    return elapsed > STALE_AFTER_MS;
  }, [slice.lastFetchedAt]);

  const refresh = useCallback(() => {
    dispatch(exchangeRatesApi.endpoints.getRates.initiate(undefined, { forceRefetch: true }));
  }, [dispatch]);

  return {
    data: slice.data,
    rates,
    lastUpdated: slice.data?.lastUpdated ?? null,
    lastFetchedAt: slice.lastFetchedAt,
    status: slice.status,
    error: slice.error,
    isFetching: query.isFetching,
    stale,
    refresh,
  };
}
