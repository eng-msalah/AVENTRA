import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { ExchangeRateData } from '@/shared/types';

const RATE_REFRESH_MS = 60 * 60 * 1000; // 1 hour

interface ErApiResponse {
  result: string;
  base_code: string;
  rates: Record<string, number>;
  time_last_update_unix?: number;
  time_last_update_utc?: string;
  time_next_update_unix?: number;
}

export const exchangeRatesApi = createApi({
  reducerPath: 'exchangeRatesApi',
  baseQuery: fetchBaseQuery({ baseUrl: 'https://open.er-api.com/v6/latest/' }),
  tagTypes: ['ExchangeRates'],
  refetchOnMountOrArgChange: RATE_REFRESH_MS / 1000,
  endpoints: (builder) => ({
    getRates: builder.query<ExchangeRateData, void>({
      query: () => 'USD',
      transformResponse: (res: ErApiResponse): ExchangeRateData => {
        const now = new Date().toISOString();
        const lastUpdated = res.time_last_update_unix
          ? new Date(res.time_last_update_unix * 1000).toISOString()
          : now;
        const nextUpdate = res.time_next_update_unix
          ? new Date(res.time_next_update_unix * 1000).toISOString()
          : new Date(Date.now() + RATE_REFRESH_MS).toISOString();
        return {
          base: res.base_code || 'USD',
          rates: res.rates ?? {},
          lastUpdated,
          nextUpdate,
          source: 'open.er-api.com',
        };
      },
      keepUnusedDataFor: RATE_REFRESH_MS / 1000,
    }),
  }),
});

export const { useGetRatesQuery } = exchangeRatesApi;
