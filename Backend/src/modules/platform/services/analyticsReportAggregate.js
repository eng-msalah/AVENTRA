import { lineProfit } from '../../finance/services/profit.js';
import { toBase as convertToBase } from '../../../utils/money.js';

export function buildAgencyReport({ data, base = 'USD', rates = {} }) {
  const { bookings, transfers, excursions, flights, clients, employees, hotels, companies } = data;
  const companyNames = new Map(companies.map((c) => [String(c._id), c.name]));

  const toBase = (amount, currency) => convertToBase(amount, currency, base, rates);

  let bookingCount = bookings.length;
  let bookingRevenue = 0;
  let bookingCost = 0;
  let bookingPickupCost = 0;
  let bookingPaid = 0;
  let transferCount = transfers.length;
  let transferRevenue = 0;
  let excursionCount = excursions.length;
  let excursionRevenue = 0;
  let excursionCost = 0;
  let flightCount = flights.length;
  let flightRevenue = 0;
  let flightCost = 0;

  const empMap = new Map();
  const hotelMap = new Map();
  const clientMap = new Map();
  let fullyPaid = 0;
  let partiallyPaid = 0;
  let unpaid = 0;

  // Revenue bucketed by calendar month over the trailing 12 months.
  const monthKeys = [];
  const now = new Date();
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const monthSet = new Set(monthKeys);
  const trend = new Map(monthKeys.map((k) => [k, 0]));
  const monthKeyOf = (value) => {
    if (!value) return null;
    const iso = value instanceof Date ? value.toISOString() : String(value);
    return iso.length >= 7 ? iso.slice(0, 7) : null;
  };
  const addMonth = (rec, amount, currency) => {
    const month = monthKeyOf(rec.createdAt);
    if (month && monthSet.has(month)) {
      trend.set(month, trend.get(month) + toBase(amount, currency));
    }
  };

  // Per-agency revenue/cost rows so the platform view can rank agencies.
  const agencyMap = new Map();
  const agencyRow = (companyId) => {
    const key = String(companyId || '') || 'â€”';
    if (!agencyMap.has(key)) {
      agencyMap.set(key, {
        companyId: companyId ? String(companyId) : undefined,
        name: companyNames.get(key) || 'â€”',
        bookingCount: 0,
        transferCount: 0,
        excursionCount: 0,
        flightCount: 0,
        clientSet: new Set(),
        totalRevenue: 0,
        totalCost: 0,
        pickupCost: 0,
        paid: 0,
      });
    }
    return agencyMap.get(key);
  };

  // Legacy bookings only carry the `bookedBy` name snapshot (no
  // `bookedById`); resolving those names against the scoped employees so
  // they group under the same row as the id-keyed entries â€” otherwise one
  // person appears twice in the top "booked by" employees list.
  const employeesByUniqueName = new Map();
  for (const emp of employees) {
    if (!emp.fullName) continue;
    const name = String(emp.fullName).trim().toLowerCase();
    if (!name) continue;
    if (employeesByUniqueName.has(name)) {
      employeesByUniqueName.set(name, null);
    } else {
      employeesByUniqueName.set(name, emp);
    }
  }
  const resolveBookedBy = (rec) => {
    if (rec.bookedById) return { id: String(rec.bookedById), name: rec.bookedBy || 'â€”' };
    const matched = employeesByUniqueName.get(
      String(rec.bookedBy || '').trim().toLowerCase(),
    );
    if (matched) return { id: String(matched._id), name: matched.fullName };
    return { id: null, name: rec.bookedBy || 'â€”' };
  };

  for (const b of bookings) {
    const rev = toBase(b.totalAmount, b.totalCurrency);
    const cost = toBase(b.hotelCost, b.hotelCostCurrency);
    const pickupCost = b.complimentaryPickup
      ? toBase(b.complimentaryPickup.internalCost, b.complimentaryPickup.currency)
      : 0;
    const paid = toBase(b.amountPaid, b.totalCurrency);
    bookingRevenue += rev;
    bookingCost += cost;
    bookingPickupCost += pickupCost;
    bookingPaid += paid;
    addMonth(b, b.totalAmount, b.totalCurrency);
    const ag = agencyRow(b.companyId);
    ag.bookingCount += 1;
    ag.totalRevenue += rev;
    ag.totalCost += cost;
    ag.pickupCost += pickupCost;
    ag.paid += paid;
    if (b.clientId || b.clientName) {
      ag.clientSet.add(String(b.clientId || b.clientName));
    }

    const owner = resolveBookedBy(b);
    const empKey = owner.id || owner.name;
    const emp = empMap.get(String(empKey)) || {
      name: owner.name,
      count: 0,
      revenue: 0,
      id: owner.id || undefined,
    };
    emp.count += 1;
    emp.revenue += rev;
    empMap.set(String(empKey), emp);

    const hotelKey = b.hotelId || b.hotelName || 'â€”';
    const hotel = hotelMap.get(String(hotelKey)) || {
      name: b.hotelName || 'â€”',
      count: 0,
      revenue: 0,
      id: b.hotelId ? String(b.hotelId) : undefined,
    };
    hotel.count += 1;
    hotel.revenue += rev;
    hotelMap.set(String(hotelKey), hotel);

    const clientKey = b.clientId || b.clientName || 'â€”';
    const client = clientMap.get(String(clientKey)) || {
      name: b.clientName || 'â€”',
      clientId: b.clientId ? String(b.clientId) : undefined,
      bookings: 0,
    };
    client.bookings += 1;
    clientMap.set(String(clientKey), client);

    const remaining = rev - paid;
    if (remaining <= 0.01) fullyPaid += 1;
    else if (paid > 0) partiallyPaid += 1;
    else unpaid += 1;
  }

  for (const t of transfers) {
    const rev = toBase(t.price, t.currency);
    transferRevenue += rev;
    addMonth(t, t.price, t.currency);
    const ag = agencyRow(t.companyId);
    ag.transferCount += 1;
    ag.totalRevenue += rev;
  }
  for (const e of excursions) {
    const rev = toBase(e.clientPrice, e.clientCurrency);
    const cost = toBase(e.providerCost, e.providerCostCurrency);
    excursionRevenue += rev;
    excursionCost += cost;
    addMonth(e, e.clientPrice, e.clientCurrency);
    const ag = agencyRow(e.companyId);
    ag.excursionCount += 1;
    ag.totalRevenue += rev;
    ag.totalCost += cost;
  }
  for (const f of flights) {
    const rev = toBase(f.clientPrice, f.clientCurrency);
    const cost = toBase(f.ticketCost, f.ticketCostCurrency);
    flightRevenue += rev;
    flightCost += cost;
    addMonth(f, f.clientPrice, f.clientCurrency);
    const ag = agencyRow(f.companyId);
    ag.flightCount += 1;
    ag.totalRevenue += rev;
    ag.totalCost += cost;
  }

  const totalRevenue =
    bookingRevenue + transferRevenue + excursionRevenue + flightRevenue;
  const totalCost = bookingCost + excursionCost + flightCost;
  const totalProfit = lineProfit({ revenueBase: totalRevenue, costBase: totalCost, pickupCostBase: bookingPickupCost });
  const totalPaid = bookingPaid;

  const empList = [...empMap.values()]
    .sort((a, b) => b.count - a.count || b.revenue - a.revenue)
    .slice(0, 8);
  const hotelList = [...hotelMap.values()]
    .sort((a, b) => b.count - a.count || b.revenue - a.revenue)
    .slice(0, 8);
  const clientList = [...clientMap.values()].sort(
    (a, b) => b.bookings - a.bookings,
  );

  const seen = new Set();
  for (const r of [...bookings, ...transfers, ...excursions, ...flights]) {
    const key = r.clientId || r.clientName || undefined;
    if (key) seen.add(String(key));
  }
  const totalClients = seen.size;
  const repeatClients = clientList.filter((c) => c.bookings > 1).length;

  const perAgency = [...agencyMap.values()]
    .map((r) => ({
      companyId: r.companyId,
      name: r.name,
      bookingCount: r.bookingCount,
      transferCount: r.transferCount,
      excursionCount: r.excursionCount,
      flightCount: r.flightCount,
      clientCount: r.clientSet.size,
      paid: r.paid,
      totalRevenue: r.totalRevenue,
      totalCost: r.totalCost,
      totalProfit: lineProfit({ revenueBase: r.totalRevenue, costBase: r.totalCost, pickupCostBase: r.pickupCost }),
      margin: r.totalRevenue > 0 ? (lineProfit({ revenueBase: r.totalRevenue, costBase: r.totalCost, pickupCostBase: r.pickupCost }) / r.totalRevenue) * 100 : 0,
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue);

  return {
    bookingCount,
    transferCount,
    excursionCount,
    flightCount,
    employeeCount: employees.length,
    hotelCount: hotels.length,
    clientCount: clients.length,
    bookingRevenue,
    bookingCost,
    transferRevenue,
    excursionRevenue,
    excursionCost,
    flightRevenue,
    flightCost,
    totalRevenue,
    totalCost,
    totalProfit,
    profitMargin: totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0,
    totalPaid,
    totalRemaining: totalRevenue - totalPaid,
    empList,
    hotelList,
    totalClients,
    repeatClients,
    newClients: totalClients - repeatClients,
    topClients: clientList.slice(0, 5),
    fullyPaid,
    partiallyPaid,
    unpaid,
    monthTrend: monthKeys.map((k) => ({ key: k, revenue: trend.get(k) })),
    perAgency,
    agencyCount: agencyMap.size,
  };
}
