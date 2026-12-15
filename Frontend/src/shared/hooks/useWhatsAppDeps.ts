import { useMemo } from 'react';
import type { RateMap } from '@/shared/utils/finance/currency';
import { useAppSelector } from '@/shared/store/hooks';
import { useCurrencies } from './useCurrencies';
import { useI18n } from './useI18n';
import type { WhatsAppDeps } from '@/shared/utils/messaging/whatsapp';

/**
 * Stable fallback so the deps memo never rebuilds while rates are still
 * loading (an inline `{}` would be a new object on every render).
 */
const EMPTY_RATES: RateMap = {};

/** Centralizes the settings/rates the WhatsApp builders need. */
export function useWhatsAppDeps(): WhatsAppDeps {
  const base = useAppSelector((s) => s.settings.baseCurrency);
  // Rates live in the store; this shared hook must not reach into the
  // exchange-rates feature. The app shell keeps the rates query subscribed.
  const rates = useAppSelector((s) => s.exchangeRates.data?.rates ?? EMPTY_RATES);
  const currencies = useCurrencies();
  const { lang } = useI18n();

  return useMemo(
    () => ({ base, rates, currencies, lang }),
    [base, rates, currencies, lang],
  );
}
