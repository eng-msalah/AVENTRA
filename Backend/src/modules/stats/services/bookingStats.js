function bookingStatus(booking) {
  const total = Number(booking.totalAmount) || 0;
  const paid = Number(booking.amountPaid) || 0;
  if (paid <= 0.001) return 'unpaid';
  if (total - paid <= 0.001) return 'paid';
  return 'partial';
}

function bookingDate(booking) {
  if (!booking.createdAt) return null;
  const date = new Date(booking.createdAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function mondayOf(date) {
  const out = new Date(date);
  const dow = (out.getDay() + 6) % 7;
  out.setDate(out.getDate() - dow);
  return out;
}

function buildBuckets(range, dates) {
  const now = new Date();
  const out = [];
  if (range === 'daily') {
    for (let i = 29; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push(isoDate(date));
    }
  } else if (range === 'weekly') {
    const thisMonday = mondayOf(now);
    for (let i = 11; i >= 0; i -= 1) {
      const date = new Date(thisMonday);
      date.setDate(date.getDate() - i * 7);
      out.push(isoDate(date));
    }
  } else if (range === 'yearly') {
    const years = new Set();
    for (const date of dates) if (date) years.add(date.getFullYear());
    if (years.size === 0) years.add(now.getFullYear());
    const min = Math.min(...years);
    const max = Math.max(...years);
    for (let year = min; year <= max; year += 1) out.push(String(year));
  } else {
    for (let i = 11; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
    }
  }
  return out;
}

function bucketKeyOf(range, date) {
  if (range === 'monthly') return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  if (range === 'yearly') return String(date.getFullYear());
  if (range === 'weekly') return isoDate(mondayOf(date));
  return isoDate(date);
}

export function buildBookingStats(bookings, range, recentFields) {
  const byStatus = { paid: 0, partial: 0, unpaid: 0 };
  const revenueByCurrency = {};
  const paidByCurrency = {};
  const dates = [];

  for (const booking of bookings) {
    byStatus[bookingStatus(booking)] += 1;
    if (booking.totalCurrency) {
      revenueByCurrency[booking.totalCurrency] =
        (revenueByCurrency[booking.totalCurrency] || 0) + (Number(booking.totalAmount) || 0);
      paidByCurrency[booking.totalCurrency] =
        (paidByCurrency[booking.totalCurrency] || 0) + (Number(booking.amountPaid) || 0);
    }
    dates.push(bookingDate(booking));
  }

  const overTime = buildBuckets(range, dates).map((key) => ({ key, count: 0 }));
  const indexByKey = new Map(overTime.map((bucket, index) => [bucket.key, index]));
  for (let index = 0; index < bookings.length; index += 1) {
    const date = dates[index];
    if (!date) continue;
    const bucketIndex = indexByKey.get(bucketKeyOf(range, date));
    if (bucketIndex !== undefined) overTime[bucketIndex].count += 1;
  }

  const recentBookings = [...bookings]
    .sort((a, z) => (z.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 10)
    .map((booking) => ({
      _id: booking._id,
      ...Object.fromEntries(recentFields.map((field) => [field, booking[field]])),
      status: bookingStatus(booking),
      createdAt: booking.createdAt,
    }));

  return {
    total: bookings.length,
    byStatus,
    overTime,
    revenueByCurrency,
    paidByCurrency,
    recentBookings,
  };
}
