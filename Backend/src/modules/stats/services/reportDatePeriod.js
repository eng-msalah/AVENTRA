/**
 * Build `$gte`/`$lte` bounds for a single date field.
 *
 * The report is an ARRIVALS / activity report: it should reflect what happens
 * in the selected period, so each service is filtered by its own event date
 * (`Booking.checkIn`, `Transfer.date`, `Excursion.tripDate`,
 * `Flight.departureDate`) — NOT by `createdAt` (when the record was entered in
 * the system). Filtering by `createdAt` made a month report come back empty
 * whenever bookings were created in a different month than the guests arrive.
 *
 * Event-date fields are stored as `YYYY-MM-DD` and compared directly against
 * the same-formatted `dateFrom`/`dateTo`. Timestamp fields (`createdAt`) are
 * ISO datetimes, so their upper bound gets a `T23:59:59.999Z` suffix.
 */
export function buildDateFilter(dateFrom, dateTo, field, isTimestamp = false) {
  const f = {};
  if (!dateFrom && !dateTo) return f;
  if (dateFrom) f[field] = { ...f[field], $gte: dateFrom };
  if (dateTo) {
    const end = isTimestamp ? dateTo + 'T23:59:59.999Z' : dateTo;
    f[field] = { ...f[field], $lte: end };
  }
  return f;
}

/** Convert periodMode + params into dateFrom/dateTo. */
export function resolvePeriod({ periodMode, date, month, year }) {
  if (periodMode === 'day' && date) {
    return { dateFrom: date, dateTo: date };
  }
  if (periodMode === 'month' && month != null && year != null) {
    const m = String(month).padStart(2, '0');
    const dateFrom = `${year}-${m}-01`;
    const lastDay = new Date(Number(year), Number(month), 0).getDate();
    const dateTo = `${year}-${m}-${String(lastDay).padStart(2, '0')}`;
    return { dateFrom, dateTo };
  }
  if (periodMode === 'year' && year != null) {
    return { dateFrom: `${year}-01-01`, dateTo: `${year}-12-31` };
  }
  return {};
}

export function buildPeriodLabel({ periodMode, date, month, year }, lang) {
  const ar = lang === 'ar';
  if (periodMode === 'day' && date) {
    const d = new Date(date + 'T00:00:00');
    return d.toLocaleDateString(ar ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  if (periodMode === 'month' && month != null && year != null) {
    const d = new Date(Number(year), Number(month) - 1, 1);
    return d.toLocaleDateString(ar ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });
  }
  if (periodMode === 'year' && year != null) {
    return String(year);
  }
  return ar ? 'كل الفترة' : 'All Time';
}
