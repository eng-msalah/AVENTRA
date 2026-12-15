/**
 * ARCH-002 parity harness — slice registry.
 *
 * Maps each scenario key to the live slice module. Used by both the one-shot
 * legacy capture test (before migration) and the permanent parity test (after
 * migration): the identifiers and the map stay constant while the underlying
 * slice implementations are swapped to the shared factory.
 */
import type { SliceLike } from './crudScenarios';
import { clientsSlice } from '@/features/clients/clientsSlice';
import { providersSlice } from '@/features/providers/providersSlice';
import { hotelsSlice } from '@/features/hotels/hotelsSlice';
import { employeesSlice } from '@/features/employees/employeesSlice';
import { airlinesSlice } from '@/features/airlines/airlinesSlice';
import { emailTemplatesSlice } from '@/features/emailTemplates/emailTemplatesSlice';
import { citiesSlice } from '@/features/cities/citiesSlice';
import { bookingsSlice } from '@/features/bookings/bookingsSlice';
import { transfersSlice } from '@/features/transfers/transfersSlice';
import { excursionsSlice } from '@/features/excursions/excursionsSlice';
import { flightsSlice } from '@/features/flights/flightsSlice';
import { carsSlice } from '@/features/cars/carsSlice';
import { inquiriesSlice } from '@/features/inquiries/inquiriesSlice';

export const crudSlices: Record<string, SliceLike> = {
  clients: clientsSlice,
  providers: providersSlice,
  hotels: hotelsSlice,
  employees: employeesSlice,
  airlines: airlinesSlice,
  emailTemplates: emailTemplatesSlice,
  cities: citiesSlice,
  bookings: bookingsSlice,
  transfers: transfersSlice,
  excursions: excursionsSlice,
  flights: flightsSlice,
  cars: carsSlice,
  inquiries: inquiriesSlice,
};
