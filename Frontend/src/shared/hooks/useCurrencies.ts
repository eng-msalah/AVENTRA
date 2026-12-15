import { useMemo } from 'react';
import type { Currency } from '@/shared/types';
import { mergeCurrencies } from '@/shared/utils/finance/currency';
import { useAppSelector } from '@/shared/store/hooks';

/** Built-in currencies + user-defined custom currencies. */
export function useCurrencies(): Currency[] {
  const custom = useAppSelector((s) => s.settings.customCurrencies);
  return useMemo(() => mergeCurrencies(custom), [custom]);
}
