import type { Dictionary } from '../types';

import { enApp } from './app';
import { enAuth } from './auth';
import { enBookings } from './bookings';
import { enClients } from './clients';
import { enHotels } from './hotels';
import { enEmployees } from './employees';
import { enCars } from './cars';
import { enTransfers } from './transfers';
import { enExcursions } from './excursions';
import { enFlights } from './flights';
import { enInquiries } from './inquiries';
import { enDashboard } from './dashboard';
import { enReports } from './reports';
import { enSettings } from './settings';
import { enMessaging } from './messaging';
import { enNotifications } from './notifications';
import { enSuperadmin } from './superadmin';
import { enLegal } from './legal';
import { enFaq } from './faq';
import { enUi } from './ui';

/**
 * The canonical English dictionary, assembled from the per-namespace
 * modules in this folder. `en` is the source of truth for the translation
 * contract: `TranslationKey` is derived from it, so adding or removing a
 * key in a namespace module updates the contract automatically.
 */
const en = {
  ...enApp,
  ...enAuth,
  ...enBookings,
  ...enClients,
  ...enHotels,
  ...enEmployees,
  ...enCars,
  ...enTransfers,
  ...enExcursions,
  ...enFlights,
  ...enInquiries,
  ...enDashboard,
  ...enReports,
  ...enSettings,
  ...enMessaging,
  ...enNotifications,
  ...enSuperadmin,
  ...enLegal,
  ...enFaq,
  ...enUi,
} satisfies Dictionary;

/**
 * The canonical set of translation keys. `en` is the source of truth: this
 * union is derived from it, so adding/removing a key in `en` updates the
 * contract automatically. `ar` is compile-time-checked against it.
 */
export type TranslationKey = keyof typeof en;

export default en;
