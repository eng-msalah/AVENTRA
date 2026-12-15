import type {
  AgencyInfo,
  Booking,
  Currency,
  CurrencyCode,
  Excursion,
  Flight,
  Transfer,
} from '@/shared/types';
import type { Language } from '@/shared/i18n';
import { translate } from '@/shared/i18n';
import type { RateMap } from '@/shared/utils/finance/currency';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatMoney, formatDate, formatNumber, formatDateTime } from '@/shared/utils/format';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { transferTotals } from '@/shared/utils/finance/transferTotals';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { isMealPlanOption, mealPlanKey } from '@/shared/utils/mealPlan';
import type { InvoiceDocumentProps } from '@/features/invoices/components/InvoiceDocument';
import type { BookingVoucherProps } from '@/features/invoices/components/BookingVoucherDocument';
import type { InvoiceContact } from '@/features/invoices/components/InvoiceShell';

export interface InvoiceDeps {
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  agency: AgencyInfo;
  lang: Language;
  /** Editable Terms & Conditions shown at the bottom of the booking invoice. */
  termsAndConditions: { ar: string; en: string };
}

export interface ClientStatementInput {
  clientName: string;
  clientPhone?: string;
  clientDefaultCountryCode?: string;
  bookings: Booking[];
  transfers: Transfer[];
  excursions: Excursion[];
  flights: Flight[];
}

/** Combine country code and phone for display (e.g. "+20" + "1234567890" → "+20 1234567890"). */
function displayPhone(phone?: string, countryCode?: string): string | undefined {
  if (!phone) return undefined;
  const code = countryCode?.trim();
  if (code && !phone.startsWith(code)) return `${code} ${phone}`;
  return phone;
}

function longDate(iso: string | undefined, lang: Language): string {
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function paymentTone(
  remaining: number,
  paid: number,
): { tone: 'paid' | 'partial' | 'unpaid'; key: string } {
  if (remaining <= 0.001) return { tone: 'paid', key: 'table.paidFull' };
  if (paid <= 0.001) return { tone: 'unpaid', key: 'table.unpaid' };
  return { tone: 'partial', key: 'table.paidPartial' };
}

/**
 * Contacts shown in the top company strip of the document. All contact info
 * (phone, whatsapp, email, website, address) lives ONLY in the footer contact
 * row, so no contacts are surfaced in the top strip.
 */
function buildContacts(_agency: AgencyInfo): InvoiceContact[] {
  return [];
}

/** Standard resort check-in / check-out windows shown on the booking voucher. */
const CHECK_IN_TIME_AR = '2:00 – 3:00 مساءً';
const CHECK_OUT_TIME_AR = '12:00 مساءً';
const CHECK_IN_TIME_EN = '2:00 – 3:00 PM';
const CHECK_OUT_TIME_EN = '12:00 PM';

function nightsBetween(checkIn: string, checkOut: string): number | null {
  const a = new Date(`${checkIn}T00:00:00`).getTime();
  const b = new Date(`${checkOut}T00:00:00`).getTime();
  const d = Math.round((b - a) / 86400000);
  return Number.isFinite(d) && d >= 0 ? d : null;
}

export function buildBookingInvoice(
  b: Booking,
  deps: InvoiceDeps,
): BookingVoucherProps {
  const { currencies, agency, lang } = deps;
  const t = (key: string) => translate(lang, key);

  const remaining = b.totalAmount - b.amountPaid;
  const status = paymentTone(remaining, b.amountPaid);
  const nights = nightsBetween(b.checkIn, b.checkOut);

  return {
    lang,
    agency,
    clientName: b.clientName,
    documentTitle: t('invoice.bookingVoucherTitle'),
    referenceNumber: b.bookingNumber ?? '—',
    referenceLabel: t('invoice.reference'),
    tagline: t('invoice.tagline'),
    highlight: [
      { label: t('table.hotel'), value: b.hotelName },
      {
        label: t('invoice.dates'),
        value: `${formatDate(b.checkIn)} → ${formatDate(b.checkOut)}`,
      },
      { label: t('table.bookingNumber'), value: b.bookingNumber ?? '—' },
    ],
    status: { label: t('invoice.paymentStatus'), text: t(status.key), tone: status.tone },
    statusLabel: t('invoice.paymentStatus'),
    hotelName: b.hotelName,
    hotelBookingNo: b.hotelBookingNo || undefined,
    arrivalLabel: t('invoice.arrival'),
    departureLabel: t('invoice.departure'),
    checkInDate: formatDate(b.checkIn),
    checkInTime: lang === 'ar' ? CHECK_IN_TIME_AR : CHECK_IN_TIME_EN,
    checkOutDate: formatDate(b.checkOut),
    checkOutTime: lang === 'ar' ? CHECK_OUT_TIME_AR : CHECK_OUT_TIME_EN,
    nights: nights !== null ? formatNumber(nights, 0) : '—',
    nightsLabel: t('table.nights'),
    guests: formatNumber(b.guests, 0),
    guestsLabel: t('table.guests'),
    rooms: formatNumber(b.rooms, 0),
    roomsLabel: t('table.rooms'),
    guestTitle: t('invoice.guestInfo'),
    guestRows: [
      { label: t('invoice.billedTo'), value: b.clientName },
      { label: t('table.clientPhone'), value: displayPhone(b.clientPhone, b.clientDefaultCountryCode) || '—' },
      { label: t('table.clientNationality'), value: b.clientNationality || '—' },
      ...(b.companionName
        ? [
            {
              label: t('table.companion'),
              value: b.companionNationality
                ? `${b.companionName} (${b.companionNationality})`
                : b.companionName,
            },
          ]
        : []),
      ...((b.numberOfChildren ?? 0) > 0
        ? [
            {
              label: t('table.children'),
              value:
                b.childrenAges && b.childrenAges.length > 0
                  ? `${b.numberOfChildren} · ${b.childrenAges.join(', ')}y`
                  : String(b.numberOfChildren),
            },
          ]
        : []),
    ],
    bookingRows: [
      { label: t('table.hotel'), value: b.hotelName },
      { label: t('table.roomType'), value: b.roomType || '—' },
      ...(b.mealPlan
        ? [
            {
              label: t('table.mealPlan'),
              value: isMealPlanOption(b.mealPlan)
                ? translate(lang, mealPlanKey(b.mealPlan))
                : b.mealPlan,
            },
          ]
        : []),
      { label: t('table.rooms'), value: formatNumber(b.rooms, 0) },
      { label: t('table.hotelBookingNo'), value: b.hotelBookingNo || '—' },
      {
        label: t('table.hotelPaymentDate'),
        value: b.hotelPaymentDate ? formatDate(b.hotelPaymentDate) : '—',
      },
      { label: t('table.bookedBy'), value: b.bookedBy },
    ],
    notes: b.notes || undefined,
    notesTitle: t('table.notes'),
    pickupBadge: b.complimentaryPickup ? t('bookings.pickupBadge') : undefined,
    confirmedLabel: t('invoice.bookingConfirmed'),
    services: {
      title: t('invoice.servicesTitle'),
      headers: [t('invoice.service'), t('invoice.details'), t('invoice.amount')],
      rows: [
        [
          `${b.hotelName}${b.hotelBookingNo ? ` — ${b.hotelBookingNo}` : ''}`,
          `${nights !== null ? formatNumber(nights, 0) : '—'} ${t('table.nights')} · ${formatNumber(b.guests, 0)} ${t('table.guests')} · ${formatNumber(b.rooms, 0)} ${t('table.rooms')}`,
          formatMoney(b.totalAmount, b.totalCurrency, currencies),
        ],
      ],
      alignEndColumns: [2],
    },
    totals: [
      { label: t('table.totalAmount'), value: formatMoney(b.totalAmount, b.totalCurrency, currencies), tone: 'grand' },
      { label: t('table.amountPaid'), value: formatMoney(b.amountPaid, b.totalCurrency, currencies) },
      {
        label: t('table.remaining'),
        value: formatMoney(remaining, b.totalCurrency, currencies),
        tone: status.tone === 'paid' ? 'paid' : 'unpaid',
      },
    ],
    totalDueTitle: t('invoice.totalAmountDue'),
    termsTitle: t('invoice.termsTitle'),
    terms: deps.termsAndConditions,
    thankYou: t('invoice.thanksBooking'),
    thankYouSub: t('invoice.thanksSub'),
    contacts: buildContacts(agency),
    footnote: `${t('invoice.generatedOn')} ${formatDateTime(new Date().toISOString())} · ${t('invoice.computerGenerated')}`,
  };
}

export function buildTransferInvoice(
  tr: Transfer,
  deps: InvoiceDeps,
): InvoiceDocumentProps {
  const { base, rates, currencies, agency, lang } = deps;
  const t = (key: string) => translate(lang, key);

  const totals = transferTotals(tr, base, rates);
  const paid = tr.paidAmount ?? 0;
  const remaining = tr.price - paid;
  const status = paymentTone(remaining, paid);

  return {
    lang,
    agency,
    clientName: tr.clientName,
    documentTitle: t('invoice.transferTitle'),
    metaRows: [
      { label: t('invoice.billedTo'), value: tr.clientName },
      ...(tr.clientPhone ? [{ label: t('table.clientPhone'), value: displayPhone(tr.clientPhone, tr.clientDefaultCountryCode) ?? tr.clientPhone }] : []),
      { label: t('invoice.reference'), value: tr.transferNumber ?? '—' },
      { label: t('invoice.date'), value: longDate(tr.createdAt, lang) },
    ],
    tagline: t('invoice.tagline'),
    highlight: [
      { label: t('transfer.route'), value: `${tr.from} → ${tr.to}` },
      { label: t('transfer.date'), value: formatDate(tr.date) },
      { label: t('table.transferNumber'), value: tr.transferNumber ?? '—' },
    ],
    status: { label: t('invoice.paymentStatus'), text: t(status.key), tone: status.tone },
    detailsTitle: t('invoice.transferDetails'),
    detailRows: [
      { label: t('transfer.serviceDescription'), value: tr.serviceDescription || '—' },
      { label: t('transfer.route'), value: `${tr.from} → ${tr.to}` },
      { label: t('transfer.carType'), value: tr.carType },
      { label: t('transfer.driverName'), value: tr.driverName || '—' },
      {
        label: t('transfer.serviceType'),
        value: t(
          tr.serviceType === 'VIP' ? 'transfer.serviceTypeVip' : 'transfer.serviceTypeRegular',
        ),
      },
      { label: t('transfer.date'), value: formatDate(tr.date) },
      { label: t('transfer.time'), value: tr.timeTo ? `${tr.timeFrom} – ${tr.timeTo}` : tr.timeFrom },
      { label: t('transfer.waitingDuration'), value: tr.waitingDuration || '—' },
    ],
    services: {
      title: t('invoice.servicesTitle'),
      headers: [t('invoice.service'), t('invoice.details'), t('invoice.amount')],
      rows: [
        [
          tr.serviceDescription || `${tr.from} → ${tr.to}`,
          `${tr.carType} · ${formatDate(tr.date)}${tr.timeTo ? ` · ${tr.timeFrom} – ${tr.timeTo}` : tr.timeFrom ? ` · ${tr.timeFrom}` : ''}`,
          formatMoney(tr.price, tr.currency, currencies),
        ],
      ],
      alignEndColumns: [2],
    },
    totals: [
      { label: t('transfer.price'), value: formatMoney(tr.price, tr.currency, currencies), tone: 'grand' },
      { label: `${t('transfer.price')} (${base})`, value: formatMoney(totals.priceBase, base, currencies), tone: 'base' },
      { label: t('table.amountPaid'), value: formatMoney(paid, tr.currency, currencies) },
      {
        label: t('table.remaining'),
        value: formatMoney(remaining, tr.currency, currencies),
        tone: status.tone === 'paid' ? 'paid' : 'unpaid',
      },
    ],
    totalDueTitle: t('invoice.totalAmountDue'),
    notes: tr.notes || undefined,
    notesTitle: t('table.notes'),
    thankYou: t('invoice.thanks'),
    thankYouSub: t('invoice.thanksSub'),
    contacts: buildContacts(agency),
    footnote: `${t('invoice.generatedOn')} ${formatDateTime(new Date().toISOString())} · ${t('invoice.computerGenerated')}`,
  };
}

export function buildExcursionInvoice(
  e: Excursion,
  deps: InvoiceDeps,
  providerName?: string,
): InvoiceDocumentProps {
  const { currencies, agency, lang } = deps;
  const t = (key: string) => translate(lang, key);

  const paid = e.amountPaid ?? 0;
  const remaining = e.clientPrice - paid;
  const status = paymentTone(remaining, paid);
  const trips = getExcursionTrips(e);
  const tripsLabel = trips
    .map(
      (tr) =>
        [tr.tripType, formatDate(tr.tripDate), tr.tripTime || '']
          .filter(Boolean)
          .join(' · '),
    )
    .join('  ⏺  ');

  return {
    lang,
    agency,
    clientName: e.clientName,
    documentTitle: t('invoice.excursionTitle'),
    metaRows: [
      { label: t('invoice.billedTo'), value: e.clientName },
      ...(e.clientPhone ? [{ label: t('table.clientPhone'), value: displayPhone(e.clientPhone, e.clientDefaultCountryCode) ?? e.clientPhone }] : []),
      { label: t('invoice.reference'), value: e.excursionNumber ?? '—' },
      { label: t('invoice.date'), value: longDate(e.createdAt, lang) },
    ],
    tagline: t('invoice.tagline'),
    highlight: [
      { label: t('table.tripType'), value: trips[0]?.tripType ?? '—' },
      { label: t('excursion.tripDate'), value: trips[0]?.tripDate ? formatDate(trips[0].tripDate) : '—' },
      { label: t('table.transferNumber'), value: e.excursionNumber ?? '—' },
    ],
    status: { label: t('invoice.paymentStatus'), text: t(status.key), tone: status.tone },
    detailsTitle: t('invoice.excursionDetails'),
    detailRows: [
      {
        label: t('excursion.section.trips'),
        value: tripsLabel || '—',
      },
      {
        label: t('table.provider'),
        value: providerName || '—',
      },
      { label: t('table.guests'), value: formatNumber(e.guests, 0) },
      { label: t('table.bookedBy'), value: e.bookedBy || '—' },
      {
        label: t('excursion.providerPaymentDate'),
        value: e.providerPaymentDate ? formatDate(e.providerPaymentDate) : '—',
      },
    ],
    services: {
      title: t('invoice.servicesTitle'),
      headers: [t('invoice.service'), t('invoice.details')],
      rows: trips.map((tr) => [
        tr.tripType,
        `${providerName || '—'} · ${formatDate(tr.tripDate)}${tr.tripTime ? ` · ${tr.tripTime}` : ''}`,
      ]),
    },
    totals: [
      { label: t('table.amountPaid'), value: formatMoney(paid, e.clientCurrency, currencies) },
      {
        label: t('table.remaining'),
        value: formatMoney(remaining, e.clientCurrency, currencies),
        tone: status.tone === 'paid' ? 'paid' : 'unpaid',
      },
    ],
    totalDueTitle: t('invoice.totalAmountDue'),
    notes: e.notes || undefined,
    notesTitle: t('table.notes'),
    thankYou: t('invoice.thanks'),
    thankYouSub: t('invoice.thanksSub'),
    contacts: buildContacts(agency),
    footnote: `${t('invoice.generatedOn')} ${formatDateTime(new Date().toISOString())} · ${t('invoice.computerGenerated')}`,
  };
}

export function buildFlightInvoice(
  f: Flight,
  deps: InvoiceDeps,
  airlineName?: string,
): InvoiceDocumentProps {
  const { currencies, agency, lang } = deps;
  const t = (key: string) => translate(lang, key);

  const paid = f.amountPaid ?? 0;
  const remaining = f.clientPrice - paid;
  const status = paymentTone(remaining, paid);

  return {
    lang,
    agency,
    clientName: f.clientName,
    documentTitle: t('invoice.flightTitle'),
    metaRows: [
      { label: t('invoice.billedTo'), value: f.clientName },
      ...(f.clientPhone ? [{ label: t('table.clientPhone'), value: displayPhone(f.clientPhone, f.clientDefaultCountryCode) ?? f.clientPhone }] : []),
      { label: t('invoice.reference'), value: f.flightNumber ?? '—' },
      { label: t('invoice.date'), value: longDate(f.createdAt, lang) },
    ],
    tagline: t('invoice.tagline'),
    highlight: [
      { label: t('flight.route'), value: `${f.from} → ${f.to}` },
      { label: t('flight.departureDate'), value: formatDate(f.departureDate) },
      { label: t('table.flightNumber'), value: f.flightNumber ?? '—' },
    ],
    status: { label: t('invoice.paymentStatus'), text: t(status.key), tone: status.tone },
    detailsTitle: t('invoice.flightDetails'),
    detailRows: [
      { label: t('table.airline'), value: airlineName || '—' },
      { label: t('flight.pnr'), value: f.pnr || '—' },
      { label: t('flight.flightCode'), value: f.flightCode || '—' },
      { label: t('flight.route'), value: `${f.from} → ${f.to}` },
      { label: t('flight.departureDate'), value: formatDate(f.departureDate) },
      { label: t('flight.departureTime'), value: f.departureTime || '—' },
      { label: t('flight.arrivalTime'), value: f.arrivalTime || '—' },
      { label: t('table.passengers'), value: formatNumber(f.passengers, 0) },
      { label: t('table.bookedBy'), value: f.bookedBy || '—' },
      {
        label: t('flight.ticketPaymentDate'),
        value: f.ticketPaymentDate ? formatDate(f.ticketPaymentDate) : '—',
      },
    ],
    services: {
      title: t('invoice.servicesTitle'),
      headers: [t('invoice.service'), t('invoice.details')],
      rows: [
        [
          `${f.flightCode ? `${f.flightCode} · ` : ''}${f.from} → ${f.to}`,
          `${airlineName || '—'} · ${formatDate(f.departureDate)}${f.departureTime ? ` · ${f.departureTime}` : ''}`,
        ],
      ],
    },
    totals: [
      { label: t('flight.clientPrice'), value: formatMoney(f.clientPrice, f.clientCurrency, currencies), tone: 'grand' },
      { label: t('table.amountPaid'), value: formatMoney(paid, f.clientCurrency, currencies) },
      {
        label: t('table.remaining'),
        value: formatMoney(remaining, f.clientCurrency, currencies),
        tone: status.tone === 'paid' ? 'paid' : 'unpaid',
      },
    ],
    totalDueTitle: t('invoice.totalAmountDue'),
    notes: f.notes || undefined,
    notesTitle: t('table.notes'),
    thankYou: t('invoice.thanks'),
    thankYouSub: t('invoice.thanksSub'),
    contacts: buildContacts(agency),
    footnote: `${t('invoice.generatedOn')} ${formatDateTime(new Date().toISOString())} · ${t('invoice.computerGenerated')}`,
  };
}

export function buildClientStatement(
  client: ClientStatementInput,
  deps: InvoiceDeps,
): InvoiceDocumentProps {
  const { base, rates, currencies, agency, lang } = deps;
  const t = (key: string) => translate(lang, key);

  const bookingRows: string[][] = client.bookings.map((b) => {
    const remaining = b.totalAmount - b.amountPaid;
    return [
      b.bookingNumber ?? '—',
      b.hotelName,
      `${formatDate(b.checkIn)} – ${formatDate(b.checkOut)}`,
      formatMoney(b.totalAmount, b.totalCurrency, currencies),
      formatMoney(b.amountPaid, b.totalCurrency, currencies),
      formatMoney(remaining, b.totalCurrency, currencies),
    ];
  });

  const transferRows: string[][] = client.transfers.map((tr) => {
    const paid = tr.paidAmount ?? 0;
    const remaining = tr.price - paid;
    return [
      tr.transferNumber ?? '—',
      `${tr.from} → ${tr.to}`,
      formatDate(tr.date),
      formatMoney(tr.price, tr.currency, currencies),
      formatMoney(paid, tr.currency, currencies),
      formatMoney(remaining, tr.currency, currencies),
    ];
  });

  const excursionRows: string[][] = client.excursions.map((e) => {
    const paid = e.amountPaid ?? 0;
    const remaining = e.clientPrice - paid;
    const trips = getExcursionTrips(e);
    return [
      e.excursionNumber ?? '—',
      trips.map((t) => t.tripType).join('\n') || '—',
      trips.map((t) => formatDate(t.tripDate)).join('\n') || '—',
      formatMoney(e.clientPrice, e.clientCurrency, currencies),
      formatMoney(paid, e.clientCurrency, currencies),
      formatMoney(remaining, e.clientCurrency, currencies),
    ];
  });

  const flightRows: string[][] = client.flights.map((f) => {
    const paid = f.amountPaid ?? 0;
    const remaining = f.clientPrice - paid;
    return [
      f.flightNumber ?? '—',
      `${f.from} → ${f.to}`,
      formatDate(f.departureDate),
      formatMoney(f.clientPrice, f.clientCurrency, currencies),
      formatMoney(paid, f.clientCurrency, currencies),
      formatMoney(remaining, f.clientCurrency, currencies),
    ];
  });

  let totalChargedBase = 0;
  let totalPaidBase = 0;
  for (const b of client.bookings) {
    const totals = bookingTotals(b, base, rates);
    totalChargedBase += totals.totalBase;
    totalPaidBase += totals.paidBase;
  }
  for (const tr of client.transfers) {
    const totals = transferTotals(tr, base, rates);
    totalChargedBase += totals.priceBase;
    totalPaidBase += totals.paidBase;
  }
  for (const e of client.excursions) {
    const totals = excursionTotals(e, base, rates);
    totalChargedBase += totals.priceBase;
    totalPaidBase += totals.paidBase;
  }
  for (const f of client.flights) {
    const totals = flightTotals(f, base, rates);
    totalChargedBase += totals.priceBase;
    totalPaidBase += totals.paidBase;
  }
  const totalRemainingBase = totalChargedBase - totalPaidBase;

  const sections: NonNullable<InvoiceDocumentProps['sections']> = [];
  if (bookingRows.length > 0) {
    sections.push({
      title: t('invoice.bookingsTable'),
      headers: [
        t('table.bookingNumber'),
        t('table.hotel'),
        t('invoice.dates'),
        t('table.totalAmount'),
        t('table.amountPaid'),
        t('table.remaining'),
      ],
      rows: bookingRows,
      alignEndColumns: [3, 4, 5],
    });
  }
  if (transferRows.length > 0) {
    sections.push({
      title: t('invoice.transfersTable'),
      headers: [
        t('table.transferNumber'),
        t('transfer.route'),
        t('transfer.date'),
        t('table.totalAmount'),
        t('table.amountPaid'),
        t('table.remaining'),
      ],
      rows: transferRows,
      alignEndColumns: [3, 4, 5],
    });
  }
  if (excursionRows.length > 0) {
    sections.push({
      title: t('invoice.excursionsTable'),
      headers: [
        t('table.transferNumber'),
        t('table.tripType'),
        t('excursion.tripDate'),
        t('table.totalAmount'),
        t('table.amountPaid'),
        t('table.remaining'),
      ],
      rows: excursionRows,
      alignEndColumns: [3, 4, 5],
    });
  }
  if (flightRows.length > 0) {
    sections.push({
      title: t('invoice.flightsTable'),
      headers: [
        t('table.flightNumber'),
        t('flight.route'),
        t('flight.departureDate'),
        t('table.totalAmount'),
        t('table.amountPaid'),
        t('table.remaining'),
      ],
      rows: flightRows,
      alignEndColumns: [3, 4, 5],
    });
  }

  return {
    lang,
    agency,
    clientName: client.clientName,
    documentTitle: t('invoice.statementTitle'),
    metaRows: [
      { label: t('invoice.billedTo'), value: client.clientName },
      ...(client.clientPhone ? [{ label: t('table.clientPhone'), value: displayPhone(client.clientPhone, client.clientDefaultCountryCode) ?? client.clientPhone }] : []),
      { label: t('invoice.date'), value: longDate(undefined, lang) },
    ],
    tagline: t('invoice.tagline'),
    highlight: [
      { label: t('invoice.billedTo'), value: client.clientName },
      { label: t('invoice.date'), value: longDate(undefined, lang) },
      {
        label: `${t('invoice.totalRemaining')} (${base})`,
        value: formatMoney(totalRemainingBase, base, currencies),
      },
    ],
    detailsTitle: t('invoice.summary'),
    detailRows: [
      {
        label: t('invoice.bookingsCount'),
        value: formatNumber(client.bookings.length, 0),
      },
      {
        label: t('invoice.transfersCount'),
        value: formatNumber(client.transfers.length, 0),
      },
      {
        label: t('invoice.excursionsCount'),
        value: formatNumber(client.excursions.length, 0),
      },
      {
        label: t('invoice.flightsCount'),
        value: formatNumber(client.flights.length, 0),
      },
    ],
    sections,
    totals: [
      { label: `${t('invoice.totalCharged')} (${base})`, value: formatMoney(totalChargedBase, base, currencies) },
      { label: `${t('invoice.totalPaid')} (${base})`, value: formatMoney(totalPaidBase, base, currencies) },
      {
        label: `${t('invoice.totalRemaining')} (${base})`,
        value: formatMoney(totalRemainingBase, base, currencies),
        tone: 'grand',
      },
    ],
    totalDueTitle: t('invoice.totalAmountDue'),
    thankYou: t('invoice.thanks'),
    thankYouSub: t('invoice.thanksSub'),
    contacts: buildContacts(agency),
    footnote: `${t('invoice.generatedOn')} ${formatDateTime(new Date().toISOString())} · ${t('invoice.computerGenerated')}`,
  };
}

export function convertToBase(
  amount: number,
  from: CurrencyCode,
  base: CurrencyCode,
  rates: RateMap,
): number {
  return convertAmount(amount, from, base, rates) ?? 0;
}
