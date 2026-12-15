import type * as XLSXNS from 'xlsx';
import type {
  Airline,
  Booking,
  Car,
  Currency,
  CurrencyCode,
  Excursion,
  ExcursionProvider,
  Flight,
  Hotel,
  Inquiry,
  OperationalCost,
  Transfer,
} from '@/shared/types';
import { lineProfit } from '@shared/finance/profit.js';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { transferTotals } from '@/shared/utils/finance/transferTotals';
import { carPeriodTotals } from '@/shared/utils/finance/carTotals';
import { bookingProfitSplit } from '@/shared/utils/finance/bookingSplit';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { lowestRoomPrice } from '@/shared/utils/finance/roomPricing';
import { formatDate, formatDateTime, round2 } from '@/shared/utils/format';

interface ExportOptions {
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  cars?: Car[];
  bookings?: Booking[];
}

export interface SheetSpec {
  name: string;
  rows: (string | number)[][];
  moneyCols: number[];
  cols: { wch: number }[];
}

/** Runtime shape of the lazily-imported xlsx module. */
type XLSXModule = typeof XLSXNS;

/**
 * Builds a single styled sheet. The xlsx module is passed in so it can be
 * loaded on demand (the ~950 KB library is only fetched when exporting).
 */
function buildSheet(
  XLSX: XLSXModule,
  { rows, moneyCols, cols }: Omit<SheetSpec, 'name'>,
): XLSXNS.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = cols;

  for (let r = 1; r < rows.length; r++) {
    for (const c of moneyCols) {
      const cell = XLSX.utils.encode_cell({ r, c });
      const ref = ws[cell];
      if (ref && typeof ref.v === 'number') ref.z = '#,##0.00';
    }
  }

  const range = ws['!ref'];
  if (range) {
    const decoded = XLSX.utils.decode_range(range);
    for (let c = 0; c <= decoded.e.c; c++) {
      const ref = XLSX.utils.encode_cell({ r: 0, c });
      if (ws[ref]) {
        ws[ref].s = {
          font:  { bold: true, color: { rgb: 'FFFFFF' } },
          fill: { fgColor: { rgb: '4F46E5' } },
          alignment: { horizontal: 'center' },
        };
      }
    }
    ws['!autofilter'] = { ref: range };
  }
  ws['!rows'] = [{ hpt: 20 }];
  return ws;
}

/** Stable download name shared by every Aviora workbook. */
export function xlsxFilename(filename: string, today = new Date()): string {
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
  return `aviora-${filename}-${stamp}.xlsx`;
}

function writeWorkbook(XLSX: XLSXModule, sheets: SheetSpec[], filename: string): void {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    XLSX.utils.book_append_sheet(wb, buildSheet(XLSX, sheet), sheet.name);
  }

  XLSX.writeFile(wb, xlsxFilename(filename), { compression: true });
}

/**
 * Writes an arbitrary set of styled sheets using the same lazy-loaded SheetJS
 * path and filename convention as the tenant exports.
 */
export async function writeXlsxWorkbook(sheets: SheetSpec[], filename: string): Promise<void> {
  const XLSX = await import('xlsx');
  writeWorkbook(XLSX, sheets, filename);
}

const COST_TYPE_LABELS: Record<OperationalCost['type'], string> = {
  fuel: 'Fuel',
  wash: 'Car Wash',
  toll: 'Toll',
  parking: 'Parking',
  maintenance: 'Maintenance',
  other: 'Other',
};

export async function exportBookingsToExcel(bookings: Booking[], opts: ExportOptions): Promise<void> {
  if (bookings.length === 0) return;

  const XLSX = await import('xlsx');
  const baseLabel = opts.base;
  const headers = [
    'Booking Number',
    'Client Name',
    'Client Phone',
    'Nationality',
    'Hotel Name',
    'Guests',
    'Rooms',
    'Children',
    'Children Ages',
    'Companion Name',
    'Companion Nationality',
    'Hotel Booking No',
    'Room Type',
    'Meal Plan',
    'Booking Source',
    'Stay Status',
    'Cancellation Reason',
    'Check-In',
    'Check-Out',
    'Total Amount',
    'Total Currency',
    `Total Amount (${baseLabel})`,
    'Hotel Cost',
    'Hotel Cost Currency',
    `Hotel Cost (${baseLabel})`,
    'Free Airport Pickup',
    'Amount Paid',
    'Remaining',
    `Profit (${baseLabel})`,
    'Profit (EGP)',
    'Profit (USD)',
    'Booked By',
    'Employee 2',
    'Employee 1 Profit (EGP)',
    'Employee 2 Profit (EGP)',
    'Employee 1 Profit (USD)',
    'Employee 2 Profit (USD)',
    'Hotel Payment Date',
    'Notes',
    'Created At',
  ];

  const rows: (string | number)[][] = [headers];

  for (const b of bookings) {
    const totalBase = convertAmount(b.totalAmount, b.totalCurrency, opts.base, opts.rates) ?? 0;
    const costBase = convertAmount(b.hotelCost, b.hotelCostCurrency, opts.base, opts.rates) ?? 0;
    const pickup = b.complimentaryPickup;
    const pickupCostBase = pickup
      ? convertAmount(pickup.internalCost, pickup.currency, opts.base, opts.rates) ?? 0
      : 0;
    const profitBase = lineProfit({ revenueBase: totalBase, costBase, pickupCostBase });
    const remaining = b.totalAmount - b.amountPaid;
    const profitEGP = convertAmount(profitBase, opts.base, 'EGP', opts.rates) ?? 0;
    const profitUSD = convertAmount(profitBase, opts.base, 'USD', opts.rates) ?? 0;
    const split = bookingProfitSplit(b, profitBase, opts.base, opts.rates);

    rows.push([
      b.bookingNumber ?? '',
      b.clientName,
      b.clientPhone ?? '',
      b.clientNationality ?? '',
      b.hotelName,
      b.guests,
      b.rooms,
      b.numberOfChildren ?? 0,
      (b.childrenAges ?? []).join(', '),
      b.companionName ?? '',
      b.companionNationality ?? '',
      b.hotelBookingNo ?? '',
      b.roomType ?? '',
      b.mealPlan ?? '',
      b.bookingSource ?? '',
      b.stayStatus || 'Scheduled',
      b.stayStatus === 'Cancelled' ? b.cancellationReason ?? '' : '',
      formatDate(b.checkIn),
      formatDate(b.checkOut),
      b.totalAmount,
      b.totalCurrency,
      round2(totalBase),
      b.hotelCost,
      b.hotelCostCurrency,
      round2(costBase),
      pickup ? 'Yes' : '',
      b.amountPaid,
      round2(remaining),
      round2(profitBase),
      round2(profitEGP),
      round2(profitUSD),
      b.bookedBy,
      b.secondEmployee ?? '',
      round2(split.amount1EGP ?? 0),
      round2(split.amount2EGP ?? 0),
      round2(split.amount1USD ?? 0),
      round2(split.amount2USD ?? 0),
      b.hotelPaymentDate ? formatDate(b.hotelPaymentDate) : '',
      b.notes ?? '',
      formatDateTime(b.createdAt),
    ]);
  }

  writeWorkbook(
    XLSX,
    [
      {
        name: 'Bookings',
        rows,
        moneyCols: [18, 20, 21, 23, 25, 26, 27, 28, 29, 32, 33, 34, 35],
        cols: [
          { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 16 },
          { wch: 24 }, { wch: 8 }, { wch: 8 }, { wch: 8 },
          { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 18 },
          { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 34 }, { wch: 16 }, { wch: 12 },
          { wch: 14 }, { wch: 15 }, { wch: 18 }, { wch: 14 },
          { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 14 },
          { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
          { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 20 },
          { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 34 },
          { wch: 16 },
        ],
      },
    ],
    'bookings',
  );
}

export async function exportTransfersToExcel(transfers: Transfer[], opts: ExportOptions): Promise<void> {
  if (transfers.length === 0) return;

  const XLSX = await import('xlsx');
  const baseLabel = opts.base;
  const headers = [
    'Transfer Number',
    'Client Name',
    'Client Phone',
    'Service Description',
    'From',
    'To',
    'Car Type',
    'Plate Number',
    'Driver Name',
    'Driver Phone',
    'Service Type',
    'Type',
    'Date',
    'Time From',
    'Time To',
    'Waiting Duration',
    'Price',
    'Currency',
    `Price (${baseLabel})`,
    'Internal Revenue',
    `Internal Revenue (${baseLabel})`,
    'Amount Paid',
    'Remaining',
    'Remaining (base)',
    'Linked Booking',
    'Booked By',
    'Notes',
    'Created At',
  ];

  const rows: (string | number)[][] = [headers];

  for (const t of transfers) {
    const totals = transferTotals(t, opts.base, opts.rates);
    const car = opts.cars?.find((c) => c._id === t.carId);
    const linkedBooking = opts.bookings?.find((b) => b._id === t.linkedBookingId);
    const linkedBookingNumber = linkedBooking?.bookingNumber ?? '';
    const isPickup = t.origin === 'complimentary_pickup';
    const internalRevenueBase = isPickup
      ? convertAmount(t.internalRevenue ?? 0, t.currency, opts.base, opts.rates) ?? 0
      : 0;

    rows.push([
      t.transferNumber ?? '',
      t.clientName,
      t.clientPhone ?? '',
      t.serviceDescription ?? '',
      t.from,
      t.to,
      car?.carType ?? t.carType,
      car?.plateNumber ?? '',
      t.driverName ?? car?.driverName ?? '',
      t.driverPhone ?? car?.driverPhone ?? '',
      t.serviceType,
      isPickup ? 'Complimentary Pickup' : 'Regular',
      formatDate(t.date),
      t.timeFrom,
      t.timeTo ?? '',
      t.waitingDuration ?? '',
      t.price,
      t.currency,
      round2(totals.priceBase),
      isPickup ? (t.internalRevenue ?? 0) : '',
      round2(internalRevenueBase),
      t.paidAmount ?? 0,
      round2(totals.remaining),
      round2(totals.remainingBase),
      linkedBookingNumber,
      t.bookedBy ?? '',
      t.notes ?? '',
      formatDateTime(t.createdAt),
    ]);
  }

  const sheets: SheetSpec[] = [
    {
      name: 'Transfers',
      rows,
      moneyCols: [16, 18, 19, 20, 21, 22, 23],
      cols: [
        { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 24 },
        { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 12 },
        { wch: 16 }, { wch: 18 }, { wch: 12 }, { wch: 12 },
        { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 14 },
        { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 16 },
        { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
        { wch: 16 }, { wch: 16 }, { wch: 34 }, { wch: 16 },
      ],
    },
  ];

  const cars = opts.cars ?? [];
  if (cars.length > 0) {
    const costHeaders = [
      'Car',
      'Car Type',
      'Plate Number',
      'Cost Type',
      'Description',
      'Amount',
      'Currency',
      `Amount (${baseLabel})`,
      'Date',
    ];
    const costRows: (string | number)[][] = [costHeaders];

    for (const car of cars) {
      for (const cost of car.operationalCosts ?? []) {
        const costBase = convertAmount(cost.amount, cost.currency, opts.base, opts.rates) ?? 0;
        costRows.push([
          car.carType,
          car.carType,
          car.plateNumber ?? '',
          COST_TYPE_LABELS[cost.type] ?? cost.type,
          cost.description ?? '',
          cost.amount,
          cost.currency,
          round2(costBase),
          formatDate(cost.date),
        ]);
      }
    }

    const summaryHeaders = [
      'Car',
      'Car Type',
      'Plate Number',
      'Default Driver',
      'Trips',
      `Revenue (${baseLabel})`,
      `Complimentary Revenue (${baseLabel})`,
      `Costs (${baseLabel})`,
      `Net Profit (${baseLabel})`,
      'Net Profit (EGP)',
      'Net Profit (USD)',
    ];
    const summaryRows: (string | number)[][] = [summaryHeaders];

    for (const car of cars) {
      const totals = carPeriodTotals(car, transfers, opts.base, opts.rates);
      const netProfitEGP = convertAmount(totals.netProfitBase, opts.base, 'EGP', opts.rates) ?? 0;
      const netProfitUSD = convertAmount(totals.netProfitBase, opts.base, 'USD', opts.rates) ?? 0;
      summaryRows.push([
        car.carType,
        car.carType,
        car.plateNumber ?? '',
        car.driverName ?? '',
        totals.trips,
        round2(totals.revenueBase),
        round2(totals.complimentaryRevenueBase),
        round2(totals.costsBase),
        round2(totals.netProfitBase),
        round2(netProfitEGP),
        round2(netProfitUSD),
      ]);
    }

    sheets.push(
      {
        name: 'Cars - Operational Costs',
        rows: costRows,
        moneyCols: [5, 7],
        cols: [
          { wch: 18 }, { wch: 14 }, { wch: 12 }, { wch: 14 },
          { wch: 28 }, { wch: 14 }, { wch: 12 }, { wch: 16 },
          { wch: 12 },
        ],
      },
      {
        name: 'Cars Summary',
        rows: summaryRows,
        moneyCols: [5, 6, 7, 8, 9, 10],
        cols: [
          { wch: 18 }, { wch: 14 }, { wch: 12 }, { wch: 18 },
          { wch: 8 }, { wch: 16 }, { wch: 20 }, { wch: 16 },
          { wch: 16 }, { wch: 16 }, { wch: 16 },
        ],
      },
    );
  }

  writeWorkbook(XLSX, sheets, 'transfers');
}

export async function exportExcursionsToExcel(
  excursions: Excursion[],
  providers: ExcursionProvider[],
  opts: ExportOptions,
): Promise<void> {
  if (excursions.length === 0) return;

  const XLSX = await import('xlsx');
  const baseLabel = opts.base;
  const providerName = (id: string) =>
    providers.find((p) => p._id === id)?.providerName ?? id;

  const headers = [
    'Excursion Number',
    'Client Name',
    'Client Phone',
    'Trips',
    'Provider',
    'Hotel at Stay',
    'Room Number',
    'Guests',
    'Client Price',
    'Currency',
    `Client Price (${baseLabel})`,
    'Provider Cost',
    'Provider Cost Currency',
    `Provider Cost (${baseLabel})`,
    `Profit (${baseLabel})`,
    'Amount Paid',
    'Remaining',
    `Remaining (${baseLabel})`,
    'Provider Payment Date',
    'Booked By',
    'Employee 2',
    'Linked Booking',
    'Notes',
    'Created At',
  ];

  const rows: (string | number)[][] = [headers];

  for (const e of excursions) {
    const totals = excursionTotals(e, opts.base, opts.rates);
    const linkedBooking = opts.bookings?.find((b) => b._id === e.linkedBookingId);
    const linkedBookingNumber = linkedBooking?.bookingNumber ?? '';
    const tripsLabel = getExcursionTrips(e)
      .map(
        (t) =>
          [t.tripType, formatDate(t.tripDate), t.tripTime || '']
            .filter(Boolean)
            .join(' · '),
      )
      .join('\n');

    rows.push([
      e.excursionNumber ?? '',
      e.clientName,
      e.clientPhone ?? '',
      tripsLabel,
      providerName(e.providerId),
      e.hotelName ?? '',
      e.roomNumber ?? '',
      e.guests,
      e.clientPrice,
      e.clientCurrency,
      round2(totals.priceBase),
      e.providerCost,
      e.providerCostCurrency,
      round2(totals.costBase),
      round2(totals.profitBase),
      e.amountPaid ?? 0,
      round2(totals.remaining),
      round2(totals.remainingBase),
      e.providerPaymentDate ? formatDate(e.providerPaymentDate) : '',
      e.bookedBy,
      e.secondEmployee ?? '',
      linkedBookingNumber,
      e.notes ?? '',
      formatDateTime(e.createdAt),
    ]);
  }

  writeWorkbook(
    XLSX,
    [
      {
        name: 'Excursions',
        rows,
        moneyCols: [8, 10, 11, 13, 14, 15, 16, 17],
        cols: [
          { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 40 },
          { wch: 22 }, { wch: 16 }, { wch: 10 }, { wch: 8 },
          { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 14 },
          { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
          { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 18 },
          { wch: 18 }, { wch: 16 }, { wch: 34 }, { wch: 16 },
        ],
      },
    ],
    'excursions',
  );
}

export async function exportFlightsToExcel(
  flights: Flight[],
  airlines: Airline[],
  opts: ExportOptions,
): Promise<void> {
  if (flights.length === 0) return;

  const XLSX = await import('xlsx');
  const baseLabel = opts.base;
  const airlineName = (id: string) =>
    airlines.find((a) => a._id === id)?.airlineName ?? id;

  const headers = [
    'Flight Number',
    'Client Name',
    'Client Phone',
    'Airline',
    'PNR',
    'Flight Code',
    'From',
    'To',
    'Departure Date',
    'Departure Time',
    'Arrival Time',
    'Flight Type',
    'Return Date',
    'Return Time',
    'Ticket Class',
    'Passengers',
    'Client Price',
    'Client Currency',
    `Client Price (${baseLabel})`,
    'Ticket Cost',
    'Ticket Cost Currency',
    `Ticket Cost (${baseLabel})`,
    `Profit (${baseLabel})`,
    'Amount Paid',
    'Remaining',
    `Remaining (${baseLabel})`,
    'Ticket Payment Date',
    'Booked By',
    'Employee 2',
    'Linked Booking',
    'Notes',
    'Created At',
  ];

  const rows: (string | number)[][] = [headers];

  for (const f of flights) {
    const totals = flightTotals(f, opts.base, opts.rates);
    const linkedBooking = opts.bookings?.find((b) => b._id === f.linkedBookingId);
    const linkedBookingNumber = linkedBooking?.bookingNumber ?? '';

    rows.push([
      f.flightNumber ?? '',
      f.clientName,
      f.clientPhone ?? '',
      airlineName(f.airlineId),
      f.pnr ?? '',
      f.flightCode ?? '',
      f.from,
      f.to,
      formatDate(f.departureDate),
      f.departureTime,
      f.arrivalTime ?? '',
      f.flightType === 'round-trip'
        ? 'Round-trip'
        : f.flightType === 'one-way'
          ? 'One-way'
          : '',
      f.returnDate ? formatDate(f.returnDate) : '',
      f.returnTime ?? '',
      f.ticketClass ?? '',
      f.passengers,
      f.clientPrice,
      f.clientCurrency,
      round2(totals.priceBase),
      f.ticketCost,
      f.ticketCostCurrency,
      round2(totals.costBase),
      round2(totals.profitBase),
      f.amountPaid ?? 0,
      round2(totals.remaining),
      round2(totals.remainingBase),
      f.ticketPaymentDate ? formatDate(f.ticketPaymentDate) : '',
      f.bookedBy,
      f.secondEmployee ?? '',
      linkedBookingNumber,
      f.notes ?? '',
      formatDateTime(f.createdAt),
    ]);
  }

  writeWorkbook(
    XLSX,
    [
      {
        name: 'Flights',
        rows,
        moneyCols: [16, 18, 19, 21, 22, 23, 24, 25],
        cols: [
          { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 22 },
          { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 16 },
          { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 12 },
          { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 10 },
          { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 14 },
          { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
          { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 18 },
          { wch: 18 }, { wch: 16 }, { wch: 34 }, { wch: 16 },
        ],
      },
    ],
    'flights',
  );
}

export async function exportHotelsToExcel(
  hotels: Hotel[],
  bookings: Booking[],
  _opts: ExportOptions,
): Promise<void> {
  if (hotels.length === 0) return;

  const XLSX = await import('xlsx');

  const headers = [
    'Hotel Name',
    'City',
    'Contact Person',
    'Phone',
    'Room Types',
    'Lowest Nightly Rate',
    'Rate Currency',
    'Photos',
    'Rate Sheets',
    'Linked Bookings',
    'Archived',
    'Contract Expires',
    'Notes',
    'Created At',
  ];

  const rows: (string | number)[][] = [headers];

  for (const h of hotels) {
    const roomTypes = h.roomTypes ?? [];
    let lowest: { cost: number; costCurrency: string } | null = null;
    for (const rt of roomTypes) {
      const p = lowestRoomPrice(rt);
      if (p && (!lowest || p.cost < lowest.cost)) lowest = p;
    }
    const linked = bookings.filter(
      (b) => b.hotelId === h._id || b.hotelName === h.hotelName,
    ).length;

    rows.push([
      h.hotelName,
      h.city ?? '',
      h.contactPerson ?? '',
      h.phone ?? '',
      roomTypes.length,
      lowest ? lowest.cost : '',
      lowest ? lowest.costCurrency : '',
      h.photos?.length ?? 0,
      h.rateSheets?.length ?? 0,
      linked,
      h.archived ? 'Yes' : '',
      h.expiresAt ? formatDate(h.expiresAt) : '',
      h.notes ?? '',
      formatDateTime(h.createdAt),
    ]);
  }

  writeWorkbook(
    XLSX,
    [
      {
        name: 'Hotels',
        rows,
        moneyCols: [5],
        cols: [
          { wch: 28 }, { wch: 18 }, { wch: 20 }, { wch: 18 },
          { wch: 10 }, { wch: 18 }, { wch: 14 }, { wch: 8 },
          { wch: 10 }, { wch: 16 }, { wch: 10 }, { wch: 16 },
          { wch: 40 }, { wch: 16 },
        ],
      },
    ],
    'hotels',
  );
}

export function bookingDisplayTotals(
  b: Booking,
  base: CurrencyCode,
  rates: RateMap,
) {
  const totalBase = convertAmount(b.totalAmount, b.totalCurrency, base, rates);
  const costBase = convertAmount(b.hotelCost, b.hotelCostCurrency, base, rates);
  const paidBase = convertAmount(b.amountPaid, b.totalCurrency, base, rates);
  const pickup = b.complimentaryPickup;
  const pickupCostBase = pickup
    ? convertAmount(pickup.internalCost, pickup.currency, base, rates) ?? 0
    : 0;
  return {
    totalBase,
    costBase,
    paidBase,
    pickupCostBase,
    profitBase:
      totalBase !== null && costBase !== null
        ? lineProfit({ revenueBase: totalBase, costBase, pickupCostBase })
        : null,
    remainingBase:
      totalBase !== null && paidBase !== null ? totalBase - paidBase : null,
  };
}

export async function exportInquiriesToExcel(
  inquiries: Inquiry[],
  hotels: Hotel[],
  opts: {
    bookings?: Booking[];
    transfers?: Transfer[];
    excursions?: Excursion[];
    flights?: Flight[];
  } = {},
): Promise<void> {
  if (inquiries.length === 0) return;

  const XLSX = await import('xlsx');
  const hotelName = (id: string) => hotels.find((h) => h._id === id)?.hotelName ?? id;
  const roomTypeName = (q: Inquiry) =>
    q.roomTypeId && q.roomTypeId !== 'custom'
      ? hotels.find((h) => h._id === q.hotelId)?.roomTypes.find((rt) => rt.id === q.roomTypeId)
          ?.name ?? ''
      : q.roomType ?? '';

  /** Resolves a converted service to its booking-style reference number. */
  const convertedRef = (q: Inquiry): string => {
    if (!q.converted || !q.converted.id) return '';
    const { kind, id } = q.converted;
    const ref =
      kind === 'booking'
        ? opts.bookings?.find((b) => b._id === id)?.bookingNumber
        : kind === 'transfer'
          ? opts.transfers?.find((t) => t._id === id)?.transferNumber
          : kind === 'excursion'
            ? opts.excursions?.find((e) => e._id === id)?.excursionNumber
            : opts.flights?.find((f) => f._id === id)?.flightNumber;
    return `${kind} · ${ref ?? id}`;
  };

  const headers = [
    'Created At',
    'Status',
    'Inquiry Type',
    'Client Name',
    'Client Phone',
    'Client Nationality',
    'Hotel',
    'Room Type',
    'Desired Check-In',
    'Desired Check-Out',
    'Guests',
    'Rooms',
    'Assigned To',
    'Converted To',
    'Lost Reason',
    'Amount Paid',
    'Hotel Payment Date',
    'Notes',
  ];

  const rows: (string | number)[][] = [headers];

  for (const q of inquiries) {
    const converted = convertedRef(q);
    rows.push([
      q.createdAt ? formatDate(q.createdAt) : '',
      q.status,
      q.inquiryType,
      q.clientName,
      q.clientPhone ?? '',
      q.clientNationality ?? '',
      q.hotelName || (q.hotelId ? hotelName(q.hotelId) : ''),
      roomTypeName(q),
      q.desiredCheckIn ? formatDate(q.desiredCheckIn) : '',
      q.desiredCheckOut ? formatDate(q.desiredCheckOut) : '',
      q.numberOfGuests ?? '',
      q.numberOfRooms ?? '',
      q.assignedTo ?? '',
      converted,
      q.lostReason ?? '',
      q.amountPaid ?? '',
      q.hotelPaymentDate ? formatDate(q.hotelPaymentDate) : '',
      q.notes ?? '',
    ]);
  }

  writeWorkbook(
    XLSX,
    [
      {
        name: 'Inquiries',
        rows,
        moneyCols: [15],
        cols: [
          { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 22 },
          { wch: 18 }, { wch: 16 }, { wch: 22 }, { wch: 14 },
          { wch: 14 }, { wch: 8 }, { wch: 8 }, { wch: 8 },
          { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 12 },
          { wch: 16 }, { wch: 40 },
        ],
      },
    ],
    'inquiries',
  );
}
