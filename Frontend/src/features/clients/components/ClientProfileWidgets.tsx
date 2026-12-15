import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Currency, CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { transferTotals } from '@/shared/utils/finance/transferTotals';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { formatDate, formatMoney } from '@/shared/utils/format';
import { useI18n } from '@/shared/hooks/useI18n';
import type { ClientProfile } from '@/shared/utils/clientProfile';
import {
  IconBuilding,
  IconCar,
  IconChevronLeft,
  IconCompass,
  IconDashboard,
  IconPlane,
} from '@/shared/components/ui';
import './clientProfile.css';

export type ProfileKind = 'booking' | 'transfer' | 'excursion' | 'flight';

export interface ProfileRecord {
  kind: ProfileKind;
  id: string;
  date: string;
  link: string;
  icon: ReactNode;
  refLabel: string;
  title: string;
  sub: string;
  amount: string;
  statusKey: string;
  statusTone: string;
}

export function statusOf(paid: number, remaining: number): { key: string; tone: string } {
  if (remaining <= 0.001) return { key: 'table.paidFull', tone: 'badge--success' };
  if (paid > 0) return { key: 'table.paidPartial', tone: 'badge--warning' };
  return { key: 'table.unpaid', tone: 'badge--danger' };
}

export function buildProfileRecords(
  client: ClientProfile,
  base: CurrencyCode,
  rates: RateMap,
  currencies: Currency[],
): ProfileRecord[] {
  const out: ProfileRecord[] = [];

  for (const b of client.bookings) {
    const tot = bookingTotals(b, base, rates);
    const st = statusOf(b.amountPaid, tot.remaining);
    out.push({
      kind: 'booking',
      id: b._id,
      date: b.createdAt ?? '',
      link: `/bookings?booking=${encodeURIComponent(b._id)}`,
      icon: <IconBuilding className="icon--sm" />,
      refLabel: b.bookingNumber ?? '—',
      title: b.hotelName,
      sub: `${formatDate(b.checkIn)} → ${formatDate(b.checkOut)}`,
      amount: formatMoney(b.totalAmount, b.totalCurrency, currencies),
      statusKey: st.key,
      statusTone: st.tone,
    });
  }

  for (const tr of client.transfers) {
    const tot = transferTotals(tr, base, rates);
    const st = statusOf(tr.paidAmount, tot.remaining);
    out.push({
      kind: 'transfer',
      id: tr._id,
      date: tr.createdAt ?? '',
      link: `/transfers?transfer=${encodeURIComponent(tr._id)}`,
      icon: <IconCar className="icon--sm" />,
      refLabel: tr.transferNumber ?? '—',
      title: `${tr.from} → ${tr.to}`,
      sub: formatDate(tr.date),
      amount: formatMoney(tr.price, tr.currency, currencies),
      statusKey: st.key,
      statusTone: st.tone,
    });
  }

  for (const e of client.excursions) {
    const tot = excursionTotals(e, base, rates);
    const st = statusOf(e.amountPaid ?? 0, tot.remaining);
    const trips = getExcursionTrips(e);
    const tripsSub = trips
      .map((t) => `${formatDate(t.tripDate)}${t.tripTime ? ` ${t.tripTime}` : ''}`)
      .join(' · ');
    out.push({
      kind: 'excursion',
      id: e._id,
      date: e.createdAt ?? '',
      link: `/excursions?excursion=${encodeURIComponent(e._id)}`,
      icon: <IconCompass className="icon--sm" />,
      refLabel: e.excursionNumber ?? '—',
      title: trips.map((t) => t.tripType).join(' + ') || '—',
      sub: tripsSub,
      amount: formatMoney(e.clientPrice, e.clientCurrency, currencies),
      statusKey: st.key,
      statusTone: st.tone,
    });
  }

  for (const f of client.flights) {
    const tot = flightTotals(f, base, rates);
    const st = statusOf(f.amountPaid ?? 0, tot.remaining);
    out.push({
      kind: 'flight',
      id: f._id,
      date: f.createdAt ?? '',
      link: `/flights?flight=${encodeURIComponent(f._id)}`,
      icon: <IconPlane className="icon--sm" />,
      refLabel: f.flightNumber ?? '—',
      title: `${f.from} → ${f.to}`,
      sub: formatDate(f.departureDate),
      amount: formatMoney(f.clientPrice, f.clientCurrency, currencies),
      statusKey: st.key,
      statusTone: st.tone,
    });
  }

  return out.sort((a, z) => z.date.localeCompare(a.date));
}

export function Breadcrumb({ name }: { name: string }) {
  const { t } = useI18n();
  return (
    <nav className="cp-breadcrumb" aria-label="breadcrumb">
      <Link to="/" className="cp-breadcrumb__link" title={t('nav.dashboard')}>
        <IconDashboard className="icon--sm" />
      </Link>
      {name && (
        <>
          <IconChevronLeft className="cp-breadcrumb__sep icon--sm" />
          <span className="cp-breadcrumb__current">{name}</span>
        </>
      )}
    </nav>
  );
}
