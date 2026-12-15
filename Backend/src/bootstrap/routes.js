import express from 'express';
import { createCrudRouter } from '../data-foundation/crudRoutes.js';
import { bookingsAfterDelete, employeesAfterDelete, employeesBeforeSave } from '../data-foundation/crudHooks.js';
import { processSingleBooking } from '../modules/bookings/services/checkInReminderProcessor.js';
import { notifyRecordCreated } from '../modules/notifications/services/recordCreatedNotification.js';
import { toEmployeeJson } from '../utils/employeeSerialize.js';
import { bookingErrors } from '../modules/bookings/services/bookingValidation.js';
import { requireUploadAccess } from '../http/middleware/uploadAuth.js';

import { healthRouter } from '../modules/health/routes/healthRoutes.js';
import { authRouter } from '../modules/auth/routes/authRoutes.js';
import { stateRouter } from '../modules/sync/routes/stateRoutes.js';
import { superadminRouter } from '../modules/superadmin/routes/superadminRoutes.js';
import { photoRouter, uploadDir } from '../modules/files/routes/photoRoutes.js';
import { uploadRouter } from '../modules/files/routes/uploadRoutes.js';
import { companyRouter } from '../modules/companies/routes/companyRoutes.js';
import { employeeStatsRouter } from '../modules/employees/routes/employeeStatsRoutes.js';
import { hotelStatsRouter } from '../modules/hotels/routes/hotelStatsRoutes.js';
import { reportRouter } from '../modules/reports/routes/reportRoutes.js';
import { notificationRouter } from '../modules/notifications/routes/notificationRoutes.js';

import Booking from '../modules/bookings/models/Booking.js';
import Transfer from '../modules/transfers/models/Transfer.js';
import Car from '../modules/cars/models/Car.js';
import Provider from '../modules/providers/models/Provider.js';
import Excursion from '../modules/excursions/models/Excursion.js';
import Airline from '../modules/airlines/models/Airline.js';
import Flight from '../modules/flights/models/Flight.js';
import Client from '../modules/clients/models/Client.js';
import Hotel from '../modules/hotels/models/Hotel.js';
import Employee from '../modules/employees/models/Employee.js';
import City from '../modules/cities/models/City.js';
import EmailTemplate from '../modules/email/models/EmailTemplate.js';

const SCOPED_BY_BOOKED_BY = {
  mode: 'scoped',
  ownerField: 'bookedById',
  ownerNameField: 'bookedBy',
};

export function registerRoutes(app) {
  // Hotel photos, company logos and rate sheets written to disk are served
  // back to the browser — but only to a signed-in session that owns them
  // (SEC-001). The gate rejects anonymous requests with 401, denies a session
  // from one company any path under another company with 403, and allowlists
  // the servable directories; express.static then streams the file itself.
  app.use(
    '/uploads',
    requireUploadAccess(),
    express.static(uploadDir(), { index: false, dotfiles: 'ignore' }),
  );

  // Custom feature routes are registered BEFORE the generic collection
  // routers below. Express matches mount paths in registration order, so a
  // literal segment (e.g. /api/hotels/photos, /api/hotels/:id/stats) must be
  // reachable before the generic /:id handler on the same prefix.

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/superadmin', superadminRouter);
  app.use('/api/hotels', photoRouter);
  app.use('/api/hotels', hotelStatsRouter);
  app.use('/api/uploads', uploadRouter);
  app.use('/api/company', companyRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/employees', employeeStatsRouter);
  app.use('/api/state', stateRouter);
  app.use('/api/reports', reportRouter);

  // Generic collection routers (one per feature). Registered last so custom
  // routes on the same prefix win path precedence.

  app.use('/api/bookings', createCrudRouter('bookings', {
    model: Booking,
    afterSave: processSingleBooking,
    afterCreate: (record) => notifyRecordCreated('bookings', record),
    afterDelete: bookingsAfterDelete,
    access: SCOPED_BY_BOOKED_BY,
    uniqueNumber: { field: 'bookingNumber', kind: 'booking' },
    validateInput: (raw, { partial } = {}) => bookingErrors(raw, { requireRequired: !partial }),
  }));
  app.use('/api/transfers', createCrudRouter('transfers', {
    model: Transfer,
    afterCreate: (record) => notifyRecordCreated('transfers', record),
    access: SCOPED_BY_BOOKED_BY,
    uniqueNumber: { field: 'transferNumber', kind: 'transfer' },
  }));
  app.use('/api/cars', createCrudRouter('cars', { model: Car }));
  app.use('/api/providers', createCrudRouter('providers', { model: Provider, uniqueEntity: 'providers' }));
  app.use('/api/excursions', createCrudRouter('excursions', {
    model: Excursion,
    afterCreate: (record) => notifyRecordCreated('excursions', record),
    access: SCOPED_BY_BOOKED_BY,
    uniqueNumber: { field: 'excursionNumber', kind: 'excursion' },
  }));
  app.use('/api/airlines', createCrudRouter('airlines', { model: Airline, uniqueEntity: 'airlines' }));
  app.use('/api/flights', createCrudRouter('flights', {
    model: Flight,
    afterCreate: (record) => notifyRecordCreated('flights', record),
    access: SCOPED_BY_BOOKED_BY,
    uniqueNumber: { field: 'flightNumber', kind: 'flight' },
  }));
  app.use('/api/clients', createCrudRouter('clients', {
    model: Client,
    access: { mode: 'scoped', ownerField: 'createdById', scopeReads: false },
    uniqueEntity: 'clients',
  }));

  app.use('/api/hotels', createCrudRouter('hotels', { model: Hotel, uniqueEntity: 'hotels' }));
  app.use('/api/employees', createCrudRouter('employees', {
    model: Employee,
    serialize: toEmployeeJson,
    beforeSave: employeesBeforeSave,
    afterDelete: employeesAfterDelete,
  }));
  app.use('/api/cities', createCrudRouter('cities', { model: City, uniqueEntity: 'cities' }));
  app.use('/api/email-templates', createCrudRouter('email_templates', { model: EmailTemplate }));
}
