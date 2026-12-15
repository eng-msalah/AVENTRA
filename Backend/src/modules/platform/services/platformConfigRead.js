import mongoose from 'mongoose';
import PlatformConfig, { PLATFORM_CONFIG_ID } from '../models/PlatformConfig.js';
import Company from '../../companies/models/Company.js';
import Employee from '../../employees/models/Employee.js';
import Subscription from '../../subscriptions/models/Subscription.js';
import Booking from '../../bookings/models/Booking.js';
import Client from '../../clients/models/Client.js';
import Announcement from '../models/Announcement.js';
import { connectedSocketCount } from '../../../realtime/ws.js';
import { bootstrapPlatformConfig } from './platformConfigSeed.js';
import { auditRoot, buildConnectors, buildQuotas } from './platformConfigViews.js';
import { iso } from './platformFormat.js';

/** The complete governance deck: persisted config + live platform snapshot. */
export async function getPlatformSettings() {
  await bootstrapPlatformConfig();
  const doc = await PlatformConfig.findById(PLATFORM_CONFIG_ID).lean();

  const [
    companies,
    employees,
    admins,
    subscriptions,
    bookings,
    clients,
    hotels,
    excursions,
    cities,
    scheduledMaintenance,
    audit,
    sockets,
  ] = await Promise.all([
    Company.countDocuments(),
    Employee.countDocuments(),
    Employee.countDocuments({ passwordHash: { $exists: true }, role: 'admin', companyId: { $ne: null } }),
    Subscription.countDocuments(),
    Booking.countDocuments(),
    Client.countDocuments(),
    mongoose.connection.collection('hotels').countDocuments().catch(() => 0),
    mongoose.connection.collection('excursions').countDocuments().catch(() => 0),
    mongoose.connection.collection('cities').countDocuments().catch(() => 0),
    Announcement.find({ type: 'maintenance' })
      .select('code title status scheduledAt publishedAt')
      .sort({ createdAt: -1 })
      .limit(4)
      .lean(),
    auditRoot(),
    connectedSocketCount(),
  ]);

  const { connectors, health, expiring } = await buildConnectors();
  const quotas = await buildQuotas();

  const db = health.database;
  const stats = db.stats;
  const mongo = db.mongod;
  const frozen = Boolean(doc.featureFlags?.readOnlyFreeze);

  return {
    config: {
      security: {
        mfaEnabled: Boolean(doc.security?.mfaEnabled),
        sessionTimeoutMinutes: Number(doc.security?.sessionTimeoutMinutes) || 15,
        impersonationEnabled: Boolean(doc.security?.impersonationEnabled),
        cidrRules: (doc.security?.cidrRules || []).map((r) => ({
          country: r.country || '',
          cidr: r.cidr || '',
          label: r.label || '',
        })),
      },
      featureFlags: {
        whatsappAutomation: Boolean(doc.featureFlags?.whatsappAutomation),
        tenantBranding: Boolean(doc.featureFlags?.tenantBranding),
        readOnlyFreeze: frozen,
        publicSandbox: Boolean(doc.featureFlags?.publicSandbox),
      },
      retentionYears: Number(doc.retentionYears) || 7,
      version: doc.version || '4.9',
      commitHash: doc.commitHash || '',
      updatedBy: doc.updatedBy || '',
      updatedAt: iso(doc.updatedAt),
    },
    live: {
      companies,
      employees,
      admins,
      subscriptions,
      bookings,
      clients,
      hotels,
      excursions,
      cities,
      sockets,
      geoRules: doc.security?.cidrRules?.length ?? 0,
      audit,
      expiring: expiring
        ? {
            name: expiring.name,
            plan: expiring.plan || 'Standard',
            price: expiring.price || 0,
            currency: expiring.currency || 'USD',
            expiresAt: iso(expiring.expiresAt),
          }
        : null,
      connectors,
      quotas,
      scheduledMaintenance: scheduledMaintenance.map((a) => ({
        code: a.code,
        title: a.title,
        status: a.status,
        scheduledAt: iso(a.scheduledAt),
        publishedAt: iso(a.publishedAt),
      })),
      environment: health.environment,
      node: health.process.node,
      health: {
        status: health.status,
        pingMs: db.pingMs,
        mongodVersion: mongo?.version,
        collections: stats?.collections ?? 0,
        objects: stats?.objects ?? 0,
        dataSize: stats?.dataSize ?? 0,
        storageSize: stats?.storageSize ?? 0,
        totalSize: stats?.totalSize ?? 0,
        indexes: stats?.indexes ?? 0,
        fsUsedPct: stats?.fsTotalSize ? ((stats.fsUsedSize ?? 0) / stats.fsTotalSize) * 100 : 0,
        connections: mongo ? `${mongo.connections.current}/${mongo.connections.current + mongo.connections.available}` : '—',
      },
      tenantPlacement: quotas.map((q) => ({ name: q.company, seats: q.seats, total: q.total })),
    },
  };
}
