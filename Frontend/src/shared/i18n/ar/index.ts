import type { TranslationKey } from '../en';

import { arApp } from './app';
import { arAuth } from './auth';
import { arBookings } from './bookings';
import { arClients } from './clients';
import { arHotels } from './hotels';
import { arEmployees } from './employees';
import { arCars } from './cars';
import { arTransfers } from './transfers';
import { arExcursions } from './excursions';
import { arFlights } from './flights';
import { arInquiries } from './inquiries';
import { arDashboard } from './dashboard';
import { arReports } from './reports';
import { arSettings } from './settings';
import { arMessaging } from './messaging';
import { arNotifications } from './notifications';
import { arSuperadmin } from './superadmin';
import { arLegal } from './legal';
import { arFaq } from './faq';
import { arUi } from './ui';

/**
 * The Arabic dictionary, assembled from the per-namespace modules in this
 * folder. Every namespace mirrors its English counterpart key for key, and
 * the assembled map is checked against the canonical `TranslationKey`
 * union, so a missing or renamed Arabic key fails the build.
 */
const ar = {
  ...arApp,
  ...arAuth,
  ...arBookings,
  ...arClients,
  ...arHotels,
  ...arEmployees,
  ...arCars,
  ...arTransfers,
  ...arExcursions,
  ...arFlights,
  ...arInquiries,
  ...arDashboard,
  ...arReports,
  ...arSettings,
  ...arMessaging,
  ...arNotifications,
  ...arSuperadmin,
  ...arLegal,
  ...arFaq,
  ...arUi,
} satisfies Record<TranslationKey, string>;

export default ar;
