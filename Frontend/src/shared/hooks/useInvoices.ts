import { useCallback, useMemo } from 'react';
import type { Booking, Excursion, Flight, Transfer } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { useAppSelector } from '@/shared/store/hooks';
import { useCurrencies } from './useCurrencies';
import { useI18n } from './useI18n';
import { downloadInvoicePdf } from '@/shared/utils/documents/invoicePrint';
import {
  buildBookingInvoice,
  buildTransferInvoice,
  buildExcursionInvoice,
  buildFlightInvoice,
  buildClientStatement,
  type ClientStatementInput,
  type InvoiceDeps,
} from '@/shared/utils/documents/invoiceData';

/**
 * Stable fallback so the invoice deps memo never rebuilds while rates are
 * still loading (an inline `{}` would be a new object on every render).
 */
const EMPTY_RATES: RateMap = {};

export function useInvoices() {
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const agency = useAppSelector((s) => s.settings.agency);
  const termsAndConditions = useAppSelector(
    (s) => s.settings.termsAndConditions,
  );
  const providers = useAppSelector((s) => s.providers.providers);
  const airlines = useAppSelector((s) => s.airlines.airlines);
  // Rates live in the store; this shared hook must not reach into the
  // exchange-rates feature. The app shell keeps the rates query subscribed.
  const rates = useAppSelector((s) => s.exchangeRates.data?.rates ?? EMPTY_RATES);
  const currencies = useCurrencies();
  const { lang } = useI18n();

  const deps: InvoiceDeps = useMemo(
    () => ({ base, rates, currencies, agency, lang, termsAndConditions }),
    [base, rates, currencies, agency, lang, termsAndConditions],
  );

  const printBookingInvoice = useCallback(
    (booking: Booking) =>
      void downloadInvoicePdf(buildBookingInvoice(booking, deps), { kind: 'booking-voucher' }),
    [deps],
  );
  const printTransferInvoice = useCallback(
    (transfer: Transfer) => void downloadInvoicePdf(buildTransferInvoice(transfer, deps)),
    [deps],
  );
  const printExcursionInvoice = useCallback(
    (excursion: Excursion) => {
      const providerName = providers.find(
        (p) => p._id === excursion.providerId,
      )?.providerName;
      return void downloadInvoicePdf(buildExcursionInvoice(excursion, deps, providerName));
    },
    [deps, providers],
  );
  const printFlightInvoice = useCallback(
    (flight: Flight) => {
      const airlineName = airlines.find((a) => a._id === flight.airlineId)?.airlineName;
      return void downloadInvoicePdf(buildFlightInvoice(flight, deps, airlineName));
    },
    [deps, airlines],
  );
  const printClientStatement = useCallback(
    (client: ClientStatementInput) => void downloadInvoicePdf(buildClientStatement(client, deps)),
    [deps],
  );

  return {
    printBookingInvoice,
    printTransferInvoice,
    printExcursionInvoice,
    printFlightInvoice,
    printClientStatement,
  };
}
