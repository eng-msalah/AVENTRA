/**
 * ARCH-002 parity harness — shared scenarios.
 *
 * These scenarios are applied to BOTH the pre-migration (legacy) slices and the
 * post-migration (factory-based) slices. The legacy run produces
 * `crudLegacyGolden.json`; the migrated run must reproduce it exactly. Keeping
 * the scenario data and the runner here means both runs use identical inputs
 * and identical randomized/timed conditions.
 *
 * Reference-number generation is made deterministic by overriding
 * `Math.random` for the duration of a single run (golden-ratio low-discrepancy
 * sequence, restarted per run), so capture and parity always agree regardless
 * of test ordering or file execution order.
 */

/** Minimal structural view of an RTK slice; loose to accept any entity type. */
export interface SliceLike {
  name: string;
  reducer: (state: any, action: any) => any;
  actions: Record<string, (payload?: any) => { type: string; payload?: any }>;
}

export interface CrudStep {
  /** Reducer key, e.g. `addClient` → action type `clients/addClient`. */
  name: string;
  payload?: unknown;
}

export interface CrudScenario {
  /** Slice name / state key (plural). */
  key: string;
  initial: unknown[];
  steps: CrudStep[];
}

export interface ScenarioResult {
  /** State after init plus after each step (length = steps + 1). */
  states: unknown[];
  /** Action `type` string produced by each step, in order. */
  actionTypes: string[];
}

const ISO = '2025-06-01T00:00:00.000Z';

/** Every `new Date().toISOString()` in a reducer resolves to this constant. */
export const FIXED_NOW = '2026-01-01T00:00:00.000Z';

/** Pins the global clock to {@link FIXED_NOW} for the duration of `fn`. */
function withFixedClock<T>(fn: () => T): T {
  const OriginalDate = globalThis.Date;
  const realNow = new OriginalDate(FIXED_NOW).getTime();
  function FakeDate(this: unknown, ...args: unknown[]): unknown {
    if (args.length === 0) return new OriginalDate(realNow);
    return new (OriginalDate as unknown as new (...a: unknown[]) => Date)(...args);
  }
  Object.assign(FakeDate, {
    now: () => realNow,
    parse: OriginalDate.parse,
    UTC: OriginalDate.UTC,
    prototype: OriginalDate.prototype,
  });
  globalThis.Date = FakeDate as unknown as DateConstructor;
  try {
    return fn();
  } finally {
    globalThis.Date = OriginalDate;
  }
}

/**
 * Runs one scenario against a slice, returning a JSON-normalized snapshot after
 * every action plus the exact action type strings. `Math.random` (reference
 * numbers) and `Date` (`updatedAt`) are pinned deterministically for the whole
 * run and restored afterwards, so capture and parity always agree.
 */
export function runScenario(slice: SliceLike, scenario: CrudScenario): ScenarioResult {
  const originalRandom = Math.random;
  let seed = 0;
  Math.random = () => {
    seed += 1;
    return (seed * 0.6180339887498949) % 1;
  };
  try {
    return withFixedClock(() => {
      let state = slice.reducer({ [scenario.key]: scenario.initial }, { type: '@@init' });
      const states: unknown[] = [normalize(state)];
      const actionTypes: string[] = [];
      for (const step of scenario.steps) {
        const creator = slice.actions[step.name];
        if (!creator) {
          throw new Error(`Missing action "${step.name}" on slice "${scenario.key}"`);
        }
        const action = creator(step.payload);
        actionTypes.push(action.type);
        state = slice.reducer(state, action);
        states.push(normalize(state));
      }
      return { states, actionTypes };
    });
  } finally {
    Math.random = originalRandom;
  }
}

/** JSON round-trip so both sides compare with identical undefined-key handling. */
export function normalize(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

export const crudScenarios: CrudScenario[] = [
  {
    key: 'clients',
    initial: [
      { _id: 'cl1', fullName: 'Ada', createdAt: ISO },
      { _id: 'cl2', fullName: 'Bob', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addClient', payload: { _id: 'cl3', fullName: 'Cleo', createdAt: ISO } },
      { name: 'updateClient', payload: { _id: 'cl1', fullName: 'Ada Lovelace', createdAt: ISO } },
      { name: 'updateClient', payload: { _id: 'ghost', fullName: 'Ghost', createdAt: ISO } },
      { name: 'archiveClient', payload: 'cl2' },
      { name: 'restoreClient', payload: 'cl2' },
      { name: 'archiveClient', payload: 'missing' },
      { name: 'deleteClient', payload: 'cl3' },
      { name: 'deleteClient', payload: 'missing' },
      {
        name: 'hydrateClients',
        payload: [{ _id: 'cl9', fullName: 'Zed', createdAt: ISO }],
      },
    ],
  },
  {
    key: 'providers',
    initial: [
      { _id: 'pr1', name: 'Nile Tours', createdAt: ISO },
      { _id: 'pr2', name: 'Delta Travel', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addProvider', payload: { _id: 'pr3', name: 'Sinai Fun', createdAt: ISO } },
      { name: 'updateProvider', payload: { _id: 'pr1', name: 'Nile Tours Ltd', createdAt: ISO } },
      { name: 'updateProvider', payload: { _id: 'ghost', name: 'Ghost', createdAt: ISO } },
      { name: 'archiveProvider', payload: 'pr2' },
      { name: 'restoreProvider', payload: 'pr2' },
      { name: 'archiveProvider', payload: 'missing' },
      { name: 'deleteProvider', payload: 'pr3' },
      { name: 'deleteProvider', payload: 'missing' },
      { name: 'hydrateProviders', payload: [{ _id: 'pr9', name: 'Z', createdAt: ISO }] },
    ],
  },
  {
    key: 'hotels',
    initial: [
      { _id: 'ho1', name: 'Pyramids Hotel', createdAt: ISO },
      { _id: 'ho2', name: 'Nile Hilton', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addHotel', payload: { _id: 'ho3', name: 'Red Sea Resort', createdAt: ISO } },
      { name: 'updateHotel', payload: { _id: 'ho1', name: 'Pyramids Hotel & Spa', createdAt: ISO } },
      { name: 'updateHotel', payload: { _id: 'ghost', name: 'Ghost', createdAt: ISO } },
      { name: 'archiveHotel', payload: 'ho2' },
      { name: 'restoreHotel', payload: 'ho2' },
      { name: 'archiveHotel', payload: 'missing' },
      { name: 'deleteHotel', payload: 'ho3' },
      { name: 'deleteHotel', payload: 'missing' },
      { name: 'hydrateHotels', payload: [{ _id: 'ho9', name: 'Z', createdAt: ISO }] },
    ],
  },
  {
    key: 'employees',
    initial: [
      { _id: 'em1', name: 'Sam', createdAt: ISO },
      { _id: 'em2', name: 'Lina', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addEmployee', payload: { _id: 'em3', name: 'Omar', createdAt: ISO } },
      { name: 'updateEmployee', payload: { _id: 'em1', name: 'Sammy', createdAt: ISO } },
      { name: 'updateEmployee', payload: { _id: 'ghost', name: 'Ghost', createdAt: ISO } },
      { name: 'archiveEmployee', payload: 'em2' },
      { name: 'restoreEmployee', payload: 'em2' },
      { name: 'archiveEmployee', payload: 'missing' },
      { name: 'deleteEmployee', payload: 'em3' },
      { name: 'deleteEmployee', payload: 'missing' },
      { name: 'hydrateEmployees', payload: [{ _id: 'em9', name: 'Z', createdAt: ISO }] },
    ],
  },
  {
    key: 'airlines',
    initial: [
      { _id: 'al1', name: 'EgyptAir', createdAt: ISO },
      { _id: 'al2', name: 'Nile Air', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addAirline', payload: { _id: 'al3', name: 'Air Cairo', createdAt: ISO } },
      { name: 'updateAirline', payload: { _id: 'al1', name: 'EgyptAir Intl', createdAt: ISO } },
      { name: 'updateAirline', payload: { _id: 'ghost', name: 'Ghost', createdAt: ISO } },
      { name: 'archiveAirline', payload: 'al2' },
      { name: 'restoreAirline', payload: 'al2' },
      { name: 'archiveAirline', payload: 'missing' },
      { name: 'deleteAirline', payload: 'al3' },
      { name: 'deleteAirline', payload: 'missing' },
      { name: 'hydrateAirlines', payload: [{ _id: 'al9', name: 'Z', createdAt: ISO }] },
    ],
  },
  {
    key: 'emailTemplates',
    initial: [
      { _id: 'et1', name: 'Welcome', subject: 'Hi', body: 'Hello', createdAt: ISO },
      { _id: 'et2', name: 'Invoice', subject: 'Bill', body: 'Pay', createdAt: ISO, archived: true },
    ],
    steps: [
      {
        name: 'addEmailTemplate',
        payload: { _id: 'et3', name: 'Reminder', subject: 'Ping', body: 'Tick', createdAt: ISO },
      },
      {
        name: 'updateEmailTemplate',
        payload: { _id: 'et1', name: 'Welcome v2', subject: 'Hi', body: 'Hello', createdAt: ISO },
      },
      {
        name: 'updateEmailTemplate',
        payload: { _id: 'ghost', name: 'Ghost', subject: '', body: '', createdAt: ISO },
      },
      { name: 'archiveEmailTemplate', payload: 'et2' },
      { name: 'restoreEmailTemplate', payload: 'et2' },
      { name: 'archiveEmailTemplate', payload: 'missing' },
      { name: 'deleteEmailTemplate', payload: 'et3' },
      { name: 'deleteEmailTemplate', payload: 'missing' },
      {
        name: 'hydrateEmailTemplates',
        payload: [{ _id: 'et9', name: 'Z', subject: '', body: '', createdAt: ISO }],
      },
    ],
  },
  {
    key: 'cities',
    initial: [
      { _id: 'ci1', nameEn: 'Paris' },
      { _id: 'ci2', nameEn: 'Rome' },
    ],
    steps: [
      { name: 'addCity', payload: { _id: 'ci3', nameEn: 'Cairo' } },
      { name: 'updateCity', payload: { _id: 'ci1', nameEn: 'Paris FR' } },
      { name: 'updateCity', payload: { _id: 'ghost', nameEn: 'Ghost' } },
      { name: 'deleteCity', payload: 'ci2' },
      { name: 'deleteCity', payload: 'missing' },
      { name: 'hydrateCities', payload: [{ _id: 'ci9', nameEn: 'Z' }] },
      { name: 'hydrateCities', payload: null },
    ],
  },
  {
    key: 'bookings',
    initial: [
      { _id: 'bk1', clientName: 'Ada', hotelName: 'H1', bookingNumber: '1111111111', createdAt: ISO },
      { _id: 'bk2', clientName: 'Bob', hotelName: 'H2', createdAt: ISO },
    ],
    steps: [
      {
        name: 'addBooking',
        payload: {
          _id: 'bk3',
          clientName: 'Cleo',
          hotelName: 'H3',
          bookingNumber: '2222222222',
          createdAt: ISO,
        },
      },
      { name: 'addBooking', payload: { _id: 'bk4', clientName: 'Dan', hotelName: 'H4', createdAt: ISO } },
      {
        name: 'updateBooking',
        payload: { _id: 'bk1', clientName: 'Ada K', hotelName: 'H1', bookingNumber: '1111111111', createdAt: ISO },
      },
      { name: 'updateBooking', payload: { _id: 'ghost', clientName: 'Ghost', hotelName: 'H', createdAt: ISO } },
      { name: 'archiveBooking', payload: 'bk2' },
      { name: 'restoreBooking', payload: 'bk2' },
      { name: 'archiveBooking', payload: 'missing' },
      { name: 'deleteBooking', payload: 'bk3' },
      { name: 'deleteBooking', payload: 'missing' },
      {
        name: 'hydrateBookings',
        payload: [{ _id: 'bk9', clientName: 'Z', hotelName: 'H', bookingNumber: '9999999999', createdAt: ISO }],
      },
    ],
  },
  {
    key: 'transfers',
    initial: [
      { _id: 'tr1', carId: 'car1', transferNumber: '3333333333', createdAt: ISO },
      { _id: 'tr2', carId: 'car2', createdAt: ISO },
      { _id: 'tr3', carId: 'car1', transferNumber: '5555555555', createdAt: ISO, archived: true },
    ],
    steps: [
      {
        name: 'addTransfer',
        payload: { _id: 'tr4', carId: 'car9', transferNumber: '4444444444', createdAt: ISO },
      },
      { name: 'addTransfer', payload: { _id: 'tr5', carId: 'car8', createdAt: ISO } },
      {
        name: 'updateTransfer',
        payload: { _id: 'tr1', carId: 'car5', transferNumber: '3333333333', createdAt: ISO },
      },
      { name: 'updateTransfer', payload: { _id: 'ghost', carId: 'x', createdAt: ISO } },
      { name: 'archiveTransfer', payload: 'tr2' },
      { name: 'restoreTransfer', payload: 'tr3' },
      { name: 'archiveTransfer', payload: 'missing' },
      { name: 'detachCar', payload: 'car1' },
      { name: 'detachCar', payload: 'no-such-car' },
      { name: 'deleteTransfer', payload: 'tr4' },
      { name: 'deleteTransfer', payload: 'missing' },
      { name: 'hydrateTransfers', payload: [{ _id: 'tr9', carId: 'c', transferNumber: '9999999999', createdAt: ISO }] },
    ],
  },
  {
    key: 'excursions',
    initial: [
      { _id: 'ex1', excursionNumber: '6666666666', createdAt: ISO },
      { _id: 'ex2', createdAt: ISO },
    ],
    steps: [
      { name: 'addExcursion', payload: { _id: 'ex3', excursionNumber: '7777777777', createdAt: ISO } },
      { name: 'addExcursion', payload: { _id: 'ex4', createdAt: ISO } },
      { name: 'updateExcursion', payload: { _id: 'ex1', excursionNumber: '6666666666', name: 'Nile', createdAt: ISO } },
      { name: 'updateExcursion', payload: { _id: 'ghost', excursionNumber: '0', createdAt: ISO } },
      { name: 'archiveExcursion', payload: 'ex2' },
      { name: 'restoreExcursion', payload: 'ex2' },
      { name: 'archiveExcursion', payload: 'missing' },
      { name: 'deleteExcursion', payload: 'ex3' },
      { name: 'deleteExcursion', payload: 'missing' },
      { name: 'hydrateExcursions', payload: [{ _id: 'ex9', excursionNumber: '9999999999', createdAt: ISO }] },
    ],
  },
  {
    key: 'flights',
    initial: [
      { _id: 'fl1', flightNumber: '1234567890', createdAt: ISO },
      { _id: 'fl2', createdAt: ISO },
    ],
    steps: [
      { name: 'addFlight', payload: { _id: 'fl3', flightNumber: '2345678901', createdAt: ISO } },
      { name: 'addFlight', payload: { _id: 'fl4', createdAt: ISO } },
      { name: 'updateFlight', payload: { _id: 'fl1', flightNumber: '1234567890', airline: 'MS', createdAt: ISO } },
      { name: 'updateFlight', payload: { _id: 'ghost', flightNumber: '0', createdAt: ISO } },
      { name: 'archiveFlight', payload: 'fl2' },
      { name: 'restoreFlight', payload: 'fl2' },
      { name: 'archiveFlight', payload: 'missing' },
      { name: 'deleteFlight', payload: 'fl3' },
      { name: 'deleteFlight', payload: 'missing' },
      { name: 'hydrateFlights', payload: [{ _id: 'fl9', flightNumber: '9999999999', createdAt: ISO }] },
    ],
  },
  {
    key: 'cars',
    initial: [
      { _id: 'car1', name: 'Van', operationalCosts: [], createdAt: ISO },
      { _id: 'car2', name: 'Sedan', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addCar', payload: { _id: 'car3', name: 'Bus', createdAt: ISO } },
      { name: 'updateCar', payload: { _id: 'car1', name: 'Van XL', operationalCosts: [], createdAt: ISO } },
      { name: 'updateCar', payload: { _id: 'ghost', name: 'Ghost', createdAt: ISO } },
      { name: 'archiveCar', payload: 'car2' },
      { name: 'restoreCar', payload: 'car2' },
      { name: 'archiveCar', payload: 'missing' },
      {
        name: 'addOperationalCost',
        payload: { carId: 'car1', cost: { id: 'oc1', label: 'Fuel', amount: 100 } },
      },
      {
        name: 'addOperationalCost',
        payload: { carId: 'car3', cost: { id: 'oc2', label: 'Toll', amount: 20 } },
      },
      {
        name: 'updateOperationalCost',
        payload: { carId: 'car1', cost: { id: 'oc1', label: 'Fuel', amount: 120 } },
      },
      { name: 'updateOperationalCost', payload: { carId: 'missing', cost: { id: 'x', amount: 1 } } },
      { name: 'removeOperationalCost', payload: { carId: 'car1', costId: 'oc1' } },
      { name: 'removeOperationalCost', payload: { carId: 'car3', costId: 'nope' } },
      { name: 'deleteCar', payload: 'car3' },
      { name: 'deleteCar', payload: 'missing' },
      { name: 'hydrateCars', payload: [{ _id: 'car9', name: 'Z', createdAt: ISO }] },
    ],
  },
  {
    key: 'inquiries',
    initial: [
      { _id: 'iq1', clientName: 'Ada', status: 'new', createdAt: ISO },
      { _id: 'iq2', clientName: 'Bob', status: 'contacted', createdAt: ISO, archived: true },
    ],
    steps: [
      { name: 'addInquiry', payload: { _id: 'iq3', clientName: 'Cleo', status: 'new', createdAt: ISO } },
      { name: 'updateInquiry', payload: { _id: 'iq1', clientName: 'Ada', status: 'contacted', createdAt: ISO } },
      { name: 'updateInquiry', payload: { _id: 'ghost', clientName: 'Ghost', status: 'new', createdAt: ISO } },
      { name: 'archiveInquiry', payload: 'iq1' },
      { name: 'restoreInquiry', payload: 'iq2' },
      { name: 'archiveInquiry', payload: 'missing' },
      { name: 'setInquiryStatus', payload: { id: 'iq2', status: 'lost', lostReason: 'price' } },
      { name: 'setInquiryStatus', payload: { id: 'iq3', status: 'won' } },
      { name: 'setInquiryStatus', payload: { id: 'iq3', status: 'contacted' } },
      { name: 'setInquiryStatus', payload: { id: 'missing', status: 'new' } },
      { name: 'convertInquiry', payload: { id: 'iq1', kind: 'booking', serviceId: 'bk1' } },
      { name: 'convertInquiry', payload: { id: 'missing', kind: 'flight', serviceId: 'fl1' } },
      { name: 'deleteInquiry', payload: 'iq3' },
      { name: 'deleteInquiry', payload: 'missing' },
      { name: 'hydrateInquiries', payload: [{ _id: 'iq9', clientName: 'Z', status: 'new', createdAt: ISO }] },
    ],
  },
];
