import Booking from '../../bookings/models/Booking.js';
import Transfer from '../../transfers/models/Transfer.js';
import Excursion from '../../excursions/models/Excursion.js';
import Flight from '../../flights/models/Flight.js';
import { lineProfit } from '../../finance/services/profit.js';
import { buildDateFilter } from './reportDatePeriod.js';
import { moneyBase, pickupCostForBooking, toBase } from '../../../utils/money.js';
import { transferCostMap } from './reportStreams.js';
import { buildGroup, GROUP_ORDER } from './reportGroups.js';

export async function fetchClientReport(clientId, clientName, dateFrom, dateTo, lang, streams, extraMatch = {}, ccx = { base: 'USD', rates: {} }) {
  const match = { ...extraMatch };
  if (clientId) {
    match.clientId = clientId;
  } else if (clientName) {
    match.clientName = new RegExp(clientName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  const allStreams = streams || ['bookings', 'transfers', 'excursions', 'flights'];

  const queries = [];
  if (allStreams.includes('bookings')) queries.push(Booking.find({ ...buildDateFilter(dateFrom, dateTo, 'checkIn'), ...match, archived: { $ne: true } }).lean());
  if (allStreams.includes('transfers')) queries.push(Transfer.find({ ...buildDateFilter(dateFrom, dateTo, 'date'), ...match, archived: { $ne: true } }).lean());
  if (allStreams.includes('excursions')) queries.push(Excursion.find({ ...buildDateFilter(dateFrom, dateTo, 'tripDate'), ...match, archived: { $ne: true } }).lean());
  if (allStreams.includes('flights')) queries.push(Flight.find({ ...buildDateFilter(dateFrom, dateTo, 'departureDate'), ...match, archived: { $ne: true } }).lean());

  const results = await Promise.all(queries);
  const idx = { val: 0 };
  const bookings = allStreams.includes('bookings') ? results[idx.val++] : [];
  const transfers = allStreams.includes('transfers') ? results[idx.val++] : [];
  const excursions = allStreams.includes('excursions') ? results[idx.val++] : [];
  const flights = allStreams.includes('flights') ? results[idx.val++] : [];

  const groups = [];
  const base = ccx.base;
  let totalRevenue = 0;
  let totalCost = 0;
  let totalPaid = 0;
  let totalPickupCost = 0;

  const transferCost = async (tr, costMap) => {
    const share = tr.carId ? costMap.get(String(tr.carId)) : undefined;
    return share ? share.perTransfer : 0;
  };
  let transferCostMapPromise = null;
  if (allStreams.includes('transfers')) {
    transferCostMapPromise = transferCostMap(transfers, dateFrom, dateTo, ccx);
  }

  for (const key of GROUP_ORDER) {
    const rawRows = [];

    if (key === 'bookings') {
      for (const b of bookings) {
        const revB = toBase(b.totalAmount, b.totalCurrency, base, ccx.rates);
        const paidB = toBase(b.amountPaid, b.totalCurrency, base, ccx.rates);
        const remB = revB - paidB;
        const costB = toBase(b.hotelCost, b.hotelCostCurrency, base, ccx.rates);
        const pickupCostB = pickupCostForBooking(b, base, ccx.rates);
        totalRevenue += revB;
        totalCost += costB;
        totalPaid += paidB;
        totalPickupCost += pickupCostB;
        rawRows.push({
          cells: [b.bookingNumber || '—', b.hotelName || '—', b.clientName || '—', b.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB, pickupCostBase: pickupCostB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
          remainingRaw: remB,
          costRaw: costB,
        });
      }
    } else if (key === 'transfers') {
      const costMap = transferCostMapPromise ? await transferCostMapPromise : new Map();
      for (const t of transfers) {
        const revB = toBase(t.price, t.currency, base, ccx.rates);
        const paidB = toBase(t.paidAmount, t.currency, base, ccx.rates);
        const remB = revB - paidB;
        const costB = await transferCost(t, costMap);
        totalRevenue += revB;
        totalCost += costB;
        totalPaid += paidB;
        rawRows.push({
          cells: [t.transferNumber || '—', `${t.from || '—'} → ${t.to || '—'}`, t.clientName || '—', t.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
          remainingRaw: remB,
          costRaw: costB,
        });
      }
    } else if (key === 'excursions') {
      for (const e of excursions) {
        const revB = toBase(e.clientPrice, e.clientCurrency, base, ccx.rates);
        const paidB = toBase(e.amountPaid, e.clientCurrency, base, ccx.rates);
        const remB = revB - paidB;
        const costB = toBase(e.providerCost, e.providerCostCurrency, base, ccx.rates);
        totalRevenue += revB;
        totalCost += costB;
        totalPaid += paidB;
        rawRows.push({
          cells: [e.excursionNumber || '—', e.tripType || '—', e.clientName || '—', e.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
          remainingRaw: remB,
          costRaw: costB,
        });
      }
    } else if (key === 'flights') {
      for (const f of flights) {
        const revB = toBase(f.clientPrice, f.clientCurrency, base, ccx.rates);
        const paidB = toBase(f.amountPaid, f.clientCurrency, base, ccx.rates);
        const remB = revB - paidB;
        const costB = toBase(f.ticketCost, f.ticketCostCurrency, base, ccx.rates);
        totalRevenue += revB;
        totalCost += costB;
        totalPaid += paidB;
        rawRows.push({
          cells: [f.flightNumber || '—', `${f.from || '—'} → ${f.to || '—'}`, f.clientName || '—', f.bookedBy || '—', moneyBase(revB, base), moneyBase(costB, base), moneyBase(lineProfit({ revenueBase: revB, costBase: costB }), base), moneyBase(paidB, base), moneyBase(remB, base)],
          remainingRaw: remB,
          costRaw: costB,
        });
      }
    }

    const g = buildGroup(key, lang, rawRows);
    if (g) groups.push(g);
  }

  const profit = lineProfit({ revenueBase: totalRevenue, costBase: totalCost, pickupCostBase: totalPickupCost });
  const balance = totalRevenue - totalPaid;
  const L = lang === 'ar'
    ? { totalServices: 'إجمالي الخدمات', totalCost: 'إجمالي التكلفة', totalProfit: 'إجمالي الأرباح', totalPaid: 'إجمالي المدفوع',
        balanceDue: 'المبلغ المتبقي' }
    : { totalServices: 'Total Services', totalCost: 'Total Cost', totalProfit: 'Profit', totalPaid: 'Total Paid',
        balanceDue: 'Balance Due' };

  const totalRows = groups.reduce((n, g) => n + g.rows.length, 0);

  return {
    groups,
    totals: [
      { label: L.totalServices, value: moneyBase(totalRevenue, base), tone: 'base' },
      { label: L.totalCost, value: moneyBase(totalCost, base), tone: 'base' },
      { label: L.totalProfit, value: moneyBase(profit, base), tone: profit >= 0 ? 'paid' : 'unpaid' },
      { label: L.totalPaid, value: moneyBase(totalPaid, base), tone: 'paid' },
      { label: L.balanceDue, value: moneyBase(balance, base), tone: balance > 0 ? 'unpaid' : 'paid' },
    ],
    periodLabel: clientId ? `ID: ${clientId}` : (clientName || '—'),
    periodDetails: `${totalRows} ${lang === 'ar' ? 'سجل' : 'records'}`,
    notesTitle: lang === 'ar' ? 'ملخص تقرير العميل' : 'Client Report Summary',
    notes: lang === 'ar'
      ? `تقرير خدمات العميل "${clientName || clientId}" — ${totalRows} خدمة مسجلة.`
      : `Service report for "${clientName || clientId}" — ${totalRows} records.`,
  };
}
