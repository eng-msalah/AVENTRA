import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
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
import AuthService from '../../auth/services/authService.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { AUTH } from '../../../config/constants.js';
import { env } from '../../../config/env.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../errors/AppError.js';
import { lineProfit } from '../../finance/services/profit.js';

/**
 * Platform-level company management for the Super Admin panel.
 *
 * Unlike every other service these calls intentionally ignore tenant
 * scoping â€” they are guarded by `requireSuperadmin` (see
 * http/middleware/auth.js) and operate across all tenants.
 *
 * There is no soft-delete button: companies are deactivated (`active: false`)
 * to block their logins/API calls while keeping data, and a separate
 * "Delete" action performs a HARD, irreversible wipe (see deleteCompany)
 * that removes the tenant and every piece of data linked to it.
 *
 * Accounts live in the `employees` collection alongside the staff directory.
 */
import { addDuration, normalizeExpiryInput, editsStateToManual, directorySize } from './superAdminHelpers.js';

export class SystemWorkflows {
  static async systemHealth() {
    const conn = mongoose.connection;
    const readyState = conn.readyState; // 0 disconnected Â· 1 connected Â· 2 connecting Â· 3 disconnecting
    const connected = readyState === 1;

    // Real DB round-trip latency â€” best-effort, never fails the probe.
    let pingMs = null;
    if (connected && conn.db) {
      try {
        const started = process.hrtime.bigint();
        await conn.db.admin().command({ ping: 1 });
        pingMs = Number(process.hrtime.bigint() - started) / 1e6;
      } catch {
        pingMs = null;
      }
    }

    // Real MongoDB server + storage telemetry â€” best-effort, never fails.
    let mongod = null;
    let dbStats = null;
    let collections = [];
    if (connected && conn.db) {
      try {
        const ss = await conn.db.admin().serverStatus();
        mongod = {
          host: ss.host || null,
          version: ss.version || null,
          uptimeSeconds: ss.uptime || null,
          memMb: {
            resident: ss.mem?.resident ?? null,
            virtual: ss.mem?.virtual ?? null,
          },
          connections: {
            current: ss.connections?.current ?? null,
            available: ss.connections?.available ?? null,
            totalCreated: ss.connections?.totalCreated ?? null,
          },
          opcounters: {
            insert: ss.opcounters?.insert ?? null,
            query: ss.opcounters?.query ?? null,
            update: ss.opcounters?.update ?? null,
            delete: ss.opcounters?.delete ?? null,
            command: ss.opcounters?.command ?? null,
          },
        };
      } catch {
        mongod = null;
      }
      try {
        dbStats = await conn.db.stats();
      } catch {
        dbStats = null;
      }
      try {
        const names = await conn.db.listCollections().toArray();
        collections = (
          await Promise.all(
            names.map(async (c) => {
              try {
                const s = await conn.db.command({ collStats: c.name });
                return {
                  name: c.name,
                  count: s.count ?? 0,
                  size: s.size ?? 0,
                  storageSize: s.storageSize ?? 0,
                  avgObjSize: s.avgObjSize ?? 0,
                  nindexes: s.nindexes ?? 0,
                  totalIndexSize: s.totalIndexSize ?? 0,
                };
              } catch {
                return null;
              }
            }),
          )
        )
          .filter(Boolean)
          .sort((a, b) => b.storageSize - a.storageSize);
      } catch {
        collections = [];
      }
    }

    const count = (Model) => Model.estimatedDocumentCount().catch(() => 0);

    const [
      companies,
      employees,
      bookings,
      transfers,
      excursions,
      flights,
      clients,
      hotels,
      providers,
      cities,
      airlines,
      subscriptions,
    ] = await Promise.all([
      count(Company),
      count(Employee),
      count(Booking),
      count(Transfer),
      count(Excursion),
      count(Flight),
      count(Client),
      count(Hotel),
      count(Provider),
      count(City),
      count(Airline),
      count(Subscription),
    ]);

    const uptimeSeconds = process.uptime();
    const cpuCount = os.cpus().length || 1;
    const cpu = process.cpuUsage();
    // Average CPU load since process start, normalised across all cores.
    const cpuPct =
      uptimeSeconds > 0
        ? Math.min(
            100,
            ((cpu.user + cpu.system) / 1e6 / (uptimeSeconds * cpuCount)) * 100,
          )
        : 0;
    const mem = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();

    return {
      status: connected ? 'operational' : 'degraded',
      timestamp: new Date().toISOString(),
      startedAt: new Date(Date.now() - uptimeSeconds * 1000).toISOString(),
      uptimeSeconds,
      environment: env.server.nodeEnv(),
      version: env.server.packageVersion(),
      process: {
        pid: process.pid,
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        cpuPct,
        memory: {
          rss: mem.rss,
          heapUsed: mem.heapUsed,
          heapTotal: mem.heapTotal,
          external: mem.external,
        },
      },
      host: {
        cpus: cpuCount,
        loadAvg: os.loadavg(),
        totalMem,
        freeMem,
        usedMemPct:
          totalMem > 0 ? ((totalMem - freeMem) / totalMem) * 100 : 0,
        uptimeSeconds: os.uptime(),
      },
      database: {
        connected,
        readyState,
        name: conn.name || null,
        host: conn.host || null,
        pingMs,
        mongod,
        stats: dbStats
          ? {
              collections: dbStats.collections ?? null,
              objects: dbStats.objects ?? null,
              dataSize: dbStats.dataSize ?? null,
              storageSize: dbStats.storageSize ?? null,
              indexes: dbStats.indexes ?? null,
              indexSize: dbStats.indexSize ?? null,
              totalSize: dbStats.totalSize ?? null,
              fsUsedSize: dbStats.fsUsedSize ?? null,
              fsTotalSize: dbStats.fsTotalSize ?? null,
            }
          : null,
      },
      collections,
      data: {
        companies,
        employees,
        bookings,
        transfers,
        excursions,
        flights,
        clients,
        hotels,
        providers,
        cities,
        airlines,
        subscriptions,
      },
    };
  }
}

export default SystemWorkflows;
