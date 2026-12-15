import type {
  Airline,
  Booking,
  Car,
  Client,
  EmailTemplate,
  Employee,
  Excursion,
  ExcursionProvider,
  Flight,
  Hotel,
  HotelMarkup,
  HotelPhoto,
  HotelRateSheet,
  HotelRoomType,
  Inquiry,
  InquiryConvertKind,
  InquiryStatus,
  InquiryType,
  MessageLogEntry,
  MessageTemplate,
  OperationalCost,
  RoomPricePeriod,
  TouristCity,
  Transfer,
} from '@/shared/types';
import { generateReferenceNumber, type ReferenceKind } from '@/shared/utils/ids/referenceNumbers';
import { generateObjectId, isObjectId, toObjectId } from '@/shared/utils/ids/mongoId';
import { normalizeStayStatus } from './stayStatus';
import { normalizeMealPlan } from './mealPlan';
import {
  defaultEgyptCities,
  fixCityArabicName,
} from '@/shared/utils/geo/egyptCities';
import {
  clientMatchKey,
  normalizeClientName,
  normalizePhoneKey,
} from './clientProfile';

const KEY_BOOKINGS = 'silvertours.bookings.v1';
const KEY_SETTINGS = 'silvertours.settings.v1';
const KEY_RATES = 'silvertours.exchangeRates.v1';
const KEY_TRANSFERS = 'silvertours.transfers.v1';
const KEY_CARS = 'silvertours.cars.v1';
const KEY_PROVIDERS = 'silvertours.providers.v1';
const KEY_EXCURSIONS = 'silvertours.excursions.v1';
const KEY_AIRLINES = 'silvertours.airlines.v1';
const KEY_FLIGHTS = 'silvertours.flights.v1';
const KEY_CLIENTS = 'silvertours.clients.v1';
const KEY_HOTELS = 'silvertours.hotels.v1';
const KEY_EMPLOYEES = 'silvertours.employees.v1';
const KEY_CITIES = 'silvertours.cities.v1';
const KEY_SAVED_VALUES = 'silvertours.savedValues.v1';
const KEY_MESSAGES = 'silvertours.messages.v1';
const KEY_EMAIL_TEMPLATES = 'silvertours.emailTemplates.v1';
const KEY_ROLES = 'silvertours.roles.v1';
const KEY_INQUIRIES = 'silvertours.inquiries.v1';
const KEY_SIDEBAR_COLLAPSED = 'silvertours.sidebarCollapsed.v1';

/** True when a raw persisted record carries either a legacy `id` or a `_id`. */
function hasIdentifier(record: Record<string, unknown>): boolean {
  return typeof record.id === 'string' || typeof record._id === 'string';
}

/**
 * Coerces a cross-reference field to its canonical Mongo-style value. Already
 * valid ObjectIds pass through untouched; legacy string ids are mapped with the
 * SAME deterministic function used to convert the referenced record's own id,
 * so relationships survive the migration intact.
 */
function normalizeReference(ref: unknown): string | undefined {
  if (typeof ref !== 'string' || !ref) return undefined;
  return toObjectId(ref);
}

/**
 * Normalizes a persisted document to the Mongo-style shape: guarantees a
 * valid ObjectId-compatible `_id` (renaming a legacy `id` field in place and
 * generating a fresh id only when neither exists) and ensures ISO
 * `createdAt`/`updatedAt` timestamps. Legacy fallback for `createdAt` is the
 * best available date field — otherwise the migration run time is used.
 * The legacy `id` field is removed once converted so persisted documents
 * mirror a MongoDB collection cleanly (`_id` only).
 */
function normalizeDocId<T extends object>(doc: T, fallbackDateKey?: string): T {
  const now = new Date().toISOString();
  const record = doc as Record<string, unknown>;
  const legacyId = typeof record.id === 'string' ? record.id : '';
  if (typeof record._id === 'string' && record._id) {
    if (!isObjectId(record._id)) record._id = toObjectId(record._id);
  } else if (legacyId) {
    record._id = toObjectId(legacyId);
  } else {
    record._id = generateObjectId();
  }
  if (typeof record.createdAt !== 'string' || !record.createdAt) {
    const fallback =
      fallbackDateKey && typeof record[fallbackDateKey] === 'string' && record[fallbackDateKey]
        ? String(record[fallbackDateKey])
        : now;
    record.createdAt = fallback;
  }
  if (typeof record.updatedAt !== 'string' || !record.updatedAt) {
    record.updatedAt = typeof record.createdAt === 'string' ? record.createdAt : now;
  }
  delete record.id;
  return doc;
}

/** Fixed id used by the one-time legacy cost migration below (ObjectId-format). */
const LEGACY_CAR_ID = 'cafef00d0000000000000001';

/** Fallback car type used for legacy transfers that have neither carId nor carType. */
const UNASSIGNED_CAR_TYPE = 'Unassigned';

/**
 * Assigns a reference number to every record that lacks one (one-time
 * migration for records saved before the feature existed). Returns true when
 * anything changed so the caller can persist the migrated data.
 */
function migrateReferenceNumbers<T>(
  records: T[],
  kind: ReferenceKind,
  getNumber: (r: T) => string | undefined,
  setNumber: (r: T, number: string) => void,
): boolean {
  let changed = false;
  const seen = new Set<string>();
  for (const r of records) {
    const existing = getNumber(r);
    if (existing) {
      seen.add(existing);
    } else {
      const next = generateReferenceNumber(kind, [...seen]);
      setNumber(r, next);
      seen.add(next);
      changed = true;
    }
  }
  return changed;
}

/* ------------------------------------------------------------------ *
 * Pure per-collection normalizers — used both by the localStorage     *
 * loaders and by the cloud-hydration reducers, so every document      *
 * reaching the store has `_id`, timestamps and canonical references.  *
 * ------------------------------------------------------------------ */

export function normalizeBooking(b: Booking): Booking {
  return normalizeBookingFields(normalizeDocId(b, 'checkIn'));
}

function normalizeBookingFields(b: Booking): Booking {
  const pickup = b.complimentaryPickup;
  return {
    ...b,
    stayStatus: normalizeStayStatus(b.stayStatus),
    cancellationReason:
      typeof b.cancellationReason === 'string' && b.cancellationReason.trim()
        ? b.cancellationReason
        : undefined,
    clientId: normalizeReference(b.clientId),
    hotelId: normalizeReference(b.hotelId),
    bookedById: normalizeReference(b.bookedById),
    secondEmployeeId: normalizeReference(b.secondEmployeeId),
    roomTypeId: normalizeReference(b.roomTypeId),
    roomTypeName:
      typeof b.roomTypeName === 'string' && b.roomTypeName.trim()
        ? b.roomTypeName.trim()
        : undefined,
    mealPlan: normalizeMealPlan(b.mealPlan),
    numberOfChildren:
      typeof b.numberOfChildren === 'number' &&
      Number.isFinite(b.numberOfChildren) &&
      b.numberOfChildren > 0
        ? Math.floor(b.numberOfChildren)
        : 0,
    childrenAges: Array.isArray(b.childrenAges)
      ? b.childrenAges.filter(
          (a): a is number => typeof a === 'number' && Number.isFinite(a) && a >= 0,
        )
      : [],
    clientNationality:
      typeof b.clientNationality === 'string' && b.clientNationality.trim()
        ? b.clientNationality
        : undefined,
    bookingSource:
      typeof b.bookingSource === 'string' && b.bookingSource.trim()
        ? b.bookingSource
        : undefined,
    companionName:
      typeof b.companionName === 'string' && b.companionName.trim()
        ? b.companionName
        : undefined,
    companionNationality:
      typeof b.companionNationality === 'string' && b.companionNationality.trim()
        ? b.companionNationality
        : undefined,
    complimentaryPickup:
      pickup &&
      typeof pickup === 'object' &&
      typeof pickup.carId === 'string' &&
      pickup.carId &&
      typeof pickup.from === 'string' &&
      typeof pickup.to === 'string' &&
      typeof pickup.time === 'string' &&
      typeof pickup.internalCost === 'number'
        ? {
            carId: toObjectId(pickup.carId),
            driverName:
              typeof pickup.driverName === 'string' && pickup.driverName.trim()
                ? pickup.driverName
                : undefined,
            driverPhone:
              typeof pickup.driverPhone === 'string' && pickup.driverPhone.trim()
                ? pickup.driverPhone
                : undefined,
            from: pickup.from,
            to: pickup.to,
            date:
              typeof pickup.date === 'string' && pickup.date ? pickup.date : '',
            time: pickup.time,
            internalCost: pickup.internalCost,
            currency:
              typeof pickup.currency === 'string' && pickup.currency
                ? pickup.currency
                : 'EGP',
            transferId: normalizeReference(pickup.transferId),
          }
        : undefined,
  };
}

export function normalizeCar(c: Car): Car {
  return {
    ...normalizeDocId(c, undefined),
    plateNumber:
      typeof c.plateNumber === 'string' && c.plateNumber ? c.plateNumber : undefined,
    driverName: typeof c.driverName === 'string' ? c.driverName : undefined,
    driverPhone:
      typeof c.driverPhone === 'string' && c.driverPhone ? c.driverPhone : undefined,
    operationalCosts: normalizeCosts(c.operationalCosts),
    notes: typeof c.notes === 'string' ? c.notes : undefined,
    archived: c.archived === true,
  };
}

export function normalizeTransfer(t: Transfer): Transfer {
  return {
    ...normalizeDocId(t, 'date'),
    clientId: normalizeReference(t.clientId),
    driverName: typeof t.driverName === 'string' ? t.driverName : undefined,
    driverPhone: typeof t.driverPhone === 'string' && t.driverPhone ? t.driverPhone : undefined,
    carId: normalizeReference(t.carId) ?? '',
    linkedBookingId: normalizeReference(t.linkedBookingId),
    origin:
      t.origin === 'complimentary_pickup' || t.origin === 'regular'
        ? t.origin
        : undefined,
    internalRevenue:
      typeof t.internalRevenue === 'number' && Number.isFinite(t.internalRevenue)
        ? t.internalRevenue
        : undefined,
  };
}

export function normalizeProvider(p: ExcursionProvider): ExcursionProvider {
  return {
    ...normalizeDocId(p),
    contactPerson:
      typeof p.contactPerson === 'string' && p.contactPerson ? p.contactPerson : undefined,
    contactPhone:
      typeof p.contactPhone === 'string' && p.contactPhone ? p.contactPhone : undefined,
    notes: typeof p.notes === 'string' ? p.notes : undefined,
    archived: p.archived === true,
  };
}

export function normalizeExcursion(e: Excursion): Excursion {
  return {
    ...normalizeDocId(e, 'tripDate'),
    clientId: normalizeReference(e.clientId),
    clientPhone: typeof e.clientPhone === 'string' ? e.clientPhone : undefined,
    providerId: normalizeReference(e.providerId) ?? '',
    linkedBookingId: normalizeReference(e.linkedBookingId),
    secondEmployee:
      typeof e.secondEmployee === 'string' && e.secondEmployee.trim()
        ? e.secondEmployee
        : undefined,
    trips: Array.isArray(e.trips)
      ? e.trips
          .filter(
            (t) =>
              t &&
              typeof t === 'object' &&
              (t.tripType?.trim() || t.tripDate || t.tripTime),
          )
          .map((t) => ({
            tripType: typeof t.tripType === 'string' ? t.tripType : '',
            tripDate: typeof t.tripDate === 'string' ? t.tripDate : '',
            tripTime: typeof t.tripTime === 'string' ? t.tripTime : '',
          }))
      : undefined,
  };
}

export function normalizeAirline(a: Airline): Airline {
  return {
    ...normalizeDocId(a),
    contactPerson:
      typeof a.contactPerson === 'string' && a.contactPerson
        ? a.contactPerson
        : undefined,
    contactPhone:
      typeof a.contactPhone === 'string' && a.contactPhone ? a.contactPhone : undefined,
    notes: typeof a.notes === 'string' ? a.notes : undefined,
    archived: a.archived === true,
  };
}

export function normalizeEmailTemplate(t: EmailTemplate): EmailTemplate {
  return {
    ...normalizeDocId(t),
    name: typeof t.name === 'string' ? t.name : '',
    kind: (['booking', 'transfer', 'excursion', 'flight', 'both'].includes(t.kind as string) ? t.kind : 'booking') as EmailTemplate['kind'],
    subject: typeof t.subject === 'string' ? t.subject : '',
    body: typeof t.body === 'string' ? t.body : '',
    subjectAr: typeof t.subjectAr === 'string' ? t.subjectAr : undefined,
    bodyAr: typeof t.bodyAr === 'string' ? t.bodyAr : undefined,
    archived: t.archived === true,
  };
}

function ensureLocalId(id: unknown): string {
  return typeof id === 'string' && id ? id : generateObjectId();
}

function normalizeRoomType(rt: HotelRoomType): HotelRoomType {
  return {
    id: ensureLocalId(rt.id),
    name: typeof rt.name === 'string' && rt.name.trim() ? rt.name.trim() : '',
    cost:
      typeof rt.cost === 'number' && Number.isFinite(rt.cost) && rt.cost >= 0 ? rt.cost : 0,
    costCurrency:
      typeof rt.costCurrency === 'string' && rt.costCurrency ? rt.costCurrency : 'EGP',
    pricingBasis: rt.pricingBasis === 'person' ? 'person' : 'night',
    mealPlan:
      typeof rt.mealPlan === 'string' && rt.mealPlan.trim() ? rt.mealPlan.trim() : undefined,
    maxOccupancy:
      typeof rt.maxOccupancy === 'number' &&
      Number.isFinite(rt.maxOccupancy) &&
      rt.maxOccupancy > 0
        ? Math.floor(rt.maxOccupancy)
        : undefined,
    notes: typeof rt.notes === 'string' && rt.notes.trim() ? rt.notes.trim() : undefined,
    expiresAt: normalizeDateOnly(rt.expiresAt),
    pricePeriods: normalizePricePeriods(rt.pricePeriods),
  };
}

function normalizePricePeriod(p: RoomPricePeriod): RoomPricePeriod {
  return {
    id: typeof p.id === 'string' && p.id ? p.id : generateObjectId(),
    startDate:
      typeof p.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate.trim())
        ? p.startDate.trim()
        : '',
    endDate:
      typeof p.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.endDate.trim())
        ? p.endDate.trim()
        : '',
    cost:
      typeof p.cost === 'number' && Number.isFinite(p.cost) && p.cost >= 0 ? p.cost : 0,
    costCurrency:
      typeof p.costCurrency === 'string' && p.costCurrency ? p.costCurrency : undefined,
  };
}

function normalizePricePeriods(periods: unknown): RoomPricePeriod[] {
  if (!Array.isArray(periods)) return [];
  return periods
    .filter(
      (p): p is RoomPricePeriod =>
        !!p &&
        typeof p === 'object' &&
        typeof (p as RoomPricePeriod).startDate === 'string' &&
        typeof (p as RoomPricePeriod).endDate === 'string' &&
        (p as RoomPricePeriod).startDate.trim() !== '' &&
        (p as RoomPricePeriod).endDate.trim() !== '',
    )
    .map(normalizePricePeriod);
}

function normalizeRoomTypes(roomTypes: unknown): HotelRoomType[] {
  if (!Array.isArray(roomTypes)) return [];
  return roomTypes
    .filter(
      (rt): rt is HotelRoomType =>
        !!rt &&
        typeof rt === 'object' &&
        typeof (rt as HotelRoomType).name === 'string' &&
        (rt as HotelRoomType).name.trim() !== '',
    )
    .map(normalizeRoomType);
}

function normalizeMarkup(markup: HotelMarkup | undefined): HotelMarkup | undefined {
  if (
    !markup ||
    typeof markup !== 'object' ||
    (markup.mode !== 'percentage' && markup.mode !== 'fixed') ||
    typeof markup.value !== 'number' ||
    !Number.isFinite(markup.value)
  ) {
    return undefined;
  }
  return { mode: markup.mode, value: markup.value };
}

function normalizeHotelPhoto(p: HotelPhoto): HotelPhoto {
  return {
    id: ensureLocalId(p.id),
    url: typeof p.url === 'string' && p.url.trim() ? p.url.trim() : '',
    caption:
      typeof p.caption === 'string' && p.caption.trim() ? p.caption.trim() : undefined,
  };
}

function normalizePhotos(photos: unknown): HotelPhoto[] {
  if (!Array.isArray(photos)) return [];
  return photos
    .filter(
      (p): p is HotelPhoto =>
        !!p && typeof p === 'object' && typeof (p as HotelPhoto).url === 'string' &&
        (p as HotelPhoto).url.trim() !== '',
    )
    .map(normalizeHotelPhoto);
}

function normalizeRateSheet(r: HotelRateSheet): HotelRateSheet {
  return {
    id: ensureLocalId(r.id),
    name:
      typeof r.name === 'string' && r.name.trim() ? r.name.trim() : 'Rate sheet',
    url: typeof r.url === 'string' && r.url.trim() ? r.url.trim() : '',
    kind: r.kind === 'pdf' ? 'pdf' : 'link',
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
    expiresAt: normalizeDateOnly(r.expiresAt),
  };
}

function normalizeRateSheets(sheets: unknown): HotelRateSheet[] {
  if (!Array.isArray(sheets)) return [];
  return sheets
    .filter(
      (r): r is HotelRateSheet =>
        !!r && typeof r === 'object' && typeof (r as HotelRateSheet).url === 'string' &&
        (r as HotelRateSheet).url.trim() !== '',
    )
    .map(normalizeRateSheet);
}

export function normalizeHotel(h: Hotel): Hotel {
  return {
    ...normalizeDocId(h),
    hotelName:
      typeof h.hotelName === 'string' && h.hotelName.trim() ? h.hotelName.trim() : 'Unnamed',
    city: typeof h.city === 'string' && h.city.trim() ? h.city.trim() : undefined,
    phone: typeof h.phone === 'string' && h.phone.trim() ? h.phone.trim() : undefined,
    contactPerson:
      typeof h.contactPerson === 'string' && h.contactPerson.trim()
        ? h.contactPerson.trim()
        : undefined,
    roomTypes: normalizeRoomTypes(h.roomTypes),
    markupOverride: normalizeMarkup(h.markupOverride),
    photos: normalizePhotos(h.photos),
    rateSheets: normalizeRateSheets(h.rateSheets),
    notes: typeof h.notes === 'string' ? h.notes : undefined,
    archived: h.archived === true,
    expiresAt: normalizeDateOnly(h.expiresAt),
  };
}

/** Reduces any value to a clean date-only `YYYY-MM-DD` string or undefined. */
function normalizeDateOnly(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const clean = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : undefined;
}

export function normalizeEmployee(e: Employee): Employee {
  return {
    ...normalizeDocId(e),
    fullName:
      typeof e.fullName === 'string' && e.fullName.trim() ? e.fullName.trim() : 'Unnamed',
    position:
      typeof e.position === 'string' && e.position.trim() ? e.position.trim() : undefined,
    phone: typeof e.phone === 'string' && e.phone.trim() ? e.phone.trim() : undefined,
    email: typeof e.email === 'string' && e.email.trim() ? e.email.trim() : undefined,
    notes: typeof e.notes === 'string' ? e.notes : undefined,
    archived: e.archived === true,
  };
}

export function normalizeFlight(f: Flight): Flight {
  return {
    ...normalizeDocId(f, 'departureDate'),
    clientId: normalizeReference(f.clientId),
    clientPhone: typeof f.clientPhone === 'string' ? f.clientPhone : undefined,
    airlineId: normalizeReference(f.airlineId) ?? '',
    linkedBookingId: normalizeReference(f.linkedBookingId),
    pnr: typeof f.pnr === 'string' && f.pnr ? f.pnr : undefined,
    flightCode: typeof f.flightCode === 'string' && f.flightCode ? f.flightCode : undefined,
    arrivalTime: typeof f.arrivalTime === 'string' ? f.arrivalTime : undefined,
    secondEmployee:
      typeof f.secondEmployee === 'string' && f.secondEmployee.trim()
        ? f.secondEmployee
        : undefined,
  };
}

const INQUIRY_TYPES: InquiryType[] = ['hotel', 'transfer', 'excursion', 'flight', 'other'];
const INQUIRY_STATUSES: InquiryStatus[] = ['new', 'contacted', 'quoted', 'won', 'lost'];
const INQUIRY_CONVERT_KINDS: InquiryConvertKind[] = ['booking', 'transfer', 'excursion', 'flight'];

export function normalizeInquiry(q: Inquiry): Inquiry {
  const converted =
    q.converted &&
    typeof q.converted === 'object' &&
    typeof q.converted.id === 'string'
      ? {
          kind: INQUIRY_CONVERT_KINDS.includes(q.converted.kind)
            ? q.converted.kind
            : ('booking' as InquiryConvertKind),
          id: toObjectId(q.converted.id),
        }
      : undefined;
  return {
    ...normalizeDocId(q),
    clientId: normalizeReference(q.clientId),
    clientName:
      typeof q.clientName === 'string' && q.clientName.trim() ? q.clientName.trim() : 'Unnamed',
    clientPhone: typeof q.clientPhone === 'string' && q.clientPhone ? q.clientPhone : undefined,
    clientDefaultCountryCode:
      typeof q.clientDefaultCountryCode === 'string' ? q.clientDefaultCountryCode : undefined,
    clientNationality:
      typeof q.clientNationality === 'string' ? q.clientNationality : undefined,
    inquiryType: INQUIRY_TYPES.includes(q.inquiryType) ? q.inquiryType : 'other',
    hotelId: normalizeReference(q.hotelId),
    hotelName:
      typeof q.hotelName === 'string' && q.hotelName.trim() ? q.hotelName.trim() : undefined,
    roomTypeId: normalizeReference(q.roomTypeId),
    roomType:
      typeof q.roomType === 'string' && q.roomType.trim() ? q.roomType.trim() : undefined,
    desiredCheckIn: normalizeDateOnly(q.desiredCheckIn),
    desiredCheckOut: normalizeDateOnly(q.desiredCheckOut),
    numberOfGuests: typeof q.numberOfGuests === 'number' ? q.numberOfGuests : undefined,
    numberOfRooms: typeof q.numberOfRooms === 'number' ? q.numberOfRooms : undefined,
    notes: typeof q.notes === 'string' ? q.notes : '',
    status: INQUIRY_STATUSES.includes(q.status) ? q.status : 'new',
    lostReason: typeof q.lostReason === 'string' && q.lostReason ? q.lostReason : undefined,
    assignedTo: typeof q.assignedTo === 'string' ? q.assignedTo : '',
    assignedToId: normalizeReference(q.assignedToId),
    converted,
    archived: q.archived === true,
  };
}

export function normalizeClient(c: Client): Client {
  const record = c as unknown as Record<string, unknown>;
  const legacyId = typeof record.id === 'string' ? record.id : '';
  let _id = typeof c._id === 'string' && c._id ? c._id : legacyId;
  if (!_id || !isObjectId(_id)) {
    // Deterministic id derived from the client's own identity so re-running the
    // migration always produces the same document.
    _id = toObjectId(`client:${clientMatchKey(undefined, c.fullName, c.phone)}`);
  }
  const now = new Date().toISOString();
  return {
    ...c,
    _id,
    fullName:
      typeof c.fullName === 'string' && c.fullName.trim() ? c.fullName.trim() : 'Unnamed',
    phone:
      typeof c.phone === 'string' && c.phone.trim() ? c.phone.trim() : undefined,
    nationality:
      typeof c.nationality === 'string' && c.nationality.trim()
        ? c.nationality.trim()
        : undefined,
    companionName:
      typeof c.companionName === 'string' && c.companionName.trim()
        ? c.companionName.trim()
        : undefined,
    companionNationality:
      typeof c.companionNationality === 'string' && c.companionNationality.trim()
        ? c.companionNationality.trim()
        : undefined,
    notes: typeof c.notes === 'string' ? c.notes : undefined,
    createdAt:
      typeof c.createdAt === 'string' && c.createdAt ? c.createdAt : now,
    updatedAt: typeof c.updatedAt === 'string' && c.updatedAt ? c.updatedAt : undefined,
  };
}

/* ------------------------------------------------------------------ *
 * localStorage loaders / savers.                                      *
 * ------------------------------------------------------------------ */

export function loadBookings(): Booking[] {
  const raw = safeRead<Booking[]>(KEY_BOOKINGS);
  if (!Array.isArray(raw)) return [];
  const list = raw
    .filter(
      (b) =>
        b &&
        typeof b === 'object' &&
        hasIdentifier(b as unknown as Record<string, unknown>) &&
        typeof b.clientName === 'string' &&
        typeof b.hotelName === 'string',
    )
    .map((b) => normalizeBooking(b));
  const changed = migrateReferenceNumbers<Booking>(
    list,
    'booking',
    (b) => b.bookingNumber,
    (b, number) => {
      b.bookingNumber = number;
    },
  );
  if (changed) saveBookings(list);
  return list;
}

export function saveBookings(bookings: Booking[]): void {
  safeWrite(KEY_BOOKINGS, bookings);
}

function ensureCostId(cost: OperationalCost): OperationalCost {
  if (cost && typeof cost.id === 'string' && cost.id) return cost;
  return { ...cost, id: generateObjectId() };
}

function normalizeCosts(costs: unknown): OperationalCost[] {
  if (!Array.isArray(costs)) return [];
  return costs
    .filter(
      (c): c is OperationalCost =>
        !!c &&
        typeof c === 'object' &&
        typeof (c as OperationalCost).type === 'string' &&
        typeof (c as OperationalCost).amount === 'number',
    )
    .map((c) => ({
      ...c,
      id: ensureCostId(c).id,
      description: typeof c.description === 'string' ? c.description : undefined,
      currency: typeof c.currency === 'string' && c.currency ? c.currency : 'EGP',
      date: typeof c.date === 'string' && c.date ? c.date : '',
    }));
}

/**
 * One-time migration: complimentary-pickup transfers created under the earlier
 * `internalCostOverride` scheme stored the pickup value as a cost only. That
 * value is repurposed as `internalRevenue` (same currency) so the booking-side
 * deduction is properly credited as revenue to the Car/Transfers side.
 * Idempotent — records already carrying `internalRevenue` (or with no
 * `internalCostOverride`) are left untouched.
 */
function migratePickupInternalRevenue(): void {
  const rawTransfers = safeRead<Array<Record<string, unknown>>>(KEY_TRANSFERS);
  if (!Array.isArray(rawTransfers)) return;

  const needsMigration = rawTransfers.some(
    (t) =>
      t &&
      typeof t === 'object' &&
      t.origin === 'complimentary_pickup' &&
      typeof t.internalCostOverride === 'number' &&
      Number.isFinite(t.internalCostOverride) &&
      typeof t.internalRevenue !== 'number',
  );
  if (!needsMigration) return;

  let changed = false;
  for (const t of rawTransfers) {
    if (!t || typeof t !== 'object') continue;
    if (t.origin !== 'complimentary_pickup') continue;
    if (typeof t.internalRevenue === 'number' && Number.isFinite(t.internalRevenue)) continue;
    if (typeof t.internalCostOverride !== 'number' || !Number.isFinite(t.internalCostOverride)) {
      continue;
    }
    t.internalRevenue = t.internalCostOverride;
    delete t.internalCostOverride;
    changed = true;
  }
  if (changed) saveTransfers(rawTransfers as unknown as Transfer[]);
}

/**
 * One-time migration: older versions stored operational costs on each transfer
 * (Transfer.operationalCosts). Those costs belong to the car, so on app load
 * they are grouped under a single default Car record and stripped from the
 * transfers. Idempotent — a fixed car id guards against running twice.
 */
function migrateLegacyTransferCosts(): void {
  const rawTransfers = safeRead<Array<Record<string, unknown>>>(KEY_TRANSFERS);
  if (!Array.isArray(rawTransfers)) return;

  const hasCosts = rawTransfers.some((t) => {
    const costs = t?.operationalCosts;
    return Array.isArray(costs) && costs.length > 0;
  });
  if (!hasCosts) return;

  const rawCars = safeRead<Array<Record<string, unknown>>>(KEY_CARS);
  const cars = Array.isArray(rawCars) ? rawCars : [];

  if (
    !cars.some(
      (c) => c?._id === LEGACY_CAR_ID || c?.id === LEGACY_CAR_ID,
    )
  ) {
    const costs: OperationalCost[] = [];
    let sample: Record<string, unknown> | undefined;
    for (const t of rawTransfers) {
      const arr = t?.operationalCosts;
      if (Array.isArray(arr)) {
        for (const raw of arr) {
          const cost = normalizeCosts([raw])[0];
          if (cost) costs.push(cost);
        }
      }
      if (!sample && typeof t?.carType === 'string' && t.carType) sample = t;
    }
    const now = new Date().toISOString();
    const car: Car = {
      _id: LEGACY_CAR_ID,
      carType:
        typeof sample?.carType === 'string' && sample.carType ? sample.carType : 'Default Car',
      driverName:
        typeof sample?.driverName === 'string' && sample.driverName
          ? sample.driverName
          : undefined,
      operationalCosts: costs,
      createdAt: now,
    };
    cars.push(car as unknown as Record<string, unknown>);
    saveCars(cars as unknown as Car[]);
  }

  const stripped = rawTransfers.map((t) => {
    const copy = { ...t };
    delete copy.operationalCosts;
    return copy;
  });
  saveTransfers(stripped as unknown as Transfer[]);
}

/**
 * One-time migration: transfers created before the Cars feature stored only a
 * free-text `carType` with no `carId`. On app load every such transfer is
 * linked to a real Car record: one Car is auto-created per distinct legacy
 * car-type value (reusing the legacy-cost car when it matches), and transfers
 * with neither field are attached to a catch-all "Unassigned" car. The original
 * free-text value is preserved on Transfer.carType and Car.carType, so nothing
 * is lost. Idempotent — once a transfer has a carId it is never re-linked.
 */
function migrateLegacyTransferCarLinks(): void {
  const rawTransfers = safeRead<Array<Record<string, unknown>>>(KEY_TRANSFERS);
  if (!Array.isArray(rawTransfers)) return;

  const unlinked = rawTransfers.filter(
    (t) => !!t && typeof t === 'object' && !(typeof t.carId === 'string' && t.carId),
  );
  if (unlinked.length === 0) return;

  const rawCars = safeRead<Array<Record<string, unknown>>>(KEY_CARS);
  const cars = Array.isArray(rawCars) ? rawCars : [];
  const now = new Date().toISOString();

  const byType = new Map<string, string>();
  for (const c of cars) {
    const carId =
      c && typeof c._id === 'string' && c._id
        ? c._id
        : c && typeof c.id === 'string' && c.id
          ? c.id
          : '';
    if (carId && typeof c.carType === 'string' && c.carType) {
      byType.set(c.carType.trim().toLowerCase(), carId);
    }
  }

  const findOrCreateCar = (carType: string): string => {
    const key = carType.trim().toLowerCase();
    const existingId = byType.get(key);
    if (existingId) return existingId;
    const car: Record<string, unknown> = {
      _id: generateObjectId(),
      carType: carType.trim(),
      operationalCosts: [],
      notes:
        carType.trim() === UNASSIGNED_CAR_TYPE
          ? 'Created automatically for legacy transfers without a car'
          : 'Created automatically from legacy transfers',
      createdAt: now,
    };
    cars.push(car);
    byType.set(key, car._id as string);
    return car._id as string;
  };

  let changed = false;
  for (const t of unlinked) {
    if (!t || typeof t !== 'object') continue;
    const legacyType =
      t && typeof t.carType === 'string' && t.carType.trim() ? t.carType.trim() : '';
    const carType = legacyType || UNASSIGNED_CAR_TYPE;
    t.carId = findOrCreateCar(carType);
    if (!legacyType) t.carType = UNASSIGNED_CAR_TYPE;
    changed = true;
  }

  if (changed) {
    saveCars(cars as unknown as Car[]);
    saveTransfers(rawTransfers as unknown as Transfer[]);
  }
}

export function loadCars(): Car[] {
  migrateLegacyTransferCosts();
  migrateLegacyTransferCarLinks();
  const raw = safeRead<Car[]>(KEY_CARS);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (c) =>
        c &&
        typeof c === 'object' &&
        hasIdentifier(c as unknown as Record<string, unknown>) &&
        typeof c.carType === 'string',
    )
    .map((c) => normalizeCar(c));
}

export function saveCars(cars: Car[]): void {
  safeWrite(KEY_CARS, cars);
}

export function loadTransfers(): Transfer[] {
  migrateLegacyTransferCosts();
  migrateLegacyTransferCarLinks();
  migratePickupInternalRevenue();
  const raw = safeRead<Transfer[]>(KEY_TRANSFERS);
  if (!Array.isArray(raw)) return [];
  const list = raw
    .filter(
      (t) =>
        t &&
        typeof t === 'object' &&
        hasIdentifier(t as unknown as Record<string, unknown>) &&
        typeof t.clientName === 'string' &&
        typeof t.from === 'string' &&
        typeof t.to === 'string',
    )
    .map((t) => normalizeTransfer(t));
  const changed = migrateReferenceNumbers<Transfer>(
    list,
    'transfer',
    (t) => t.transferNumber,
    (t, number) => {
      t.transferNumber = number;
    },
  );
  if (changed) saveTransfers(list);
  return list;
}

export function saveTransfers(transfers: Transfer[]): void {
  safeWrite(KEY_TRANSFERS, transfers);
}

export function loadProviders(): ExcursionProvider[] {
  const raw = safeRead<ExcursionProvider[]>(KEY_PROVIDERS);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (p) =>
        p &&
        typeof p === 'object' &&
        hasIdentifier(p as unknown as Record<string, unknown>) &&
        typeof p.providerName === 'string',
    )
    .map((p) => normalizeProvider(p));
}

export function saveProviders(providers: ExcursionProvider[]): void {
  safeWrite(KEY_PROVIDERS, providers);
}

export function loadExcursions(): Excursion[] {
  const raw = safeRead<Excursion[]>(KEY_EXCURSIONS);
  if (!Array.isArray(raw)) return [];
  const list = raw
    .filter(
      (e) =>
        e &&
        typeof e === 'object' &&
        hasIdentifier(e as unknown as Record<string, unknown>) &&
        typeof e.clientName === 'string' &&
        typeof e.tripType === 'string' &&
        typeof e.tripDate === 'string',
    )
    .map((e) => normalizeExcursion(e));
  const changed = migrateReferenceNumbers<Excursion>(
    list,
    'excursion',
    (e) => e.excursionNumber,
    (e, number) => {
      e.excursionNumber = number;
    },
  );
  if (changed) saveExcursions(list);
  return list;
}

export function saveExcursions(excursions: Excursion[]): void {
  safeWrite(KEY_EXCURSIONS, excursions);
}

export function loadAirlines(): Airline[] {
  const raw = safeRead<Airline[]>(KEY_AIRLINES);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (a) =>
        a &&
        typeof a === 'object' &&
        hasIdentifier(a as unknown as Record<string, unknown>) &&
        typeof a.airlineName === 'string',
    )
    .map((a) => normalizeAirline(a));
}

export function saveAirlines(airlines: Airline[]): void {
  safeWrite(KEY_AIRLINES, airlines);
}

export function loadFlights(): Flight[] {
  const raw = safeRead<Flight[]>(KEY_FLIGHTS);
  if (!Array.isArray(raw)) return [];
  const list = raw
    .filter(
      (f) =>
        f &&
        typeof f === 'object' &&
        hasIdentifier(f as unknown as Record<string, unknown>) &&
        typeof f.clientName === 'string' &&
        typeof f.from === 'string' &&
        typeof f.to === 'string' &&
        typeof f.departureDate === 'string',
    )
    .map((f) => normalizeFlight(f));
  const changed = migrateReferenceNumbers<Flight>(
    list,
    'flight',
    (f) => f.flightNumber,
    (f, number) => {
      f.flightNumber = number;
    },
  );
  if (changed) saveFlights(list);
  return list;
}

export function saveFlights(flights: Flight[]): void {
  safeWrite(KEY_FLIGHTS, flights);
}

/**
 * Every live user-facing reference number in the agency, across all four
 * service kinds (bookings, transfers, excursions, flights). Used when
 * generating a new number so it stays unique per agency — a transfer number
 * never reuses a booking number, and so on.
 */
export function loadServiceReferenceNumbers(): string[] {
  return [
    ...loadBookings().map((b) => b.bookingNumber),
    ...loadTransfers().map((t) => t.transferNumber),
    ...loadExcursions().map((e) => e.excursionNumber),
    ...loadFlights().map((f) => f.flightNumber),
  ].filter((n): n is string => !!n);
}

export function loadInquiries(): Inquiry[] {
  const raw = safeRead<Inquiry[]>(KEY_INQUIRIES);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (q) =>
        q &&
        typeof q === 'object' &&
        hasIdentifier(q as unknown as Record<string, unknown>) &&
        typeof q.clientName === 'string',
    )
    .map((q) => normalizeInquiry(q));
}

export function saveInquiries(inquiries: Inquiry[]): void {
  safeWrite(KEY_INQUIRIES, inquiries);
}

export function loadHotels(): Hotel[] {
  const raw = safeRead<Hotel[]>(KEY_HOTELS);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (h) =>
        h &&
        typeof h === 'object' &&
        hasIdentifier(h as unknown as Record<string, unknown>) &&
        typeof h.hotelName === 'string',
    )
    .map((h) => normalizeHotel(h));
}

export function saveHotels(hotels: Hotel[]): void {
  safeWrite(KEY_HOTELS, hotels);
}

/* ------------------------------------------------------------------ *
 * Tourist cities collection.                                          *
 * ------------------------------------------------------------------ */

export function normalizeCity(c: TouristCity): TouristCity {
  const now = new Date().toISOString();
  const doc = { ...normalizeDocId(c), nameAr: c.nameAr?.trim() || undefined };
  doc.updatedAt = now;
  return fixCityArabicName({
    ...doc,
    nameEn: doc.nameEn.trim(),
  });
}

/**
 * Loads the user-managed tourist city list. A fresh install (or a wiped
 * list) falls back to the seeded Egyptian tourist cities so the hotel
 * "City / area" dropdown is never empty.
 */
export function loadCities(): TouristCity[] {
  const raw = safeRead<TouristCity[]>(KEY_CITIES);
  if (!Array.isArray(raw)) return defaultEgyptCities();
  if (raw.length === 0) return defaultEgyptCities();
  return raw
    .filter(
      (c) =>
        c &&
        typeof c === 'object' &&
        hasIdentifier(c as unknown as Record<string, unknown>) &&
        typeof c.nameEn === 'string',
    )
    .map((c) => normalizeCity(c));
}

export function saveCities(cities: TouristCity[]): void {
  safeWrite(KEY_CITIES, cities);
}

/* ------------------------------------------------------------------ *
 * Employees collection.                                               *
 * ------------------------------------------------------------------ */

export function loadEmployees(): Employee[] {
  const raw = safeRead<Employee[]>(KEY_EMPLOYEES);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (e) =>
        e &&
        typeof e === 'object' &&
        hasIdentifier(e as unknown as Record<string, unknown>) &&
        typeof e.fullName === 'string',
    )
    .map((e) => normalizeEmployee(e));
}

export function saveEmployees(employees: Employee[]): void {
  safeWrite(KEY_EMPLOYEES, employees);
}

/* ------------------------------------------------------------------ *
 * Clients collection + migration.                                     *
 * ------------------------------------------------------------------ */

type AnyServiceRecord = Record<string, unknown>;

/**
 * Groups raw service records into Client documents and links every record to
 * its Client via `clientId`, keeping the denormalized `clientName`/`clientPhone`
 * cache fields intact.
 *
 * Idempotent: records that already carry a valid `clientId` are skipped, and
 * Client documents are created with deterministic ObjectId-compatible ids
 * derived from their phone/name key, so re-running (or running this same logic
 * on the server) never duplicates clients. Legacy records are grouped by the
 * same phone/name matching used by the Client Statement/Profile features.
 */
function migrateClients(): void {
  const rawBookings = safeRead<Array<AnyServiceRecord>>(KEY_BOOKINGS);
  const rawTransfers = safeRead<Array<AnyServiceRecord>>(KEY_TRANSFERS);
  const rawExcursions = safeRead<Array<AnyServiceRecord>>(KEY_EXCURSIONS);
  const rawFlights = safeRead<Array<AnyServiceRecord>>(KEY_FLIGHTS);
  const all = [
    ...(Array.isArray(rawBookings) ? rawBookings : []),
    ...(Array.isArray(rawTransfers) ? rawTransfers : []),
    ...(Array.isArray(rawExcursions) ? rawExcursions : []),
    ...(Array.isArray(rawFlights) ? rawFlights : []),
  ];
  if (all.length === 0) return;

  const rawClients = safeRead<Array<AnyServiceRecord>>(KEY_CLIENTS);
  const clients: Client[] = Array.isArray(rawClients)
    ? rawClients.map((c) => normalizeClient(c as unknown as Client))
    : [];
  const byId = new Map<string, Client>();
  const byKey = new Map<string, Client>();
  for (const c of clients) {
    byId.set(c._id, c);
    byKey.set(clientMatchKey(c._id, c.fullName, c.phone), c);
  }

  const ensureClient = (record: AnyServiceRecord): string => {
    const name =
      typeof record.clientName === 'string' && record.clientName.trim()
        ? record.clientName.trim()
        : '';
    const phone =
      typeof record.clientPhone === 'string' && record.clientPhone.trim()
        ? record.clientPhone.trim()
        : undefined;
    const nationality =
      typeof record.clientNationality === 'string' && record.clientNationality.trim()
        ? record.clientNationality.trim()
        : undefined;
    const companionName =
      typeof record.companionName === 'string' && record.companionName.trim()
        ? record.companionName.trim()
        : undefined;
    const companionNationality =
      typeof record.companionNationality === 'string' && record.companionNationality.trim()
        ? record.companionNationality.trim()
        : undefined;

    // Record already carries a stable client reference: reuse it.
    if (typeof record.clientId === 'string' && record.clientId) {
      const existing = byId.get(record.clientId);
      if (existing) return existing._id;
      // Referenced client is missing (e.g. record created on another device):
      // re-create it from the record's cached identity.
      const created: Client = normalizeClient({
        _id: record.clientId,
        fullName: name || 'Unnamed',
        phone,
        nationality,
        companionName,
        companionNationality,
        createdAt: new Date().toISOString(),
      });
      clients.push(created);
      byId.set(created._id, created);
      byKey.set(clientMatchKey(created._id, created.fullName, created.phone), created);
      return created._id;
    }

    // Legacy record: group by phone (primary) then name, matching the Client
    // Statement/Profile behavior, and reuse an existing matching Client.
    const key = clientMatchKey(undefined, name, phone);
    const existing = key ? byKey.get(key) : undefined;
    if (existing) {
      // Keep the best-known identity values on the canonical document.
      if (!existing.phone && phone) existing.phone = phone;
      if (!existing.nationality && nationality) existing.nationality = nationality;
      if (!existing.companionName && companionName) existing.companionName = companionName;
      if (!existing.companionNationality && companionNationality) {
        existing.companionNationality = companionNationality;
      }
      return existing._id;
    }

    const created: Client = normalizeClient({
      _id: toObjectId(`client:${key}`),
      fullName: name || 'Unnamed',
      phone,
      nationality,
      companionName,
      companionNationality,
      createdAt: new Date().toISOString(),
    });
    clients.push(created);
    byId.set(created._id, created);
    byKey.set(key, created);
    return created._id;
  };

  let changed = false;
  for (const record of all) {
    if (!record || typeof record !== 'object') continue;
    if (!(typeof record.clientId === 'string' && isObjectId(record.clientId))) {
      record.clientId = ensureClient(record);
      changed = true;
    }
  }
  // Even when every record already had a clientId, make sure the client list
  // covers any client a record references (idempotent guard).
  for (const record of all) {
    if (!record || typeof record !== 'object') continue;
    if (typeof record.clientId === 'string' && !byId.has(record.clientId)) {
      ensureClient(record);
      changed = true;
    }
  }

  if (changed) {
    saveClients(clients);
    if (Array.isArray(rawBookings)) saveBookings(rawBookings as unknown as Booking[]);
    if (Array.isArray(rawTransfers)) saveTransfers(rawTransfers as unknown as Transfer[]);
    if (Array.isArray(rawExcursions)) saveExcursions(rawExcursions as unknown as Excursion[]);
    if (Array.isArray(rawFlights)) saveFlights(rawFlights as unknown as Flight[]);
  }
}

/** Runs the client migration exactly once per session. */
let clientsMigrated = false;
function ensureClientsMigrated(): void {
  if (clientsMigrated) return;
  clientsMigrated = true;
  migrateClients();
}

export function loadClients(): Client[] {
  ensureClientsMigrated();
  const raw = safeRead<Client[]>(KEY_CLIENTS);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (c) =>
        c &&
        typeof c === 'object' &&
        (typeof c._id === 'string' || (c as unknown as Record<string, unknown>).id === 'string' as never) &&
        typeof c.fullName === 'string',
    )
    .map((c) => normalizeClient(c));
}

export function saveClients(clients: Client[]): void {
  safeWrite(KEY_CLIENTS, clients);
}

/** Resolves a client's current display name by id (used by list views). */
export function clientNameById(clients: Client[], clientId: string | undefined): string {
  if (!clientId) return '';
  const c = clients.find((x) => x._id === clientId);
  return c?.fullName ?? '';
}

export function loadSettings<T>(): T | null {
  return safeRead<T>(KEY_SETTINGS);
}

export function saveSettings<T>(settings: T): void {
  safeWrite(KEY_SETTINGS, settings);
}

export function loadRatesState<T>(): T | null {
  return safeRead<T>(KEY_RATES);
}

export function saveRatesState<T>(state: T): void {
  safeWrite(KEY_RATES, state);
}

export interface SavedValues {
  clientNames: string[];
  hotelNames: string[];
  employeeNames: string[];
  driverNames: string[];
  carModels: string[];
  tripTypes: string[];
  bookingSources: string[];
  fromLocations: string[];
  toLocations: string[];
}

const SAVED_VALUE_CATEGORIES = [
  'clientNames',
  'hotelNames',
  'employeeNames',
  'driverNames',
  'carModels',
  'tripTypes',
  'bookingSources',
  'fromLocations',
  'toLocations',
] as const;

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 100);
}

export function loadSavedValues(): SavedValues {
  const raw = safeRead<Partial<SavedValues>>(KEY_SAVED_VALUES);
  const result = {} as SavedValues;
  for (const category of SAVED_VALUE_CATEGORIES) {
    result[category] = stringList(raw?.[category]);
  }
  return result;
}

export function saveSavedValues(state: SavedValues): void {
  safeWrite(KEY_SAVED_VALUES, state);
}

/* ------------------------------------------------------------------ *
 * Reusable roles / positions collection.                              *
 * ------------------------------------------------------------------ */

/** Loads the persisted reusable position/role list (custom + presets). */
export function loadRoles(): string[] {
  const raw = safeRead<string[]>(KEY_ROLES);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is string => typeof r === 'string')
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 100);
}

export function saveRoles(roles: string[]): void {
  safeWrite(KEY_ROLES, roles);
}

export interface MessagesData {
  templates: MessageTemplate[];
  log: MessageLogEntry[];
}

function templateList(value: unknown): MessageTemplate[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (t): t is MessageTemplate =>
      !!t &&
      typeof t === 'object' &&
      typeof (t as MessageTemplate).id === 'string' &&
      typeof (t as MessageTemplate).name === 'string' &&
      typeof (t as MessageTemplate).message === 'string',
  );
}

function logList(value: unknown): MessageLogEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (e): e is MessageLogEntry =>
      !!e &&
      typeof e === 'object' &&
      typeof (e as MessageLogEntry).id === 'string' &&
      typeof (e as MessageLogEntry).clientName === 'string' &&
      typeof (e as MessageLogEntry).phone === 'string',
  );
}

/** Returns null when nothing has been persisted yet (so fresh installs seed defaults). */
export function loadMessages(): MessagesData | null {
  const raw = safeRead<Partial<MessagesData>>(KEY_MESSAGES);
  if (!raw) return null;
  return {
    templates: templateList(raw.templates),
    log: logList(raw.log),
  };
}

export function saveMessages(state: MessagesData): void {
  safeWrite(KEY_MESSAGES, state);
}

export function loadSidebarCollapsed(): boolean {
  return safeRead<unknown>(KEY_SIDEBAR_COLLAPSED) === true;
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  safeWrite(KEY_SIDEBAR_COLLAPSED, collapsed);
}

function safeRead<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function loadEmailTemplates(): EmailTemplate[] {
  const raw = safeRead<EmailTemplate[]>(KEY_EMAIL_TEMPLATES);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e) =>
      e &&
      typeof e === 'object' &&
      hasIdentifier(e as unknown as Record<string, unknown>) &&
      typeof e.name === 'string',
  );
}

export function saveEmailTemplates(templates: EmailTemplate[]): void {
  safeWrite(KEY_EMAIL_TEMPLATES, templates);
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode / quota); fail silently.
  }
}

export { normalizeClientName, normalizePhoneKey };
