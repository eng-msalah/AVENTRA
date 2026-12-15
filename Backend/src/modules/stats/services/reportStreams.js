import Booking from '../../bookings/models/Booking.js';
import Transfer from '../../transfers/models/Transfer.js';
import Excursion from '../../excursions/models/Excursion.js';
import Flight from '../../flights/models/Flight.js';
import Car from '../../cars/models/Car.js';
import { buildDateFilter } from './reportDatePeriod.js';
import { toBase } from '../../../utils/money.js';

export function fetchBookings(dateFrom, dateTo, extraMatch = {}) {
  return Booking.find({
    ...buildDateFilter(dateFrom, dateTo, 'checkIn'),
    ...extraMatch,
    archived: { $ne: true },
  }).lean();
}

export function fetchTransfers(dateFrom, dateTo, extraMatch = {}) {
  return Transfer.find({
    ...buildDateFilter(dateFrom, dateTo, 'date'),
    ...extraMatch,
    archived: { $ne: true },
  }).lean();
}

export function fetchExcursions(dateFrom, dateTo, extraMatch = {}) {
  return Excursion.find({
    ...buildDateFilter(dateFrom, dateTo, 'tripDate'),
    ...extraMatch,
    archived: { $ne: true },
  }).lean();
}

export function fetchFlights(dateFrom, dateTo, extraMatch = {}) {
  return Flight.find({
    ...buildDateFilter(dateFrom, dateTo, 'departureDate'),
    ...extraMatch,
    archived: { $ne: true },
  }).lean();
}

/**
 * Transfer running costs live on the Car (`operationalCosts`), not on the
 * transfer itself — they are period-wide running costs (fuel, wash, toll, ...).
 * We sum each involved car's operational costs in the report period (converted
 * to base) and split them equally across that car's transfers in the period, so
 * every transfer row carries a fair share and the shares sum to the period cost
 * (mirrors the web dashboard's fleet-level profitability).
 */
export async function transferCostMap(transfers, dateFrom, dateTo, ccx) {
  const map = new Map(); // carId -> { periodCost, perTransfer }
  if (!transfers || !transfers.length) return map;

  const carIds = [...new Set(
    transfers.map((t) => t.carId).filter(Boolean),
  )];
  if (!carIds.length) return map;

  const cars = await Car.find({ _id: { $in: carIds } }).lean();
  const inPeriod = (d) => (!d) || (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);

  for (const car of cars) {
    const trips = new Set(
      transfers.filter((t) => t.carId && String(t.carId) === String(car._id)).map((t) => String(t._id)),
    ).size;
    if (trips === 0) continue;

    const periodCost = (car.operationalCosts || []).reduce((sum, c) => {
      if (!inPeriod(c.date)) return sum;
      return sum + toBase(c.amount, c.currency, ccx.base, ccx.rates);
    }, 0);

    map.set(String(car._id), { periodCost, perTransfer: periodCost / trips });
  }
  return map;
}
