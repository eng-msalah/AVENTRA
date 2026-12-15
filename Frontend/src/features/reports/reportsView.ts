import type {
  Airline,
  Booking,
  Car,
  CurrencyCode,
  Excursion,
  Flight,
  Inquiry,
  Transfer,
} from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { transferRevenueBase, transferTotals } from '@/shared/utils/finance/transferTotals';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { currencySymbol, formatMoney, formatNumber } from '@/shared/utils/format';
import type { ReportFormat } from '@/shared/utils/documents/reportExport';

/**
 * View-model for the Reports screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/reports/ReportsPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

/* ── Types ──────────────────────────────────────────────────────── */
export type PeriodMode = 'day' | 'month' | 'year';
export type ServiceType = 'all' | 'bookings' | 'transfers' | 'excursions' | 'flights';
export type ReportLang = 'en' | 'ar';
export type RangeKey = '30d' | 'q' | 'ytd';
export type Tone = 'primary' | 'secondary' | 'tertiary' | 'fixeddim';
export type LedgerKey = 'htl' | 'air' | 'grd' | 'mar' | 'fin';

/* ── Date helpers ───────────────────────────────────────────────── */
export const isoOf = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const today = (): string => isoOf(new Date());

export function stayNights(a: string, b: string): number {
  const s = Date.parse(`${a}T00:00:00Z`);
  const e = Date.parse(`${b}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return 0;
  const n = Math.round((e - s) / 86400000);
  return n > 0 ? n : 0;
}

export function agoLabel(iso: string, lang: 'en' | 'ar'): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return lang === 'ar' ? 'الآن' : 'just now';
  if (mins < 60) return lang === 'ar' ? `منذ ${mins} د` : `${mins}m ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return lang === 'ar' ? `منذ ${h} س` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return lang === 'ar' ? `منذ ${d} ي` : `${d}d ago`;
}

/* ── Static configuration ───────────────────────────────────────── */
export const CCY_SEG = [
  { code: 'USD', symbol: '$' },
  { code: 'EGP', symbol: 'ج.م' },
  { code: 'EUR', symbol: '€' },
];

export const VERTICALS = [
  { id: 'bookings', labelKey: 'reports.b.vHotels' },
  { id: 'flights', labelKey: 'reports.b.vFlights' },
  { id: 'transfers', labelKey: 'reports.b.vTransfers' },
  { id: 'excursions', labelKey: 'reports.b.vExcursions' },
] as const;

export const FORMAT_META: Record<ReportFormat, { icon: string; labelKey: string; subKey: string; iconCls?: string }> = {
  pdf: { icon: 'picture_as_pdf', labelKey: 'reports.b.fPdf', subKey: 'reports.b.fPdfSub' },
  xlsx: { icon: 'table_chart', labelKey: 'reports.b.fXlsx', subKey: 'reports.b.fXlsxSub', iconCls: 'rpc-fcard__ic--xlsx' },
  csv: { icon: 'dataset', labelKey: 'reports.b.fCsv', subKey: 'reports.b.fCsvSub', iconCls: 'rpc-fcard__ic--csv' },
  json: { icon: 'data_object', labelKey: 'reports.b.fJson', subKey: 'reports.b.fJsonSub', iconCls: 'rpc-fcard__ic--json' },
};

export interface LedgerAction {
  fmt: ReportFormat;
  labelKey: string;
}

export interface LedgerDef {
  key: LedgerKey;
  tab: string;
  icon: string;
  tone: Tone;
  badgeTone: 'primary' | 'secondary' | 'tertiary' | 'error';
  nameKey: string;
  serviceType: ServiceType;
  actions: LedgerAction[];
}

export const LEDGERS: LedgerDef[] = [
  {
    key: 'htl', tab: 'hotels', icon: 'hotel', tone: 'primary', badgeTone: 'secondary',
    nameKey: 'reports.l.nameHtl', serviceType: 'bookings',
    actions: [
      { fmt: 'pdf', labelKey: 'reports.a.pdfExec' },
      { fmt: 'xlsx', labelKey: 'reports.a.xlsxLedger' },
      { fmt: 'csv', labelKey: 'reports.a.csvPms' },
    ],
  },
  {
    key: 'air', tab: 'aviation', icon: 'flight_takeoff', tone: 'tertiary', badgeTone: 'tertiary',
    nameKey: 'reports.l.nameAir', serviceType: 'flights',
    actions: [
      { fmt: 'pdf', labelKey: 'reports.a.pdfIata' },
      { fmt: 'csv', labelKey: 'reports.a.csvManifest' },
      { fmt: 'xlsx', labelKey: 'reports.a.xlsxFuel' },
    ],
  },
  {
    key: 'grd', tab: 'transfers', icon: 'directions_car', tone: 'secondary', badgeTone: 'secondary',
    nameKey: 'reports.l.nameGrd', serviceType: 'transfers',
    actions: [
      { fmt: 'pdf', labelKey: 'reports.a.pdfDriver' },
      { fmt: 'xlsx', labelKey: 'reports.a.xlsxChauffeur' },
      { fmt: 'csv', labelKey: 'reports.a.csvToll' },
    ],
  },
  {
    key: 'mar', tab: 'marine', icon: 'sailing', tone: 'fixeddim', badgeTone: 'primary',
    nameKey: 'reports.l.nameMar', serviceType: 'excursions',
    actions: [
      { fmt: 'pdf', labelKey: 'reports.a.pdfCoast' },
      { fmt: 'xlsx', labelKey: 'reports.a.xlsxPayables' },
    ],
  },
  {
    key: 'fin', tab: 'b2b', icon: 'account_balance', tone: 'primary', badgeTone: 'primary',
    nameKey: 'reports.l.nameFin', serviceType: 'all',
    actions: [
      { fmt: 'pdf', labelKey: 'reports.a.pdfVat' },
      { fmt: 'csv', labelKey: 'reports.a.csvMt940' },
      { fmt: 'xlsx', labelKey: 'reports.a.xlsxAging' },
    ],
  },
];

export const TABS = [
  { id: 'all', labelKey: 'reports.console.tabAll' },
  { id: 'hotels', labelKey: 'reports.console.tabHotels' },
  { id: 'aviation', labelKey: 'reports.console.tabAviation' },
  { id: 'transfers', labelKey: 'reports.console.tabTransfers' },
  { id: 'marine', labelKey: 'reports.console.tabMarine' },
  { id: 'b2b', labelKey: 'reports.console.tabB2B' },
];

export function ledgerCode(key: LedgerKey): string {
  const d = new Date();
  const y = d.getFullYear();
  const q = Math.floor(d.getMonth() / 3) + 1;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  switch (key) {
    case 'htl': return `LEDGER-HTL-${y}-Q${q}`;
    case 'air': return `LEDGER-AIR-ROT-${y}${m}`;
    case 'grd': return `LEDGER-LOG-GRD-${y}${m}`;
    case 'mar': return `LEDGER-MAR-EXC-${y}`;
    case 'fin': return `LEDGER-FIN-SEPA-${y}${m}`;
  }
}

export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_AR = ['\u064a\u0646\u0627\u064a\u0631', '\u0641\u0628\u0631\u0627\u064a\u0631', '\u0645\u0627\u0631\u0633', '\u0623\u0628\u0631\u064a\u0644', '\u0645\u0627\u064a\u0648', '\u064a\u0648\u0646\u064a\u0648', '\u064a\u0648\u0644\u064a\u0648', '\u0623\u063a\u0633\u0637\u0633', '\u0633\u0628\u062a\u0645\u0628\u0631', '\u0623\u0643\u062a\u0648\u0628\u0631', '\u0646\u0648\u0641\u0645\u0628\u0631', '\u062f\u064a\u0633\u0645\u0628\u0631'];

/* ── Scope aggregation (range-filtered, archived excluded) ─────── */
export interface ScopeData {
  bk: Booking[];
  tr: Transfer[];
  ex: Excursion[];
  fl: Flight[];
  bkRevenue: number;
  bkProfit: number;
  roomNights: number;
  trRevenue: number;
  trPaid: number;
  drivers: string[];
  carTypes: string[];
  exGross: number;
  exProfit: number;
  exGuests: number;
  providers: string[];
  tripTypes: string[];
  flGross: number;
  flProfit: number;
  flPax: number;
  openAging: number;
  totalGross: number;
  totalRecords: number;
  clientNames: string[];
  clientsCount: number;
  won: number;
  lost: number;
}

export interface LedgerStat {
  label: string;
  value: string;
  tone?: 'primary' | 'secondary' | 'error';
}

export interface LedgerRow {
  def: LedgerDef;
  badge: string;
  code: string;
  desc: string;
  stats: LedgerStat[];
}

export function topNames(names: string[], fallback: string): string {
  const uniq = Array.from(new Set(names.filter(Boolean)));
  if (!uniq.length) return fallback;
  const sliced = uniq.slice(0, 4);
  if (sliced.length === 1) return `${sliced[0]}.`;
  return `${sliced.slice(0, -1).join(', ')} & ${sliced[sliced.length - 1]}.`;
}

export function buildNowInfo(): { year: number; quarter: number } {
  const d = new Date();
  const q = Math.floor(d.getMonth() / 3) + 1;
  return { year: d.getFullYear(), quarter: q };
}

export function buildDateRange(range: RangeKey): readonly [string, string] {
  const d = new Date();
  if (range === '30d') {
    const start = new Date(d);
    start.setDate(start.getDate() - 29);
    return [isoOf(start), isoOf(d)] as const;
  }
  if (range === 'q') {
    const startMonth = Math.floor(d.getMonth() / 3) * 3;
    return [isoOf(new Date(d.getFullYear(), startMonth, 1)), isoOf(new Date(d.getFullYear(), startMonth + 3, 0))] as const;
  }
  return [isoOf(new Date(d.getFullYear(), 0, 1)), isoOf(d)] as const;
}

export function buildCcyOptions(
  baseCurrency: CurrencyCode,
  currencies: Parameters<typeof currencySymbol>[1],
): { code: CurrencyCode; symbol: string }[] {
  const opts: { code: CurrencyCode; symbol: string }[] = CCY_SEG.map((o) => ({ code: o.code, symbol: o.symbol }));
  if (!opts.some((o) => o.code === baseCurrency)) {
    opts.push({ code: baseCurrency, symbol: currencySymbol(baseCurrency, currencies) });
  }
  return opts;
}

export function buildScope(
  bookings: Booking[],
  transfers: Transfer[],
  excursions: Excursion[],
  flights: Flight[],
  inquiries: Inquiry[],
  cars: Car[],
  reportCurrency: CurrencyCode,
  rates: RateMap,
  from: string,
  to: string,
): ScopeData {
  const inRange = (d: string) => !!d && d >= from && d <= to;
  const bk = bookings.filter((b) => b.archived !== true && inRange(b.checkIn));
  const tr = transfers.filter((x) => x.archived !== true && inRange(x.date));
  const ex = excursions.filter((e) => e.archived !== true && inRange(e.tripDate));
  const fl = flights.filter((f) => f.archived !== true && inRange(f.departureDate));

  let bkRevenue = 0;
  let bkProfit = 0;
  let bkRemaining = 0;
  let roomNights = 0;
  for (const b of bk) {
    const tt = bookingTotals(b, reportCurrency, rates);
    bkRevenue += tt.totalBase;
    bkProfit += tt.profitBase;
    bkRemaining += tt.remainingBase;
    roomNights += stayNights(b.checkIn, b.checkOut) * Math.max(1, b.rooms || 1);
  }

  const carById = new Map(cars.map((c) => [c._id, c] as const));
  const driverSet = new Set<string>();
  const carTypeSet = new Set<string>();
  let trRevenue = 0;
  let trPaid = 0;
  let trRemaining = 0;
  for (const x of tr) {
    trRevenue += transferRevenueBase(x, reportCurrency, rates);
    const tt = transferTotals(x, reportCurrency, rates);
    trPaid += tt.paidBase;
    trRemaining += tt.remainingBase;
    const driver = x.driverName || carById.get(x.carId)?.driverName || '';
    if (driver) driverSet.add(driver);
    if (x.carType) carTypeSet.add(x.carType);
  }

  const providerSet = new Set<string>();
  const tripTypeSet = new Set<string>();
  let exGross = 0;
  let exProfit = 0;
  let exRemaining = 0;
  let exGuests = 0;
  for (const e of ex) {
    const tt = excursionTotals(e, reportCurrency, rates);
    exGross += tt.priceBase;
    exProfit += tt.profitBase;
    exRemaining += tt.remainingBase;
    exGuests += e.guests || 0;
    if (e.providerId) providerSet.add(e.providerId);
    if (e.tripType) tripTypeSet.add(e.tripType);
  }

  let flGross = 0;
  let flProfit = 0;
  let flRemaining = 0;
  let flPax = 0;
  for (const f of fl) {
    const tt = flightTotals(f, reportCurrency, rates);
    flGross += tt.priceBase;
    flProfit += tt.profitBase;
    flRemaining += tt.remainingBase;
    flPax += f.passengers || 0;
  }

  const clientKeys = new Set<string>();
  const clientNameList: string[] = [];
  const addClient = (id: string | undefined, name: string) => {
    const key = id || name;
    if (!key) return;
    if (!clientKeys.has(key)) {
      clientKeys.add(key);
      if (name) clientNameList.push(name);
    }
  };
  for (const b of bk) addClient(b.clientId, b.clientName);
  for (const x of tr) addClient(x.clientId, x.clientName);
  for (const e of ex) addClient(e.clientId, e.clientName);
  for (const f of fl) addClient(f.clientId, f.clientName);

  const inq = inquiries.filter((i) => i.archived !== true && inRange(i.createdAt.slice(0, 10)));

  const totalGross = bkRevenue + trRevenue + exGross + flGross;
  return {
    bk, tr, ex, fl,
    bkRevenue, bkProfit, roomNights,
    trRevenue, trPaid,
    drivers: Array.from(driverSet),
    carTypes: Array.from(carTypeSet),
    exGross, exProfit, exGuests,
    providers: Array.from(providerSet),
    tripTypes: Array.from(tripTypeSet),
    flGross, flProfit, flPax,
    openAging: bkRemaining + trRemaining + exRemaining + flRemaining,
    totalGross,
    totalRecords: bk.length + tr.length + ex.length + fl.length,
    clientNames: clientNameList,
    clientsCount: clientKeys.size,
    won: inq.filter((i) => i.status === 'won').length,
    lost: inq.filter((i) => i.status === 'lost').length,
  };
}

export function buildRecordsInScope(serviceType: ServiceType, scope: ScopeData): number {
  switch (serviceType) {
    case 'bookings': return scope.bk.length;
    case 'transfers': return scope.tr.length;
    case 'excursions': return scope.ex.length;
    case 'flights': return scope.fl.length;
    default: return scope.totalRecords;
  }
}

export function buildLedgerRows(
  scope: ScopeData,
  t: (k: string) => string,
  reportCurrency: CurrencyCode,
  currencies: Parameters<typeof currencySymbol>[1],
  airlines: Airline[],
): LedgerRow[] {
  const money = (n: number) => formatMoney(n, reportCurrency, currencies);
  const airlineById = new Map(airlines.map((a) => [a._id, a] as const));
  const noRecords = t('reports.l.noRecords');
  const conv = scope.won + scope.lost > 0 ? (scope.won / (scope.won + scope.lost)) * 100 : null;
  const providerCount = scope.providers.length || scope.tripTypes.length;

  const hotelNames = topNames(scope.bk.map((b) => b.hotelName), noRecords);
  const routeNames = topNames(
    scope.fl.map((f) => airlineById.get(f.airlineId)?.airlineName || `${f.from} \u2192 ${f.to}`),
    noRecords,
  );
  const fleetNames = topNames(scope.tr.map((x) => x.carType), noRecords);
  const tripNames = topNames(scope.ex.map((e) => e.tripType), noRecords);
  const partnerNames = topNames(scope.clientNames, noRecords);

  return LEDGERS.map((def) => {
    let badge = '';
    let desc = '';
    let stats: LedgerStat[] = [];
    switch (def.key) {
      case 'htl':
        badge = `${formatNumber(scope.bk.length, 0)} ${t('dashboard.bookings')}`;
        desc = hotelNames;
        stats = [
          { label: t('reports.l.roomNights'), value: `${formatNumber(scope.roomNights, 0)} ${t('reports.l.unitNights')}` },
          { label: t('reports.l.grossVol'), value: money(scope.bkRevenue), tone: 'primary' },
          { label: t('reports.l.avgNight'), value: scope.roomNights > 0 ? money(scope.bkRevenue / scope.roomNights) : '\u2014', tone: 'secondary' },
          { label: t('reports.console.profit'), value: money(scope.bkProfit) },
        ];
        break;
      case 'air':
        badge = `${formatNumber(scope.fl.length, 0)} ${t('dashboard.reportServiceFlights')}`;
        desc = routeNames;
        stats = [
          { label: t('reports.l.totalPax'), value: `${formatNumber(scope.flPax, 0)} ${t('reports.l.unitPax')}` },
          { label: t('reports.l.flightGross'), value: money(scope.flGross), tone: 'primary' },
          { label: t('reports.l.avgTicket'), value: scope.flPax > 0 ? money(scope.flGross / scope.flPax) : '\u2014', tone: 'secondary' },
          { label: t('reports.console.profit'), value: money(scope.flProfit) },
        ];
        break;
      case 'grd':
        badge = `${formatNumber(scope.tr.length, 0)} ${t('dashboard.reportServiceTransfers')}`;
        desc = fleetNames;
        stats = [
          { label: t('reports.l.fleetVolume'), value: money(scope.trRevenue), tone: 'primary' },
          { label: t('reports.l.collected'), value: money(scope.trPaid), tone: 'secondary' },
          { label: t('reports.l.chauffeurs'), value: `${formatNumber(scope.drivers.length, 0)} ${t('reports.l.unitDrivers')}` },
          { label: t('reports.l.carTypes'), value: formatNumber(scope.carTypes.length, 0) },
        ];
        break;
      case 'mar':
        badge = `${formatNumber(scope.ex.length, 0)} ${t('dashboard.reportServiceExcursions')}`;
        desc = tripNames;
        stats = [
          { label: t('reports.l.excGross'), value: money(scope.exGross), tone: 'primary' },
          { label: t('reports.l.guests'), value: formatNumber(scope.exGuests, 0) },
          { label: t('reports.console.profit'), value: money(scope.exProfit), tone: 'secondary' },
          { label: t('reports.l.providers'), value: formatNumber(providerCount, 0) },
        ];
        break;
      case 'fin':
        badge = `${formatNumber(scope.clientsCount, 0)} ${t('reports.l.partners')}`;
        desc = partnerNames;
        stats = [
          { label: t('reports.l.clients'), value: formatNumber(scope.clientsCount, 0) },
          { label: t('reports.l.invoiced'), value: money(scope.totalGross), tone: 'primary' },
          { label: t('reports.l.openAging'), value: money(scope.openAging), tone: 'error' },
          { label: t('reports.l.conversion'), value: conv === null ? '\u2014' : `${formatNumber(conv, 1)}%`, tone: 'secondary' },
        ];
        break;
    }
    return { def, badge, code: ledgerCode(def.key), desc, stats };
  });
}

export function buildYears(): number[] {
  const arr: number[] = [];
  const y = new Date().getFullYear();
  for (let i = y; i >= y - 5; i--) arr.push(i);
  return arr;
}

export function buildVerticalNames(
  scope: ScopeData,
  t: (k: string) => string,
): string[] {
  const verticalNames: string[] = [];
  if (scope.bk.length) verticalNames.push(t('dashboard.reportServiceBookings'));
  if (scope.fl.length) verticalNames.push(t('dashboard.reportServiceFlights'));
  if (scope.tr.length) verticalNames.push(t('dashboard.reportServiceTransfers'));
  if (scope.ex.length) verticalNames.push(t('dashboard.reportServiceExcursions'));
  return verticalNames;
}

export function syncToneClass(syncStatus: string): string {
  return syncStatus === 'error' || syncStatus === 'conflict'
    ? ' rpc-stat__footr--error'
    : syncStatus === 'offline'
      ? ' rpc-stat__footr--muted'
      : syncStatus === 'loading' || syncStatus === 'saving'
        ? ' rpc-stat__footr--plain'
        : '';
}
