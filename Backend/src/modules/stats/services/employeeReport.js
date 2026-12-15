import Booking from '../../bookings/models/Booking.js';
import Excursion from '../../excursions/models/Excursion.js';
import Flight from '../../flights/models/Flight.js';
import { lineProfit } from '../../finance/services/profit.js';
import { buildDateFilter } from './reportDatePeriod.js';
import { moneyBase, pickupCostForBooking, toBase } from '../../../utils/money.js';
import { buildGroup } from './reportGroups.js';

export async function fetchEmployeeReport(employeeName, dateFrom, dateTo, lang, streams, selfMatch = null, tenantMatch = { _id: { $exists: false } }, ccx = { base: 'USD', rates: {} }) {
  const allStreams = streams || ['bookings', 'excursions', 'flights'];

  // Admins match by the employee's display name (legacy free-text data
  // included). Salespersons are always scoped to their own employee id —
  // covering both primary ownership and second-employee participation — so a
  // non-admin can never produce another person's performance report.
  //
  // The name/id match is only ever an ADDITIONAL predicate: every query is
  // first intersected with the requester's tenant (`tenantMatch`, fail-closed
  // when no company scope is present) so a name collision can never surface
  // another company's rows.
  const matchBookedBy = selfMatch || {
    $or: [{ bookedBy: new RegExp(`^${employeeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }, { secondEmployee: new RegExp(`^${employeeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }],
  };

  const queries = [];
  if (allStreams.includes('bookings')) {
    queries.push(Booking.find({ ...buildDateFilter(dateFrom, dateTo, 'checkIn'), ...tenantMatch, ...matchBookedBy, archived: { $ne: true } }).lean());
  }
  if (allStreams.includes('excursions')) {
    queries.push(Excursion.find({ ...buildDateFilter(dateFrom, dateTo, 'tripDate'), ...tenantMatch, ...matchBookedBy, archived: { $ne: true } }).lean());
  }
  if (allStreams.includes('flights')) {
    queries.push(Flight.find({ ...buildDateFilter(dateFrom, dateTo, 'departureDate'), ...tenantMatch, ...matchBookedBy, archived: { $ne: true } }).lean());
  }

  const results = await Promise.all(queries);
  const bookings = allStreams.includes('bookings') ? results.shift() : [];
  const excursions = allStreams.includes('excursions') ? results.shift() : [];
  const flights = allStreams.includes('flights') ? results.shift() : [];

  const groups = [];
  const base = ccx.base;
  let totalRevenue = 0;
  let totalPaid = 0;
  let totalCost = 0;
  let totalPickupCost = 0;

  /* Bookings */
  const bookingRows = [];
  for (const b of bookings) {
    const revB = toBase(b.totalAmount, b.totalCurrency, base, ccx.rates);
    const paidB = toBase(b.amountPaid, b.totalCurrency, base, ccx.rates);
    const remB = revB - paidB;
    const costB = toBase(b.hotelCost, b.hotelCostCurrency, base, ccx.rates);
    const pickupCostB = pickupCostForBooking(b, base, ccx.rates);
    totalRevenue += revB;
    totalPaid += paidB;
    totalCost += costB;
    totalPickupCost += pickupCostB;
    bookingRows.push({
      cells: [b.bookingNumber || '—', b.hotelName || '—', b.clientName || '—', b.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB, pickupCostBase: pickupCostB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
      remainingRaw: remB,
      costRaw: costB,
    });
  }
  const bg = buildGroup('bookings', lang, bookingRows);
  if (bg) groups.push(bg);

  /* Flights */
  const flightRows = [];
  for (const f of flights) {
    const revB = toBase(f.clientPrice, f.clientCurrency, base, ccx.rates);
    const paidB = toBase(f.amountPaid, f.clientCurrency, base, ccx.rates);
    const remB = revB - paidB;
    const costB = toBase(f.ticketCost, f.ticketCostCurrency, base, ccx.rates);
    totalRevenue += revB;
    totalPaid += paidB;
    totalCost += costB;
    flightRows.push({
      cells: [f.flightNumber || '—', `${f.from || '—'} → ${f.to || '—'}`, f.clientName || '—', f.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
      remainingRaw: remB,
      costRaw: costB,
    });
  }
  const fg = buildGroup('flights', lang, flightRows);
  if (fg) groups.push(fg);

  /* Excursions */
  const excursionRows = [];
  for (const e of excursions) {
    const revB = toBase(e.clientPrice, e.clientCurrency, base, ccx.rates);
    const paidB = toBase(e.amountPaid, e.clientCurrency, base, ccx.rates);
    const remB = revB - paidB;
    const costB = toBase(e.providerCost, e.providerCostCurrency, base, ccx.rates);
    totalRevenue += revB;
    totalPaid += paidB;
    totalCost += costB;
    excursionRows.push({
      cells: [e.excursionNumber || '—', e.tripType || '—', e.clientName || '—', e.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
      remainingRaw: remB,
      costRaw: costB,
    });
  }
  const eg = buildGroup('excursions', lang, excursionRows);
  if (eg) groups.push(eg);

  const profit = lineProfit({ revenueBase: totalRevenue, costBase: totalCost, pickupCostBase: totalPickupCost });
  const remaining = totalRevenue - totalPaid;
  const L = lang === 'ar'
    ? { totalRevenue: 'إجمالي الإيرادات', totalCost: 'إجمالي التكلفة', totalPaid: 'إجمالي المدفوع',
        totalProfit: 'إجمالي الأرباح', remaining: 'المتبقي' }
    : { totalRevenue: 'Total Revenue', totalCost: 'Total Cost', totalPaid: 'Total Paid',
        totalProfit: 'Total Profit', remaining: 'Remaining' };

  const totalRows = groups.reduce((n, g) => n + g.rows.length, 0);

  return {
    groups,
    totals: [
      { label: L.totalRevenue, value: moneyBase(totalRevenue, base), tone: 'base' },
      { label: L.totalCost, value: moneyBase(totalCost, base), tone: 'base' },
      { label: L.totalProfit, value: moneyBase(profit, base), tone: profit >= 0 ? 'paid' : 'unpaid' },
      { label: L.totalPaid, value: moneyBase(totalPaid, base), tone: 'paid' },
      { label: L.remaining, value: moneyBase(remaining, base), tone: 'grand' },
    ],
    periodLabel: employeeName,
    periodDetails: `${totalRows} ${lang === 'ar' ? 'سجل' : 'records'}`,
    notesTitle: lang === 'ar' ? 'ملخص أداء الموظف' : 'Employee Performance Summary',
    notes: lang === 'ar'
      ? `تقرير أداء الموظف "${employeeName}" — ${totalRows} خدمة مسجلة.`
      : `Performance report for "${employeeName}" — ${totalRows} services handled.`,
  };
}
