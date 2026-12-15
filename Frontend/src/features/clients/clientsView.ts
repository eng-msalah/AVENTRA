import type { CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import type { ClientProfile } from '@/shared/utils/clientProfile';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { transferTotals } from '@/shared/utils/finance/transferTotals';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { flightTotals } from '@/shared/utils/finance/flightTotals';

/**
 * View-model for the Clients (CRM ledger) screen.
 *
 * Pure constants, types and derived-data helpers extracted verbatim from
 * `pages/clients/ClientsPage.tsx`. Kept React-free so presenters and the route page
 * can share them.
 */

export const PAGE_SIZE = 9;
export const RING_R = 18;
export const RING_C = 2 * Math.PI * RING_R;

export type ServiceFilter = 'all' | 'booking' | 'transfer' | 'excursion' | 'flight';
export type StatusFilter = 'all' | 'paid' | 'outstanding' | 'repeat';
export type SortKey = 'value' | 'volume' | 'outstanding' | 'recent';
export type ServiceArrKey = 'bookings' | 'transfers' | 'excursions' | 'flights';

export const KIND_ARRAYS: Record<Exclude<ServiceFilter, 'all'>, ServiceArrKey> = {
  booking: 'bookings',
  transfer: 'transfers',
  excursion: 'excursions',
  flight: 'flights',
};

export const SERVICE_OPTIONS: { key: ServiceFilter; labelKey: string }[] = [
  { key: 'all', labelKey: 'clients.serviceAll' },
  { key: 'booking', labelKey: 'clientProfile.type.hotel' },
  { key: 'flight', labelKey: 'clientProfile.type.flight' },
  { key: 'transfer', labelKey: 'clientProfile.type.transfer' },
  { key: 'excursion', labelKey: 'clientProfile.type.excursion' },
];

export const SORT_OPTIONS: { key: SortKey; labelKey: string }[] = [
  { key: 'value', labelKey: 'clients.sortValue' },
  { key: 'volume', labelKey: 'clients.sortVolume' },
  { key: 'outstanding', labelKey: 'clients.sortOutstanding' },
  { key: 'recent', labelKey: 'clients.sortRecent' },
];

export const STATUS_TABS: { key: StatusFilter; labelKey: string }[] = [
  { key: 'all', labelKey: 'clients.filterAll' },
  { key: 'paid', labelKey: 'clients.filterFullyPaid' },
  { key: 'outstanding', labelKey: 'clients.filterOutstanding' },
  { key: 'repeat', labelKey: 'clients.filterRepeat' },
];

export const BAR_KINDS: { arrKey: ServiceArrKey; tone: 'p' | 's' | 't' | 'c'; labelKey: string }[] = [
  { arrKey: 'bookings', tone: 'p', labelKey: 'clientProfile.type.hotel' },
  { arrKey: 'transfers', tone: 's', labelKey: 'clientProfile.type.transfer' },
  { arrKey: 'excursions', tone: 't', labelKey: 'clientProfile.type.excursion' },
  { arrKey: 'flights', tone: 'c', labelKey: 'clientProfile.type.flight' },
];

export const AVATAR_TONES = ['a', 'b', 'c', 'd'] as const;

export interface ClientMetrics {
  charged: number;
  paid: number;
  remaining: number;
  services: number;
}

export function clientMetrics(c: ClientProfile, base: CurrencyCode, rates: RateMap): ClientMetrics {
  let charged = 0;
  let paid = 0;
  let remaining = 0;
  for (const b of c.bookings) {
    const t = bookingTotals(b, base, rates);
    charged += t.totalBase;
    paid += t.paidBase;
    remaining += t.remainingBase;
  }
  for (const tr of c.transfers) {
    const t = transferTotals(tr, base, rates);
    charged += t.priceBase;
    paid += t.paidBase;
    remaining += t.remainingBase;
  }
  for (const e of c.excursions) {
    const t = excursionTotals(e, base, rates);
    charged += t.priceBase;
    paid += t.paidBase;
    remaining += t.remainingBase;
  }
  for (const f of c.flights) {
    const t = flightTotals(f, base, rates);
    charged += t.priceBase;
    paid += t.paidBase;
    remaining += t.remainingBase;
  }
  const services =
    c.bookings.length + c.transfers.length + c.excursions.length + c.flights.length;
  return { charged, paid, remaining, services };
}
