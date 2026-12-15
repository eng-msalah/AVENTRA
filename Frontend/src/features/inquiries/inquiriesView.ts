import type {
  Inquiry,
  InquiryConvertKind,
  InquiryFilters,
  InquirySortKey,
  InquiryStatus,
  InquiryType,
  SortDirection,
} from '@/shared/types';
import type {
  BookingFormPrefill,
  ExcursionFormPrefill,
  FlightFormPrefill,
  TransferFormPrefill,
} from '@/shared/utils/validation';

/**
 * View-model for the Inquiries screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/inquiries/InquiriesPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const EMPTY_FILTERS: InquiryFilters = {
  search: '',
  status: '',
  inquiryType: '',
  assignedTo: '',
  dateFrom: '',
  dateTo: '',
};

export const STATUSES: InquiryStatus[] = ['new', 'contacted', 'quoted', 'won', 'lost'];
export const TYPES: InquiryType[] = ['hotel', 'transfer', 'excursion', 'flight', 'other'];
export const PAGE_SIZE = 6;
export const CAN_CONVERT: InquiryStatus[] = ['new', 'contacted', 'quoted'];
export const SORT_KEYS: { key: InquirySortKey; labelKey: string }[] = [
  { key: 'createdAt', labelKey: 'inquiries.console.created' },
  { key: 'clientName', labelKey: 'inquiries.fields.client' },
  { key: 'desiredCheckIn', labelKey: 'inquiries.fields.desiredCheckIn' },
  { key: 'status', labelKey: 'inquiries.fields.status' },
];

export interface ConvertTarget {
  inquiry: Inquiry;
  kind: InquiryConvertKind;
}

export interface ConvertPrefill {
  booking: BookingFormPrefill;
  transfer: TransferFormPrefill;
  excursion: ExcursionFormPrefill;
  flight: FlightFormPrefill;
}

export function buildConvertPrefill(q: Inquiry): ConvertPrefill {
  const client = {
    clientId: q.clientId,
    clientName: q.clientName,
    clientNationality: q.clientNationality,
    clientPhone: q.clientPhone,
    clientDefaultCountryCode: q.clientDefaultCountryCode,
    notes: q.notes,
  };
  return {
    booking: {
      ...client,
      hotelId: q.hotelId,
      hotelName: q.hotelName,
      roomTypeId: q.roomTypeId,
      roomType: q.roomTypeId === 'custom' ? q.roomType : undefined,
      checkIn: q.desiredCheckIn,
      checkOut: q.desiredCheckOut,
      guests: q.numberOfGuests != null ? String(q.numberOfGuests) : undefined,
      rooms: q.numberOfRooms != null ? String(q.numberOfRooms) : undefined,
      amountPaid: q.amountPaid != null ? String(q.amountPaid) : undefined,
      hotelPaymentDate: q.hotelPaymentDate,
    },
    transfer: {
      ...client,
      date: q.desiredCheckIn,
    },
    excursion: {
      ...client,
      trips: [{ tripType: '', tripDate: q.desiredCheckIn ?? '', tripTime: '' }],
      guests: q.numberOfGuests != null ? String(q.numberOfGuests) : undefined,
    },
    flight: {
      ...client,
      departureDate: q.desiredCheckIn,
      passengers: q.numberOfGuests != null ? String(q.numberOfGuests) : undefined,
    },
  };
}

export function flagFromCode(code: string): string {
  const cp = (code ?? '').toUpperCase().trim();
  if (!/^[A-Z]{2}$/.test(cp)) return '';
  return String.fromCodePoint(...[...cp].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

export function convertedLink(kind: InquiryConvertKind, id: string): string {
  switch (kind) {
    case 'booking':
      return `/bookings?booking=${encodeURIComponent(id)}`;
    case 'transfer':
      return `/transfers?transfer=${encodeURIComponent(id)}`;
    case 'excursion':
      return `/excursions?excursion=${encodeURIComponent(id)}`;
    case 'flight':
      return `/flights?flight=${encodeURIComponent(id)}`;
  }
}

export function statusClass(status: InquiryStatus): string {
  switch (status) {
    case 'new':
      return 'iq-pill--status-new';
    case 'contacted':
      return 'iq-pill--status-contacted';
    case 'quoted':
      return 'iq-pill--status-quoted';
    case 'won':
      return 'iq-pill--status-won';
    case 'lost':
      return 'iq-pill--status-lost';
  }
}

export function profileChipClass(status: InquiryStatus): string {
  switch (status) {
    case 'won':
      return ' iq-profile__chip--s';
    case 'lost':
      return ' iq-profile__chip--e';
    case 'quoted':
      return ' iq-profile__chip--w';
    case 'contacted':
      return ' iq-profile__chip--s';
    default:
      return '';
  }
}

export function typeChipClass(type: InquiryType): string {
  switch (type) {
    case 'transfer':
      return ' iq-profile__chip--s';
    case 'excursion':
      return ' iq-profile__chip--t';
    case 'flight':
      return ' iq-profile__chip--w';
    default:
      return '';
  }
}

export function kindIcon(kind: InquiryConvertKind): string {
  switch (kind) {
    case 'booking':
      return 'calendar_month';
    case 'transfer':
      return 'directions_car';
    case 'excursion':
      return 'explore';
    case 'flight':
      return 'flight';
  }
}

export function kindLabelKey(kind: InquiryConvertKind): string {
  switch (kind) {
    case 'booking':
      return 'inquiries.convert.booking';
    case 'transfer':
      return 'inquiries.convert.transfer';
    case 'excursion':
      return 'inquiries.convert.excursion';
    case 'flight':
      return 'inquiries.convert.flight';
  }
}

export function monthKey(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 7) : '';
}

export function pagerPages(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const pages: (number | 'gap')[] = [0];
  if (current > 2) pages.push('gap');
  for (let p = Math.max(1, current - 1); p <= Math.min(total - 2, current + 1); p++) pages.push(p);
  if (current < total - 3) pages.push('gap');
  pages.push(total - 1);
  return pages;
}

export function buildAssignedOptions(inquiries: Inquiry[]): string[] {
  return [...new Set(inquiries.map((q) => q.assignedTo).filter((n): n is string => !!n))].sort();
}

export function buildFilteredInquiries(
  inquiries: Inquiry[],
  filters: InquiryFilters,
  showArchived: boolean,
): Inquiry[] {
  let list = inquiries;
  if (!showArchived) list = list.filter((q) => !q.archived);
  const qs = filters.search.trim().toLowerCase();
  if (qs) {
    list = list.filter(
      (q) =>
        q.clientName.toLowerCase().includes(qs) ||
        (q.clientPhone ?? '').toLowerCase().includes(qs) ||
        (q.notes ?? '').toLowerCase().includes(qs) ||
        (q.assignedTo ?? '').toLowerCase().includes(qs),
    );
  }
  if (filters.status) list = list.filter((q) => q.status === filters.status);
  if (filters.inquiryType) list = list.filter((q) => q.inquiryType === filters.inquiryType);
  if (filters.assignedTo) list = list.filter((q) => q.assignedTo === filters.assignedTo);
  if (filters.dateFrom) list = list.filter((q) => (q.desiredCheckIn ?? '') >= (filters.dateFrom ?? ''));
  if (filters.dateTo) list = list.filter((q) => (q.desiredCheckIn ?? '') <= (filters.dateTo ?? ''));
  return list;
}

export function buildSortedInquiries(
  filtered: Inquiry[],
  sortKey: InquirySortKey,
  sortDir: SortDirection,
): Inquiry[] {
  const multiplier = sortDir === 'asc' ? 1 : -1;
  const list = [...filtered];
  list.sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case 'clientName':
        cmp = a.clientName.localeCompare(b.clientName);
        break;
      case 'desiredCheckIn':
        cmp = (a.desiredCheckIn ?? '').localeCompare(b.desiredCheckIn ?? '');
        break;
      case 'status':
        cmp = a.status.localeCompare(b.status);
        break;
      default:
        cmp = a.createdAt.localeCompare(b.createdAt);
    }
    return cmp * multiplier;
  });
  return list;
}

export interface InquiryStats {
  statusCounts: Record<InquiryStatus, number>;
  activeCount: number;
  pipelineBase: number;
  convertedCount: number;
  closed: number;
  wonThisMonth: number;
  newThisMonth: number;
  newLastMonth: number;
  conversion: number;
  mtdDelta: number | null;
}

export function buildInquiryStats(activeList: Inquiry[]): InquiryStats {
  const nowKey = monthKey(new Date().toISOString());
  const last = new Date();
  last.setMonth(last.getMonth() - 1);
  const lastKey = monthKey(last.toISOString());

  const statusCounts = {
    new: 0,
    contacted: 0,
    quoted: 0,
    won: 0,
    lost: 0,
  } as Record<InquiryStatus, number>;
  let pipelineBase = 0;
  let convertedCount = 0;
  let wonThisMonth = 0;
  let newThisMonth = 0;
  let newLastMonth = 0;

  for (const q of activeList) {
    statusCounts[q.status]++;
    const mk = monthKey(q.createdAt);
    if (mk === nowKey) {
      newThisMonth++;
      if (q.status === 'won') wonThisMonth++;
    } else if (mk === lastKey) {
      newLastMonth++;
    }
    if (q.converted) convertedCount++;
    if (CAN_CONVERT.includes(q.status) && q.amountPaid != null && isFinite(q.amountPaid)) {
      pipelineBase += q.amountPaid;
    }
  }

  const closed = statusCounts.won + statusCounts.lost;
  const conversion = closed > 0 ? (statusCounts.won / closed) * 100 : 0;
  const mtdDelta = newLastMonth > 0 ? ((newThisMonth - newLastMonth) / newLastMonth) * 100 : null;

  return {
    statusCounts,
    activeCount: activeList.length,
    pipelineBase,
    convertedCount,
    closed,
    wonThisMonth,
    newThisMonth,
    newLastMonth,
    conversion,
    mtdDelta,
  };
}

export interface InquiryDossier {
  clientQs: Inquiry[];
  trend: number[];
  inPlay: number;
  converted: number;
  total: number;
  aging: number | null;
  resolved: boolean;
  position: number;
}

export function buildInquiryDossier(
  selected: Inquiry | null,
  inquiries: Inquiry[],
): InquiryDossier | null {
  if (!selected) return null;
  const key = selected.clientName.trim().toLowerCase();
  const clientQs = key ? inquiries.filter((q) => q.clientName.trim().toLowerCase() === key) : [selected];

  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(monthKey(d.toISOString()));
  }
  const trend = months.map((mk) => clientQs.filter((q) => monthKey(q.createdAt) === mk).length);

  const inPlay = clientQs.filter((q) => !q.archived && CAN_CONVERT.includes(q.status)).length;
  const converted = clientQs.filter((q) => !!q.converted).length;

  const createdMs = Date.parse(selected.createdAt);
  const aging = isFinite(createdMs) ? Math.max(0, Math.floor((Date.now() - createdMs) / 86400000)) : null;
  const resolved = selected.status === 'won' || selected.status === 'lost';

  let position = 0;
  if (selected.status === 'won' || selected.status === 'lost') position = 100;
  else if (selected.status === 'quoted') position = 75;
  else if (selected.status === 'contacted') position = 45;
  else position = 20;

  return {
    clientQs,
    trend,
    inPlay,
    converted,
    total: clientQs.length,
    aging,
    resolved,
    position,
  };
}
