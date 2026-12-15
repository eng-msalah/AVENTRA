export function buildGroup(key, lang, rawRows) {
  if (!rawRows.length) return null;
  const remainingAmounts = rawRows.map(r => r.remainingRaw);
  return {
    key,
    label: GROUP_LABELS[lang][key] || key,
    headers: GROUP_HEADERS[lang],
    rows: rawRows.map(r => r.cells),
    remainingAmounts,
    alignEndColumns: GROUP_ALIGN_END,
  };
}

/** Flatten grouped data back to flat rows for legacy PDF endpoint. */
export function flattenGroups(reportData) {
  const allRows = [];
  let headers = [];
  let alignEndColumns = [];
  for (const g of (reportData.groups || [])) {
    if (!headers.length && g.headers) {
      headers = g.headers;
      alignEndColumns = g.alignEndColumns;
    }
    for (const row of g.rows) {
      allRows.push(row);
    }
  }
  return { headers, rows: allRows, alignEndColumns };
}

/* ── Service-type group config ─────────────────────────────────── */

export const GROUP_ORDER = ['bookings', 'flights', 'excursions', 'transfers'];

const GROUP_LABELS = {
  en: { bookings: 'Hotels', flights: 'Flights', excursions: 'Trips & Excursions', transfers: 'Transfers' },
  ar: { bookings: 'الفنادق', flights: 'الطيران', excursions: 'الرحلات', transfers: 'النقل' },
};

const GROUP_HEADERS = {
  en: ['#', 'Service Name', 'Client', 'Booked By', 'Revenue', 'Cost', 'Profit', 'Paid', 'Remaining'],
  ar: ['م', 'اسم الخدمة', 'العميل', 'تم الحجز بواسطة', 'الإيراد', 'التكلفة', 'الربح', 'المدفوع', 'المتبقي'],
};

const GROUP_ALIGN_END = [4, 5, 6, 7, 8];
