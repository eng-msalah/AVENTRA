import fs from 'node:fs';
import path from 'node:path';
import Company from '../../companies/models/Company.js';
import Subscription from '../../subscriptions/models/Subscription.js';
import Employee from '../../employees/models/Employee.js';
import Airline from '../../airlines/models/Airline.js';
import Booking from '../../bookings/models/Booking.js';
import Car from '../../cars/models/Car.js';
import City from '../../cities/models/City.js';
import Client from '../../clients/models/Client.js';
import EmailTemplate from '../../email/models/EmailTemplate.js';
import Excursion from '../../excursions/models/Excursion.js';
import Flight from '../../flights/models/Flight.js';
import Hotel from '../../hotels/models/Hotel.js';
import Inquiry from '../../inquiries/models/Inquiry.js';
import MessageTemplate from '../../messaging/models/MessageTemplate.js';
import Notification from '../../notifications/models/Notification.js';
import Provider from '../../providers/models/Provider.js';
import Roles from '../../roles/models/Role.js';
import SavedValues from '../../saved-values/models/SavedValues.js';
import Settings from '../../settings/models/Settings.js';
import StateMeta from '../../state/models/StateMeta.js';
import Transfer from '../../transfers/models/Transfer.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { uploadDir } from '../../files/services/fileStorage.js';
import { NotFoundError } from '../../../errors/AppError.js';
import { directorySize } from './superAdminHelpers.js';

export class CompanyDeletionWorkflows {
  /**
   * Permanently deletes a company and EVERY piece of data linked to it.
   * This is a hard, irreversible delete â€” intended as a last resort for
   * platform operators who want to wipe a tenant entirely. Every tenant-
   * scoped collection is cascade-removed alongside the Company document
   * itself, and the tenant's uploaded files on disk are removed too.
   */
  static async deleteCompany(companyId) {
    if (!isObjectIdHex(companyId)) {
      throw new NotFoundError('Company', companyId);
    }
    const oid = toObjectId(companyId);
    const company = await Company.findById(oid).lean();
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    // Every collection that can hold company-scoped rows. All MongoDB
    // collection names below are the ACTUAL Mongo collection names (as used
    // by the legacy writers and the company-backfill migration), lowercased
    // and pluralized â€” NOT the camelCase Mongoose model names.
    //
    //    name                       name                     name
    //    -------------------------  ------------------------  -------------
    //    airlines                    cars                     providers
    //    bookings                    cities                   roles
    //    clients                     employees                savedvalues
    //    emailtemplates              excursions               settings
    //    flights                     hotels                   statemetas
    //    inquiries                   message_templates        subscriptions
    //    transfers
    //
    // Every entry is deleted with BOTH filter shapes so that legacy rows
    // whose id field is stored as a hex string (string-to-objectid migration,
    // raw drivers, pre-refactor writes) are wiped as well as ObjectId rows.
    const scopedModels = [
      Airline,
      Booking,
      Car,
      City,
      Client,
      EmailTemplate,
      Employee,
      Excursion,
      Flight,
      Hotel,
      Inquiry,
      MessageTemplate,
      Notification,
      Provider,
      Roles,
      SavedValues,
      Settings,
      StateMeta,
      Subscription,
      Transfer,
    ];

    const hex = String(companyId).toLowerCase();
    // Native driver ops bypass Mongoose casting, so rows whose companyId is
    // stored as an ObjectId AND legacy rows storing it as a hex string are
    // both matched (a schema-typed deleteMany would cast both to ObjectId and
    // silently skip the string rows).
    const ownerFilter = { companyId: { $in: [oid, hex] } };

    let rowsRemoved = 0;
    await Promise.all(
      scopedModels.map(async (Model) => {
        const res = await Model.collection.deleteMany(ownerFilter);
        rowsRemoved += res.deletedCount || 0;
      }),
    );

    // Remove the tenant's uploaded files from disk (hotel photos, rate
    // sheets, etc.) stored under uploads/c/<companyId> â€” mirror the same
    // layout used by modules/files/routes/photoRoutes.js.
    let uploadBytesRemoved = 0;
    let tenantDir = null;
    try {
      tenantDir = path.join(uploadDir(), 'c', hex);
      if (fs.existsSync(tenantDir)) {
        const stats = fs.statSync(tenantDir);
        uploadBytesRemoved = stats.isDirectory()
          ? directorySize(tenantDir)
          : stats.size;
        fs.rmSync(tenantDir, { recursive: true, force: true });
      }
    } catch {
      // A failure to clean up files must never block the DB deletion.
    }

    // Remove the company document itself, last.
    await Company.deleteOne({ _id: oid });

    return {
      ok: true,
      message: 'Company and all related data deleted',
      removed: {
        company: 1,
        rows: rowsRemoved,
        tableNames: scopedModels.map((M) => M.collection.collectionName),
        uploadDirectoryRemoved: tenantDir && !fs.existsSync(tenantDir),
        uploadBytesRemoved,
      },
    };
  }
}

export default CompanyDeletionWorkflows;
