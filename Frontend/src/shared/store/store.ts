import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import bookingsReducer from '@/features/bookings/bookingsSlice';
import transfersReducer from '@/features/transfers/transfersSlice';
import carsReducer from '@/features/cars/carsSlice';
import providersReducer from '@/features/providers/providersSlice';
import excursionsReducer from '@/features/excursions/excursionsSlice';
import airlinesReducer from '@/features/airlines/airlinesSlice';
import flightsReducer from '@/features/flights/flightsSlice';
import inquiriesReducer from '@/features/inquiries/inquiriesSlice';
import clientsReducer from '@/features/clients/clientsSlice';
import hotelsReducer from '@/features/hotels/hotelsSlice';
import employeesReducer from '@/features/employees/employeesSlice';
import citiesReducer from '@/features/cities/citiesSlice';
import settingsReducer from '@/features/settings/settingsSlice';
import exchangeRatesReducer from '@/features/exchangeRates/exchangeRatesSlice';
import savedValuesReducer from '@/features/savedValues/savedValuesSlice';
import messagesReducer from '@/features/messages/messagesSlice';
import syncReducer from '@/features/sync/syncSlice';
import authReducer from '@/features/auth/authSlice';
import themeReducer from '@/features/theme/themeSlice';
import notificationsReducer from '@/features/notifications/notificationsSlice';
import emailTemplatesReducer from '@/features/emailTemplates/emailTemplatesSlice';
import rolesReducer from '@/features/roles/rolesSlice';
import { exchangeRatesApi } from '@/features/exchangeRates/exchangeRatesApi';
import { superAdminApi } from '@/features/superadmin/superAdminApi';
import { initCloudSync, requestPush, setAuthRequiredHandler } from '@/shared/store/cloudSync';
import { authSessionExpired } from '@/features/auth/authSlice';
import { createPersistMiddleware, type PersistSpec } from './persistence';
import { hydrateFromStorage } from './hydrate';
import {
  saveBookings,
  saveTransfers,
  saveCars,
  saveProviders,
  saveExcursions,
  saveAirlines,
  saveFlights,
  saveInquiries,
  saveClients,
  saveHotels,
  saveEmployees,
  saveCities,
  saveSettings,
  saveRatesState,
  saveSavedValues,
  saveMessages,
  saveEmailTemplates,
  saveRoles,
} from '@/shared/utils/storage';

const reducer = {
  bookings: bookingsReducer,
  transfers: transfersReducer,
  cars: carsReducer,
  providers: providersReducer,
  excursions: excursionsReducer,
  airlines: airlinesReducer,
  flights: flightsReducer,
  inquiries: inquiriesReducer,
  clients: clientsReducer,
  hotels: hotelsReducer,
  employees: employeesReducer,
  cities: citiesReducer,
  settings: settingsReducer,
  exchangeRates: exchangeRatesReducer,
  savedValues: savedValuesReducer,
  messages: messagesReducer,
  sync: syncReducer,
  auth: authReducer,
  theme: themeReducer,
  notifications: notificationsReducer,
  emailTemplates: emailTemplatesReducer,
  roles: rolesReducer,
  [exchangeRatesApi.reducerPath]: exchangeRatesApi.reducer,
  [superAdminApi.reducerPath]: superAdminApi.reducer,
};

// State shape of the slice map above, derived BEFORE the store exists so the
// persistence specs below stay fully typed without a circular RootState.
type AppState = { [K in keyof typeof reducer]: ReturnType<(typeof reducer)[K]> };

// ARCH-003: declarative persistence. Each entry says which slice value counts
// as "changed" (by reference) and how to write it — replacing the previous
// hand-rolled block of 18 `prev*` globals, a debounce timer and a `subscribe`
// closure. To persist a slice, add exactly one entry here.
const persistSpecs: PersistSpec<AppState>[] = [
  { detect: (s) => s.bookings.bookings, persist: (s) => saveBookings(s.bookings.bookings) },
  { detect: (s) => s.transfers.transfers, persist: (s) => saveTransfers(s.transfers.transfers) },
  { detect: (s) => s.cars.cars, persist: (s) => saveCars(s.cars.cars) },
  { detect: (s) => s.providers.providers, persist: (s) => saveProviders(s.providers.providers) },
  {
    detect: (s) => s.excursions.excursions,
    persist: (s) => saveExcursions(s.excursions.excursions),
  },
  { detect: (s) => s.airlines.airlines, persist: (s) => saveAirlines(s.airlines.airlines) },
  { detect: (s) => s.flights.flights, persist: (s) => saveFlights(s.flights.flights) },
  { detect: (s) => s.inquiries.inquiries, persist: (s) => saveInquiries(s.inquiries.inquiries) },
  { detect: (s) => s.clients.clients, persist: (s) => saveClients(s.clients.clients) },
  { detect: (s) => s.hotels.hotels, persist: (s) => saveHotels(s.hotels.hotels) },
  { detect: (s) => s.employees.employees, persist: (s) => saveEmployees(s.employees.employees) },
  { detect: (s) => s.cities.cities, persist: (s) => saveCities(s.cities.cities) },
  { detect: (s) => s.settings, persist: (s) => saveSettings(s.settings) },
  { detect: (s) => s.savedValues, persist: (s) => saveSavedValues(s.savedValues) },
  { detect: (s) => s.messages, persist: (s) => saveMessages(s.messages) },
  {
    detect: (s) => s.emailTemplates.emailTemplates,
    persist: (s) => saveEmailTemplates(s.emailTemplates.emailTemplates),
  },
  { detect: (s) => s.roles.roles, persist: (s) => saveRoles(s.roles.roles) },
  {
    detect: (s) => s.exchangeRates,
    persist: (s) =>
      saveRatesState({
        data: s.exchangeRates.data,
        lastFetchedAt: s.exchangeRates.lastFetchedAt,
        status: s.exchangeRates.status,
      }),
  },
];

// ARCH-005: the serialisability safety net is ON (it was disabled globally).
// The ignore list is deliberately empty — every slice stores plain, JSON-safe
// data (timestamps are ISO strings, not Date objects), so any warning the
// middleware emits is a real regression worth seeing in development. If a
// genuinely non-serialisable value must enter state, add the narrowest possible
// entry here with a comment explaining why, rather than re-disabling the check.
export const store = configureStore({
  reducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [],
        ignoredPaths: [],
      },
    }).concat(
      exchangeRatesApi.middleware,
      superAdminApi.middleware,
      createPersistMiddleware<AppState>(persistSpecs, { push: requestPush }),
    ),
});

// ARCH-004: rehydrate every slice from the offline cache through the same
// `hydrate*` actions cloud sync uses. Slices no longer read localStorage while
// their modules evaluate, so this runs synchronously here — before first paint
// (main.tsx renders after this module) and before the query-cache seeding below.
hydrateFromStorage(store);

// Seed the RTK Query cache with cached rates so selectors render instantly,
// while the query layer still refreshes in the background on mount.
const cachedRates = store.getState().exchangeRates.data;
if (cachedRates) {
  store.dispatch(
    exchangeRatesApi.util.upsertQueryData('getRates', undefined, cachedRates),
  );
}

setupListeners(store.dispatch);

// Cloud sync: fetch everything from the shared Drive-backed API on boot and
// mirror every later state change to it (debounced). localStorage remains the
// offline cache/fallback so the app keeps working without a connection.
initCloudSync(store);

// When any protected request comes back with a 401-equivalent response the
// backend has rejected the session — sign the user out so the UI redirects to
// the Login screen automatically.
setAuthRequiredHandler(() => {
  void store.dispatch(authSessionExpired());
});

export type AppStore = typeof store;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
