import { lineProfit } from '../../finance/services/profit.js';
import { moneyBase, pickupCostForBooking, toBase } from '../../../utils/money.js';
import { fetchBookings, fetchExcursions, fetchFlights, fetchTransfers, transferCostMap } from './reportStreams.js';
import { buildGroup, GROUP_ORDER } from './reportGroups.js';

export async function fetchDailyOrMonthly(dateFrom, dateTo, lang, periodLabel, streams, extraMatch = {}, ccx = { base: 'USD', rates: {} }) {
  const allStreams = streams || ['bookings', 'transfers', 'excursions', 'flights'];
  const groups = [];
  let totalRevenue = 0;
  let totalCost = 0;
  let totalPaid = 0;
  let totalPickupCost = 0;

  for (const key of GROUP_ORDER) {
    if (!allStreams.includes(key)) continue;

    const rawRows = [];
    const base = ccx.base;

    if (key === 'bookings') {
      const docs = await fetchBookings(dateFrom, dateTo, extraMatch);
      for (const b of docs) {
        const revB = toBase(b.totalAmount, b.totalCurrency, base, ccx.rates);
        const costB = toBase(b.hotelCost, b.hotelCostCurrency, base, ccx.rates);
        const paidB = toBase(b.amountPaid, b.totalCurrency, base, ccx.rates);
        const pickupCostB = pickupCostForBooking(b, base, ccx.rates);
        const remB = revB - paidB;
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
      const docs = await fetchTransfers(dateFrom, dateTo, extraMatch);
      const costMap = await transferCostMap(docs, dateFrom, dateTo, ccx);
      for (const t of docs) {
        const revB = toBase(t.price, t.currency, base, ccx.rates);
        const paidB = toBase(t.paidAmount, t.currency, base, ccx.rates);
        const remB = revB - paidB;
        const share = t.carId ? costMap.get(String(t.carId)) : undefined;
        const costB = share ? share.perTransfer : 0;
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
      const docs = await fetchExcursions(dateFrom, dateTo, extraMatch);
      for (const e of docs) {
        const revB = toBase(e.clientPrice, e.clientCurrency, base, ccx.rates);
        const costB = toBase(e.providerCost, e.providerCostCurrency, base, ccx.rates);
        const paidB = toBase(e.amountPaid, e.clientCurrency, base, ccx.rates);
        const remB = revB - paidB;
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
      const docs = await fetchFlights(dateFrom, dateTo, extraMatch);
      for (const f of docs) {
        const revB = toBase(f.clientPrice, f.clientCurrency, base, ccx.rates);
        const costB = toBase(f.ticketCost, f.ticketCostCurrency, base, ccx.rates);
        const paidB = toBase(f.amountPaid, f.clientCurrency, base, ccx.rates);
        const remB = revB - paidB;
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

  const remaining = totalRevenue - totalPaid;
  const profit = lineProfit({ revenueBase: totalRevenue, costBase: totalCost, pickupCostBase: totalPickupCost });
  const L = lang === 'ar'
    ? { subtotal: 'المجموع الفرعي', cost: 'التكلفة', profit: 'الربح', paid: 'المدفوع', grandTotal: 'المجموع الكلي' }
    : { subtotal: 'Subtotal', cost: 'Cost', profit: 'Profit', paid: 'Paid', grandTotal: 'Grand Total' };

  const totalRows = groups.reduce((n, g) => n + g.rows.length, 0);

  return {
    groups,
    totals: [
      { label: L.subtotal, value: moneyBase(totalRevenue, ccx.base), tone: 'base' },
      { label: L.cost, value: moneyBase(totalCost, ccx.base), tone: 'base' },
      { label: L.profit, value: moneyBase(profit, ccx.base), tone: profit >= 0 ? 'paid' : 'unpaid' },
      { label: L.paid, value: moneyBase(totalPaid, ccx.base), tone: 'paid' },
      { label: L.grandTotal, value: moneyBase(remaining, ccx.base), tone: 'grand' },
    ],
    periodLabel,
    periodDetails: `${totalRows} ${lang === 'ar' ? 'سجل' : 'records'}`,
    notesTitle: lang === 'ar' ? 'ملخص التقرير' : 'Report Summary',
    notes: lang === 'ar'
      ? `يحتوي هذا التقرير على ${totalRows} سجل من ${periodLabel}.`
      : `This report contains ${totalRows} records from ${periodLabel}.`,
  };
}
