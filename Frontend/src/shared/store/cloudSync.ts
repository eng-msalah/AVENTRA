import type { AppDispatch, AppStore } from '@/shared/store/store';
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
  Inquiry,
  MessageTemplate,
  TouristCity,
  Transfer,
} from '@/shared/types';
import type { SettingsState } from '@/features/settings/settingsSlice';
import type { SavedValuesState } from '@/features/savedValues/savedValuesSlice';
import { API_URL, CLOUD_TIMEOUT_MS, DELTA_SYNC } from '@/shared/config';
import { apiFetch } from '@/shared/api/client';
import {
  normalizeAirline,
  normalizeBooking,
  normalizeCar,
  normalizeCity,
  normalizeClient,
  normalizeExcursion,
  normalizeFlight,
  normalizeEmployee,
  normalizeHotel,
  normalizeInquiry,
  normalizeProvider,
  normalizeTransfer,
  normalizeEmailTemplate,
} from '@/shared/utils/storage';
import {
  hydrateBookings,
  updateBooking,
} from '@/features/bookings/bookingsSlice';
import { hydrateTransfers, updateTransfer } from '@/features/transfers/transfersSlice';
import { hydrateCars } from '@/features/cars/carsSlice';
import { hydrateProviders } from '@/features/providers/providersSlice';
import { hydrateExcursions, updateExcursion } from '@/features/excursions/excursionsSlice';
import { hydrateAirlines } from '@/features/airlines/airlinesSlice';
import { hydrateFlights, updateFlight } from '@/features/flights/flightsSlice';
import { hydrateInquiries } from '@/features/inquiries/inquiriesSlice';
import { hydrateClients } from '@/features/clients/clientsSlice';
import { hydrateHotels } from '@/features/hotels/hotelsSlice';
import { hydrateEmployees } from '@/features/employees/employeesSlice';
import { hydrateSettings } from '@/features/settings/settingsSlice';
import {
  createInitialSavedValuesState,
  hydrateSavedValues,
} from '@/features/savedValues/savedValuesSlice';
import { hydrateMessageTemplates } from '@/features/messages/messagesSlice';
import { hydrateCities } from '@/features/cities/citiesSlice';
import { hydrateEmailTemplates } from '@/features/emailTemplates/emailTemplatesSlice';
import { hydrateRoles } from '@/features/roles/rolesSlice';
import {
  syncHydrating,
  syncLoading,
  syncSaving,
  syncSaved,
  syncOffline,
  syncError,
  syncConflict,
  clearConflict,
  type SyncConflict,
} from '@/features/sync/syncSlice';

const LAST_SEEN_KEY = 'silvertours.cloudLastSeen.v1';
const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 30000;
/** Min spacing between WS-triggered re-hydrations (per tab). */
const REFRESH_MIN_INTERVAL_MS = 3000;

export interface CloudPayload {
  bookings: Booking[];
  transfers: Transfer[];
  cars: Car[];
  providers: ExcursionProvider[];
  excursions: Excursion[];
  airlines: Airline[];
  flights: Flight[];
  inquiries: Inquiry[];
  clients: Client[];
  hotels: Hotel[];
  employees: Employee[];
  settings: SettingsState;
  savedValues: SavedValuesState;
  messageTemplates: MessageTemplate[];
  cities: TouristCity[];
  emailTemplates: EmailTemplate[];
  roles: string[];
}

/**
 * A single snapshot collection (ARCH-006) â€” exactly the keys of the whole-state
 * payload, so "slice" and "payload key" stay in lockstep.
 */
type SliceKey = keyof CloudPayload;

/** Every slice, in the legacy payload order (drives full-snapshot pushes). */
const SLICE_KEYS: SliceKey[] = [
  'bookings',
  'transfers',
  'cars',
  'providers',
  'excursions',
  'airlines',
  'flights',
  'inquiries',
  'clients',
  'hotels',
  'employees',
  'settings',
  'savedValues',
  'messageTemplates',
  'cities',
  'emailTemplates',
  'roles',
];

/** The store shape (ARCH-006 slice readers). */
type RootState = ReturnType<AppStore['getState']>;

/** Reads one snapshot slice out of the store. */
function sliceValue(state: RootState, key: SliceKey): unknown {
  switch (key) {
    case 'bookings':
      return state.bookings.bookings;
    case 'transfers':
      return state.transfers.transfers;
    case 'cars':
      return state.cars.cars;
    case 'providers':
      return state.providers.providers;
    case 'excursions':
      return state.excursions.excursions;
    case 'airlines':
      return state.airlines.airlines;
    case 'flights':
      return state.flights.flights;
    case 'inquiries':
      return state.inquiries.inquiries;
    case 'clients':
      return state.clients.clients;
    case 'hotels':
      return state.hotels.hotels;
    case 'employees':
      return state.employees.employees;
    case 'settings':
      return state.settings;
    case 'savedValues':
      return state.savedValues;
    case 'messageTemplates':
      return state.messages.templates;
    case 'cities':
      return state.cities.cities;
    case 'emailTemplates':
      return state.emailTemplates.emailTemplates;
    case 'roles':
      return state.roles.roles;
  }
}

/** Canonical JSON for one slice (change detection, ARCH-006). */
function sliceJson(state: RootState, key: SliceKey): string {
  return JSON.stringify(sliceValue(state, key));
}

interface CloudGetResponse {
  ok: boolean;
  updatedAt?: string | null;
  error?: string;
  authRequired?: boolean;
  data?: CloudPayload;
}

interface CloudPostResponse {
  ok: boolean;
  updatedAt?: string | null;
  conflict?: boolean;
  serverUpdatedAt?: string | null;
  authRequired?: boolean;
  error?: string;
  /** Server-authoritative reference numbers: slice -> { recordId: newNumber }. */
  renumbered?: RenumberedMap;
  /** BOOKING-002: records rejected because a newer version exists elsewhere. */
  conflicts?: SyncConflict[];
  /** BOOKING-002: records this push explicitly overwrote (never silent). */
  overwritten?: SyncConflict[];
  /** BOOKING-002: records that would have been deleted but are newer than base. */
  protectedDeletes?: number;
}

export interface RenumberedMap {
  bookings?: Record<string, string>;
  transfers?: Record<string, string>;
  excursions?: Record<string, string>;
  flights?: Record<string, string>;
}

let storeRef: AppStore | null = null;
let lastSeenServerAt: string | null = loadLastSeen();

/**
 * True only for authenticated sessions that belong to a tenant. Platform
 * superadmins have no `companyId`, and every `/api/state` operation is
 * tenant-scoped (the server rejects their pushes with 403), so all cloud-sync
 * entry points must skip them before issuing a request.
 */
function hasTenantScope(store: AppStore): boolean {
  const auth = store.getState().auth;
  return auth?.status === 'authenticated' && Boolean(auth.user?.companyId);
}
/**
 * ARCH-006: the last server-acknowledged JSON for each slice. A delta push
 * carries only the slices whose current value differs from this map.
 */
const lastPushedSlices = new Map<SliceKey, string>();
let pendingSave = false;
let saveInFlight = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let hydrateRetryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = RETRY_BASE_MS;
let initialHydrateDone = false;
let hydrateStarted = false;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let lastRefreshAt = 0;
/**
 * Slices advertised by `state_updated` pings that arrived while a refresh was
 * throttled (ARCH-006). Merged so a burst of pings never drops a collection;
 * `pendingRefreshFull` forces a full snapshot when any ping omitted its
 * descriptor (legacy server / non-delta).
 */
let pendingRefreshSlices: Set<SliceKey> | null = null;
let pendingRefreshFull = false;

/** Invoked when the backend reports a missing/expired session (401-equivalent). */
let authRequiredHandler: (() => void) | null = null;

export function setAuthRequiredHandler(handler: (() => void) | null): void {
  authRequiredHandler = handler;
}

function loadLastSeen(): string | null {
  try {
    const raw = window.localStorage.getItem(LAST_SEEN_KEY);
    return raw ? (JSON.parse(raw) as string) : null;
  } catch {
    return null;
  }
}

function persistLastSeen(value: string | null): void {
  try {
    if (value) window.localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(LAST_SEEN_KEY);
  } catch {
    // storage unavailable; non-fatal
  }
}

/**
 * Builds the push payload for the given slices (default: every slice, i.e. the
 * legacy full snapshot). Only the requested keys appear in the result, so a
 * delta push carries nothing but the collections that actually changed.
 */
function buildPayload(keys: SliceKey[] = SLICE_KEYS): Partial<CloudPayload> {
  if (!storeRef) return {};
  const state = storeRef.getState();
  const payload: Partial<CloudPayload> = {};
  const record = payload as unknown as Record<string, unknown>;
  for (const key of keys) {
    record[key] = sliceValue(state, key);
  }
  return payload;
}

/** Slices whose current value differs from the last acknowledged snapshot. */
function changedSliceKeys(): SliceKey[] {
  if (!storeRef) return [];
  const state = storeRef.getState();
  return SLICE_KEYS.filter((key) => sliceJson(state, key) !== lastPushedSlices.get(key));
}

/** Remembers the current value of the given slices as server-acknowledged. */
function markPushed(keys: SliceKey[]): void {
  if (!storeRef) return;
  const state = storeRef.getState();
  for (const key of keys) lastPushedSlices.set(key, sliceJson(state, key));
}

/** Remembers every slice as acknowledged (full bootstrap / migration). */
function markAllPushed(): void {
  markPushed(SLICE_KEYS);
}

/**
 * Which slices this push should carry (ARCH-006). Delta mode sends only the
 * changed collections; the legacy mode keeps the full-snapshot wire format so
 * turning the flag off restores the previous behaviour exactly.
 */
function keysToSend(): SliceKey[] {
  const changed = changedSliceKeys();
  if (changed.length === 0) return [];
  return DELTA_SYNC ? changed : SLICE_KEYS;
}

/** Snapshot of the slices about to be sent (changed-during-flight detection). */
function captureSliceJson(keys: SliceKey[]): Map<SliceKey, string> {
  const map = new Map<SliceKey, string>();
  if (!storeRef) return map;
  const state = storeRef.getState();
  for (const key of keys) map.set(key, sliceJson(state, key));
  return map;
}

/** True when any slice moved vs. what the last push acknowledged. */
function changedSinceSent(sent: Map<SliceKey, string>): boolean {
  if (!storeRef) return false;
  const state = storeRef.getState();
  return SLICE_KEYS.some((key) => {
    const expected = sent.has(key) ? sent.get(key) : lastPushedSlices.get(key);
    return sliceJson(state, key) !== expected;
  });
}

/** Filters a ping's slice list to known snapshot keys (ARCH-006). */
function normalizeSlices(slices: unknown): SliceKey[] | null {
  if (!Array.isArray(slices) || slices.length === 0) return null;
  const known = new Set<string>(SLICE_KEYS);
  const out = slices.filter((s): s is SliceKey => known.has(String(s)));
  return out.length > 0 ? out : null;
}

function isPayloadEmpty(p: CloudPayload): boolean {
  return (
    p.bookings.length === 0 &&
    p.transfers.length === 0 &&
    p.cars.length === 0 &&
    (!Array.isArray(p.providers) || p.providers.length === 0) &&
    (!Array.isArray(p.excursions) || p.excursions.length === 0) &&
    (!Array.isArray(p.airlines) || p.airlines.length === 0) &&
    (!Array.isArray(p.flights) || p.flights.length === 0) &&
    (!Array.isArray(p.inquiries) || p.inquiries.length === 0) &&
    (!Array.isArray(p.clients) || p.clients.length === 0) &&
    (!Array.isArray(p.hotels) || p.hotels.length === 0) &&
    (!Array.isArray(p.employees) || p.employees.length === 0) &&
    (!p.settings ||
      (Array.isArray(p.settings.customCurrencies) &&
        p.settings.customCurrencies.length === 0)) &&
    p.savedValues.clientNames.length === 0 &&
    p.savedValues.hotelNames.length === 0 &&
    p.savedValues.employeeNames.length === 0 &&
    p.savedValues.driverNames.length === 0 &&
    p.savedValues.carModels.length === 0 &&
    (!Array.isArray(p.savedValues.tripTypes) || p.savedValues.tripTypes.length === 0) &&
    (!Array.isArray(p.messageTemplates) || p.messageTemplates.length === 0) &&
    (!Array.isArray(p.cities) || p.cities.length === 0) &&
    (!Array.isArray(p.emailTemplates) || p.emailTemplates.length === 0) &&
    (!Array.isArray(p.roles) || p.roles.length === 0)
  );
}

function hasLocalData(): boolean {
  const s = storeRef!.getState();
  return (
    s.bookings.bookings.length > 0 ||
    s.transfers.transfers.length > 0 ||
    s.cars.cars.length > 0 ||
    s.providers.providers.length > 0 ||
    s.excursions.excursions.length > 0 ||
    s.airlines.airlines.length > 0 ||
    s.flights.flights.length > 0 ||
    s.inquiries.inquiries.length > 0 ||
    s.clients.clients.length > 0 ||
    s.hotels.hotels.length > 0 ||
    s.employees.employees.length > 0 ||
    s.savedValues.clientNames.length > 0 ||
    s.savedValues.hotelNames.length > 0 ||
    s.savedValues.employeeNames.length > 0 ||
    s.savedValues.driverNames.length > 0 ||
    s.savedValues.carModels.length > 0 ||
    s.savedValues.tripTypes.length > 0 ||
    s.messages.templates.length > 0 ||
    s.cities.cities.length > 0 ||
    s.emailTemplates.emailTemplates.length > 0 ||
    s.roles.roles.length > 0
  );
}

function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = CLOUD_TIMEOUT_MS,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  return apiFetch(url, { ...options, signal: ctrl.signal }).finally(() =>
    clearTimeout(timer),
  );
}

async function getFromCloud(slices?: SliceKey[] | null): Promise<CloudGetResponse> {
  // ARCH-006: ask for only the changed collections. Delta mode is gated here so
  // a flag-off client always pulls the full snapshot, and a slice-less call is
  // the bootstrap/full-fallback path.
  const qs =
    DELTA_SYNC && slices && slices.length > 0
      ? `?slices=${encodeURIComponent(slices.join(','))}`
      : '';
  const res = await fetchWithTimeout(`${API_URL}/state${qs}`, {
    method: 'GET',
  });
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
  return (await res.json()) as CloudGetResponse;
}

async function postToCloud(
  payload: Partial<CloudPayload>,
  lastSeenServerAt: string | null,
  opts: {
    perRecord?: boolean;
    force?: boolean;
    resolve?: Record<string, Record<string, string>> | null;
  } = {},
): Promise<CloudPostResponse> {
  const res = await fetchWithTimeout(`${API_URL}/state`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
    },
    body: JSON.stringify({
      data: payload,
      lastSeenServerAt,
      // BOOKING-002: opt into per-record optimistic concurrency. Stale records
      // are rejected individually instead of clashing on one company token.
      perRecord: opts.perRecord === true,
      // Legacy escape hatch (ignored by the per-record path). Kept only for the
      // first-run migration push below.
      force: opts.force === true,
      // Explicit, non-silent overwrite of specific conflicted records: an
      // echoed server version the user chose to replace.
      resolve: opts.resolve || undefined,
      // This client always pushes the authoritative full tenant state, so it is
      // the one caller allowed to delete server-side records that are absent
      // from the payload. Without this explicit confirmation the server treats
      // the push as an upsert-only merge and never removes anything
      // (BOOKING-001).
      allowDelete: true,
    }),
  });
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
  return (await res.json()) as CloudPostResponse;
}

function dispatch(store: AppStore, action: Parameters<AppDispatch>[0]): void {
  store.dispatch(action);
}

/**
 * Adopts server-authoritative reference numbers after a state push. The server
 * reassigns any number that collided across devices and reports the changes;
 * patching the local slices keeps this device's display + counters converged
 * with the DB (and lets the next push be a no-op).
 */
function applyRenumbered(renumbered: RenumberedMap | undefined): void {
  if (!renumbered || typeof renumbered !== 'object') return;
  if (!storeRef) return;
  const apply = (
    slice: keyof RenumberedMap,
    id: string,
    number: string,
    field: 'bookingNumber' | 'transferNumber' | 'excursionNumber' | 'flightNumber',
    action: (rec: any) => void,
  ): void => {
    const store = storeRef!;
    const state = store.getState();
    const list =
      slice === 'bookings'
        ? state.bookings.bookings
        : slice === 'transfers'
          ? state.transfers.transfers
          : slice === 'excursions'
            ? state.excursions.excursions
            : state.flights.flights;
    const rec = list.find((r) => r && r._id === id);
    if (rec) action({ ...rec, [field]: number });
  };

  for (const sliceKey of Object.keys(renumbered) as (keyof RenumberedMap)[]) {
    const map = renumbered[sliceKey];
    if (!map || typeof map !== 'object') continue;
    for (const [id, number] of Object.entries(map)) {
      switch (sliceKey) {
        case 'bookings':
          apply('bookings', id, number, 'bookingNumber', updateBooking);
          break;
        case 'transfers':
          apply('transfers', id, number, 'transferNumber', updateTransfer);
          break;
        case 'excursions':
          apply('excursions', id, number, 'excursionNumber', updateExcursion);
          break;
        case 'flights':
          apply('flights', id, number, 'flightNumber', updateFlight);
          break;
        default:
          break;
      }
    }
  }
}

export function initCloudSync(store: AppStore): void {
  if (storeRef) return; // already initialized
  storeRef = store;
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  // The first hydration runs once the auth slice reports an authenticated
  // user (after a stored session is restored at boot, or right after a fresh
  // login). Logging out and back in clears the cached data and starts a fresh
  // hydration.
  let wasAuthed = false;
  const checkAuth = () => {
    const authed = store.getState().auth?.status === 'authenticated';
    if (authed === wasAuthed) return;
    wasAuthed = authed;
    if (authed && !hydrateStarted) void hydrateFromCloud();
  };
  store.subscribe(checkAuth);
  checkAuth();
}

async function hydrateFromCloud(slices?: SliceKey[] | null): Promise<void> {
  if (!storeRef) return;
  const store = storeRef;
  // A platform superadmin has no tenant snapshot to adopt or seed. Skipping
  // here prevents both the empty GET and the first-run/local-change POST that
  // used to be rejected with 403 by /api/state.
  if (!hasTenantScope(store)) return;
  if (pendingSave) return; // unsaved local edits â€” flush them before adopting server state
  hydrateStarted = true;
  dispatch(store, syncLoading());
  dispatch(store, syncHydrating({ hydrating: true }));
  try {
    const res = await getFromCloud(slices);
    if (!hasTenantScope(store)) return; // logged out or scope removed mid-flight
    if (res.ok && res.data) {
      lastSeenServerAt = res.updatedAt ?? null;
      persistLastSeen(lastSeenServerAt);

      // First-run migration: a freshly initialized cloud file is empty, but
      // this device may hold existing data in localStorage. Push it up instead
      // of wiping the local copy with an empty server state.
      if (isPayloadEmpty(res.data) && hasLocalData()) {
        const local = buildPayload();
        const pushed = await postToCloud(local, lastSeenServerAt, { force: true });
        applyRenumbered(pushed.renumbered);
        lastSeenServerAt = pushed.updatedAt ?? lastSeenServerAt;
        persistLastSeen(lastSeenServerAt);
        markAllPushed();
        dispatch(store, syncSaved({ updatedAt: pushed.updatedAt }));
        return;
      }

      // ARCH-006: a delta fetch returns only the requested collections. In that
      // case never touch a slice the server did not send (a `?? []` default would
      // wipe it locally); a full fetch keeps the legacy "hydrate everything"
      // behaviour unchanged.
      const delta = Array.isArray(slices) && slices.length > 0;
      const apply = (key: SliceKey): boolean =>
        !delta || Object.prototype.hasOwnProperty.call(res.data, key);

      if (apply('bookings')) {
        dispatch(store, hydrateBookings((res.data.bookings ?? []).map(normalizeBooking)));
      }
      if (apply('transfers')) {
        dispatch(store, hydrateTransfers((res.data.transfers ?? []).map(normalizeTransfer)));
      }
      if (apply('cars')) {
        dispatch(store, hydrateCars((res.data.cars ?? []).map(normalizeCar)));
      }
      if (apply('providers')) {
        dispatch(store, hydrateProviders((res.data.providers ?? []).map(normalizeProvider)));
      }
      if (apply('excursions')) {
        dispatch(store, hydrateExcursions((res.data.excursions ?? []).map(normalizeExcursion)));
      }
      if (apply('airlines')) {
        dispatch(store, hydrateAirlines((res.data.airlines ?? []).map(normalizeAirline)));
      }
      if (apply('flights')) {
        dispatch(store, hydrateFlights((res.data.flights ?? []).map(normalizeFlight)));
      }
      // Inquiries are only adopted when the server actually returns the slice
      // (and even then, an empty array from a legacy server that has not
      // received the local pipeline yet must not wipe it on refresh).
      if (apply('inquiries')) {
        const remoteInquiries = Array.isArray(res.data.inquiries) ? res.data.inquiries : null;
        const localInquiries = store.getState().inquiries.inquiries;
        if (remoteInquiries && (remoteInquiries.length > 0 || localInquiries.length === 0)) {
          dispatch(store, hydrateInquiries(remoteInquiries.map(normalizeInquiry)));
        }
      }
      if (apply('clients') && Array.isArray(res.data.clients)) {
        dispatch(store, hydrateClients(res.data.clients.map(normalizeClient)));
      }
      if (apply('hotels') && Array.isArray(res.data.hotels)) {
        dispatch(store, hydrateHotels(res.data.hotels.map(normalizeHotel)));
      }
      if (apply('employees') && Array.isArray(res.data.employees)) {
        dispatch(store, hydrateEmployees(res.data.employees.map(normalizeEmployee)));
      }
      if (apply('settings') && res.data.settings) {
        dispatch(store, hydrateSettings(res.data.settings));
      }
      if (apply('savedValues')) {
        dispatch(
          store,
          hydrateSavedValues(res.data.savedValues ?? createInitialSavedValuesState()),
        );
      }
      // Only adopt server templates when the server actually has them; an old
      // cloud file that predates the templates field must not wipe the local
      // (seeded) starter templates.
      if (apply('messageTemplates') && Array.isArray(res.data.messageTemplates)) {
        dispatch(store, hydrateMessageTemplates(res.data.messageTemplates));
      }
      if (apply('cities') && Array.isArray(res.data.cities)) {
        dispatch(store, hydrateCities(res.data.cities.map(normalizeCity)));
      }
      if (apply('emailTemplates') && Array.isArray(res.data.emailTemplates)) {
        dispatch(store, hydrateEmailTemplates(res.data.emailTemplates.map(normalizeEmailTemplate)));
      }
      if (apply('roles') && Array.isArray(res.data.roles) && res.data.roles.length > 0) {
        dispatch(store, hydrateRoles(res.data.roles));
      }
      markAllPushed();
      dispatch(store, syncSaved({ updatedAt: res.updatedAt }));
    } else if (res.authRequired) {
      // The session was revoked/expired on the server: sign out locally.
      handleSessionEnd();
    } else {
      dispatch(store, syncError({ message: res.error ?? 'Cloud load failed' }));
      scheduleHydrateRetry();
    }
  } catch (err) {
    dispatch(store, syncOffline());
    scheduleHydrateRetry();
  } finally {
    dispatch(store, syncHydrating({ hydrating: false }));
    initialHydrateDone = true;
  }
}

function handleSessionEnd(): void {
  // Sign-out (local session teardown) is performed by the auth slice via the
  // registered handler.
  if (authRequiredHandler) authRequiredHandler();
}

function scheduleHydrateRetry(): void {
  if (!storeRef) return;
  if (hydrateRetryTimer) return;
  hydrateRetryTimer = setTimeout(() => {
    hydrateRetryTimer = null;
    void hydrateFromCloud();
  }, retryDelay);
  retryDelay = Math.min(RETRY_MAX_MS, retryDelay * 2);
}

function resetRetry(): void {
  retryDelay = RETRY_BASE_MS;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (hydrateRetryTimer) {
    clearTimeout(hydrateRetryTimer);
    hydrateRetryTimer = null;
  }
}

/** Called from the store subscriber (debounced there) after every change. */
export function requestPush(): void {
  if (!storeRef || !initialHydrateDone || !hasTenantScope(storeRef)) return;
  if (saveInFlight) {
    // A save is running; mark that newer changes exist so the finally block
    // pushes them once the current request finishes.
    pendingSave = true;
    return;
  }
  if (pendingSave) return; // retry timer already queued for the latest state
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    const keys = keysToSend();
    if (keys.length === 0) return; // nothing changed on the cloud side
    if (storeRef!.getState().sync.status === 'conflict') return; // waiting on user
    if (!navigator.onLine) {
      pendingSave = true;
      dispatch(storeRef!, syncOffline());
      scheduleRetry();
      return;
    }
    void doSave(keys);
  }, 500);
}

async function doSave(keys: SliceKey[]): Promise<void> {
  if (!storeRef) return;
  const store = storeRef;
  if (!hasTenantScope(store)) return; // session ended or no tenant: never push
  saveInFlight = true;
  dispatch(store, syncSaving());
  const payload = buildPayload(keys);
  const sentSnapshot = captureSliceJson(keys);
  try {
    const res = await postToCloud(payload, lastSeenServerAt, { perRecord: true });
    if (res.ok && res.conflicts && res.conflicts.length > 0) {
      // BOOKING-002: the push partially applied. Adopt the server's new version
      // and surface the rejected records so the user can review/reload or
      // explicitly keep their copy (see resolveConflictKeepMine). The rejected
      // records are NOT marked pushed, so they stay re-pushable once resolved.
      applyRenumbered(res.renumbered);
      lastSeenServerAt = res.updatedAt ?? lastSeenServerAt;
      persistLastSeen(lastSeenServerAt);
      pendingSave = false;
      dispatch(
        store,
        syncConflict({ serverUpdatedAt: res.updatedAt ?? '', conflicts: res.conflicts }),
      );
    } else if (res.ok) {
      applyRenumbered(res.renumbered);
      lastSeenServerAt = res.updatedAt ?? null;
      persistLastSeen(lastSeenServerAt);
      markPushed(keys);
      pendingSave = false;
      resetRetry();
      // This client already holds the authoritative local state it just saved.
      // Ignore the immediate WS echo for this save to avoid refetching full slices.
      pendingRefreshFull = false;
      pendingRefreshSlices = null;
      if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
      }
      lastRefreshAt = Date.now();
      dispatch(store, syncSaved({ updatedAt: res.updatedAt }));
    } else if (res.conflict && res.serverUpdatedAt) {
      lastSeenServerAt = res.serverUpdatedAt;
      persistLastSeen(lastSeenServerAt);
      // The user must resolve this conflict explicitly (reload or keep mine);
      // do not keep auto-retrying the same clashing state.
      pendingSave = false;
      dispatch(
        store,
        syncConflict({ serverUpdatedAt: res.serverUpdatedAt }),
      );
    } else if (res.authRequired) {
      handleSessionEnd();
    } else {
      pendingSave = true;
      dispatch(store, syncError({ message: res.error ?? 'Cloud save failed' }));
    }
  } catch {
    pendingSave = true;
    dispatch(store, syncOffline());
  } finally {
    saveInFlight = false;
    // If the state changed while this request was in flight (or the save
    // failed), push the latest state â€” unless a conflict is now waiting on
    // the user's decision.
    const changedDuringFlight = changedSinceSent(sentSnapshot);
    if (
      (pendingSave || changedDuringFlight) &&
      hasTenantScope(store) &&
      store.getState().sync.status !== 'conflict'
    ) {
      pendingSave = true;
      scheduleRetry();
    }
  }
}

function scheduleRetry(): void {
  if (!storeRef || retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (pendingSave && !saveInFlight && navigator.onLine && hasTenantScope(storeRef!)) {
      const keys = keysToSend();
      if (keys.length > 0) void doSave(keys);
      else pendingSave = false;
    }
  }, retryDelay);
  retryDelay = Math.min(RETRY_MAX_MS, retryDelay * 2);
}

/**
 * Pushes local changes to the cloud immediately instead of waiting for the
 * debounced autosave. Service forms call this right after their Save/Create
 * dispatch so server-side effects (new-service notifications, check-in
 * reminders, WS broadcasts to other clients) fire the moment the user saves.
 */
export function flushPendingPush(): void {
  if (!storeRef || !initialHydrateDone || !hasTenantScope(storeRef)) return;
  const store = storeRef;
  if (store.getState().sync.status === 'conflict') return; // user must decide first
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (saveInFlight) {
    pendingSave = true; // the in-flight save chains the latest state afterwards
    return;
  }
  if (!navigator.onLine) {
    pendingSave = true;
    dispatch(store, syncOffline());
    scheduleRetry();
    return;
  }
  const keys = keysToSend();
  if (keys.length === 0) return; // already saved
  void doSave(keys);
}

function handleOnline(): void {
  resetRetry();
  if (!storeRef || !initialHydrateDone || !hasTenantScope(storeRef)) return;
  const state = storeRef.getState();
  if (state.sync.status === 'conflict') return;
  if (pendingSave && !saveInFlight) {
    const keys = keysToSend();
    if (keys.length > 0) void doSave(keys);
    else pendingSave = false;
  } else if (state.sync.status === 'offline' || state.sync.status === 'error') {
    void hydrateFromCloud();
  }
}

function handleOffline(): void {
  if (storeRef) dispatch(storeRef, syncOffline());
}

/** User clicked "reload" in the conflict banner: adopt server data. */
export function resolveConflictReload(): void {
  if (!storeRef) return;
  dispatch(storeRef, clearConflict());
  void hydrateFromCloud();
}

/**
 * Another client just changed the server state (WS `state_updated`):
 * re-pull /api/state so open lists/counters stay live. Throttled and
 * skipped while local work is pending â€” that save's own broadcast echo
 * triggers a fresh refresh once it lands. Hydration never echoes back into
 * a push (it updates the pushed-slice snapshots), so no feedback loop is
 * possible.
 *
 * `slices` (ARCH-006) is the optional change descriptor from the ping. When
 * delta sync is enabled only those collections are fetched; otherwise it is
 * ignored and the full snapshot is pulled (legacy behaviour).
 */
export function requestCloudRefresh(slices?: unknown): void {
  if (!storeRef || !initialHydrateDone || !hasTenantScope(storeRef)) return;
  const store = storeRef;
  if (store.getState().sync.status === 'conflict') return; // user must decide first

  // Accumulate the change descriptors so a throttled burst of pings still
  // fetches every affected collection. Any descriptor-less ping (legacy server
  // or delta disabled) upgrades the pending fetch to a full snapshot.
  const delta = DELTA_SYNC ? normalizeSlices(slices) : null;
  if (delta === null) {
    pendingRefreshFull = true;
    pendingRefreshSlices = null;
  } else if (!pendingRefreshFull) {
    pendingRefreshSlices ??= new Set();
    for (const s of delta) pendingRefreshSlices.add(s);
  }

  if (refreshTimer) return;
  const wait = Math.max(0, REFRESH_MIN_INTERVAL_MS - (Date.now() - lastRefreshAt));
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    lastRefreshAt = Date.now();
    const full = pendingRefreshFull;
    const merged = pendingRefreshSlices;
    pendingRefreshFull = false;
    pendingRefreshSlices = null;
    if (!storeRef || !hasTenantScope(storeRef)) return;
    const s = storeRef.getState();
    if (s.sync.status === 'conflict') return;
    if (pendingSave || saveInFlight) return; // own echo will refresh afterwards
    void hydrateFromCloud(full ? null : merged ? [...merged] : null);
  }, wait);
}

/**
 * User clicked "keep my changes": explicitly overwrite the records the server
 * rejected. Each conflicted record is resolved by echoing the exact server
 * version the user chose to replace, so the overwrite is deliberate and
 * reported back (`overwritten`) rather than silent (BOOKING-002).
 */
export async function resolveConflictKeepMine(): Promise<void> {
  if (!storeRef) return;
  const store = storeRef;
  if (!hasTenantScope(store)) return;
  const conflicts = store.getState().sync.conflicts;
  const resolve: Record<string, Record<string, string>> = {};
  for (const c of conflicts) {
    (resolve[c.slice] ??= {})[c.id] = c.serverUpdatedAt;
  }
  dispatch(store, clearConflict());
  dispatch(store, syncSaving());
  try {
    const res = await postToCloud(buildPayload(), lastSeenServerAt, {
      perRecord: true,
      resolve,
    });
    if (res.ok && res.conflicts && res.conflicts.length > 0) {
      // The server moved again since the user decided; surface the new
      // conflicts instead of claiming success.
      lastSeenServerAt = res.updatedAt ?? lastSeenServerAt;
      persistLastSeen(lastSeenServerAt);
      dispatch(
        store,
        syncConflict({ serverUpdatedAt: res.updatedAt ?? '', conflicts: res.conflicts }),
      );
    } else if (res.ok) {
      applyRenumbered(res.renumbered);
      lastSeenServerAt = res.updatedAt ?? null;
      persistLastSeen(lastSeenServerAt);
      markAllPushed();
      pendingSave = false;
      resetRetry();
      dispatch(store, syncSaved({ updatedAt: res.updatedAt }));
    } else {
      dispatch(store, syncError({ message: res.error ?? 'Cloud save failed' }));
    }
  } catch {
    dispatch(store, syncOffline());
  }
}

/**
 * Tears down the cloud-sync state when a session ends (logout / expiry):
 * cancels any queued work, forgets the previous user's data, and resets the
 * in-memory slices to empty so the next person signing in on this device
 * never sees the previous user's cached records. Device preferences in
 * `settings` (language, currency, WhatsApp config) are intentionally kept, as
 * are the WhatsApp message templates â€” both are shared business configuration,
 * not per-user records.
 */
export function clearCloudState(): void {
  if (!storeRef) return;
  const store = storeRef;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (hydrateRetryTimer) {
    clearTimeout(hydrateRetryTimer);
    hydrateRetryTimer = null;
  }
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  pendingRefreshSlices = null;
  pendingRefreshFull = false;
  pendingSave = false;
  saveInFlight = false;
  lastPushedSlices.clear();
  lastSeenServerAt = null;
  persistLastSeen(null);
  hydrateStarted = false;
  // Block any further push of the now-empty store to the cloud until the next
  // authentication restarts hydration.
  initialHydrateDone = false;
  dispatch(store, hydrateBookings([]));
  dispatch(store, hydrateTransfers([]));
  dispatch(store, hydrateCars([]));
  dispatch(store, hydrateProviders([]));
  dispatch(store, hydrateExcursions([]));
  dispatch(store, hydrateAirlines([]));
  dispatch(store, hydrateFlights([]));
  dispatch(store, hydrateInquiries([]));
  dispatch(store, hydrateClients([]));
  dispatch(store, hydrateHotels([]));
  dispatch(store, hydrateEmployees([]));
  dispatch(store, hydrateCities([]));
  dispatch(store, hydrateEmailTemplates([]));
  dispatch(store, hydrateSavedValues(createInitialSavedValuesState()));
}

