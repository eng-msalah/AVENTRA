import type { SettingsState } from '@/features/settings/settingsSlice';
import type { PersistedRatesState } from '@/features/exchangeRates/exchangeRatesSlice';
import {
  loadAirlines,
  loadBookings,
  loadCars,
  loadCities,
  loadClients,
  loadEmailTemplates,
  loadEmployees,
  loadExcursions,
  loadFlights,
  loadHotels,
  loadInquiries,
  loadMessages,
  loadProviders,
  loadRatesState,
  loadRoles,
  loadSavedValues,
  loadSettings,
  loadTransfers,
} from '@/shared/utils/storage';
import { hydrateBookings } from '@/features/bookings/bookingsSlice';
import { hydrateTransfers } from '@/features/transfers/transfersSlice';
import { hydrateCars } from '@/features/cars/carsSlice';
import { hydrateProviders } from '@/features/providers/providersSlice';
import { hydrateExcursions } from '@/features/excursions/excursionsSlice';
import { hydrateAirlines } from '@/features/airlines/airlinesSlice';
import { hydrateFlights } from '@/features/flights/flightsSlice';
import { hydrateInquiries } from '@/features/inquiries/inquiriesSlice';
import { hydrateClients } from '@/features/clients/clientsSlice';
import { hydrateHotels } from '@/features/hotels/hotelsSlice';
import { hydrateEmployees } from '@/features/employees/employeesSlice';
import { hydrateCities } from '@/features/cities/citiesSlice';
import { hydrateEmailTemplates } from '@/features/emailTemplates/emailTemplatesSlice';
import { hydrateSettings } from '@/features/settings/settingsSlice';
import { hydrateRates } from '@/features/exchangeRates/exchangeRatesSlice';
import { hydrateSavedValues } from '@/features/savedValues/savedValuesSlice';
import { hydrateRoles } from '@/features/roles/rolesSlice';
import { hydrateMessages } from '@/features/messages/messagesSlice';
import { hydrateTheme, readStoredTheme } from '@/features/theme/themeSlice';

/**
 * ARCH-004: boot hydration from the offline cache.
 *
 * Slices no longer read localStorage while their module is being evaluated
 * (their `initialState` is pure). Instead the store's composition root calls
 * this once, right after `configureStore`, to rehydrate every slice from the
 * cache through the same `hydrate*` actions the cloud-sync layer already uses.
 *
 * Keeping the localStorage reads here means:
 *  - slice modules are pure and import-order independent;
 *  - tests can construct a store without touching browser storage;
 *  - the cache still populates before first paint (this runs synchronously,
 *    before `main.tsx` renders).
 */
export interface HydratableStore {
  dispatch: (action: unknown) => unknown;
  getState?: () => unknown;
}

export function hydrateFromStorage(store: HydratableStore): void {
  const { dispatch } = store;

  dispatch(hydrateBookings(loadBookings()));
  dispatch(hydrateTransfers(loadTransfers()));
  dispatch(hydrateCars(loadCars()));
  dispatch(hydrateProviders(loadProviders()));
  dispatch(hydrateExcursions(loadExcursions()));
  dispatch(hydrateAirlines(loadAirlines()));
  dispatch(hydrateFlights(loadFlights()));
  dispatch(hydrateInquiries(loadInquiries()));
  dispatch(hydrateClients(loadClients()));
  dispatch(hydrateHotels(loadHotels()));
  dispatch(hydrateEmployees(loadEmployees()));
  dispatch(hydrateCities(loadCities()));
  dispatch(hydrateEmailTemplates(loadEmailTemplates()));

  // Settings/roles/messages fall back to their pure initial defaults when the
  // cache is absent, so only dispatch when there is persisted data.
  const settings = loadSettings<SettingsState>();
  if (settings) dispatch(hydrateSettings(settings));

  const roles = loadRoles();
  if (roles.length > 0) dispatch(hydrateRoles(roles));

  const messages = loadMessages();
  if (messages) dispatch(hydrateMessages(messages));

  // Rates and saved-values always hydrate (null/empty are valid, idempotent).
  dispatch(hydrateRates(loadRatesState<PersistedRatesState>()));
  dispatch(hydrateSavedValues(loadSavedValues()));

  // Per-device theme preference is stored under its own key.
  dispatch(hydrateTheme(readStoredTheme()));
}
