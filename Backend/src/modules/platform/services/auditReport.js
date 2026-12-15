import AuditLog from '../../audit/models/AuditLog.js';
import Company from '../../companies/models/Company.js';
import Subscription from '../../subscriptions/models/Subscription.js';
import { bootstrapAuditTrail } from './auditLedger.js';
import { verifyAuditChain } from './auditVerify.js';
import { bucketDays } from './platformFormat.js';

/**
 * Full audit snapshot for the panel: latest events + real statistics.
 * Seeds the derived history on first access.
 */
export async function getAuditTrail({ limit = 100 } = {}) {
  await bootstrapAuditTrail();

  const now = new Date();
  const start30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const start24 = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  const [events, totalEvents, events30d, elevated24h, elevated30d, stamps30, root] =
    await Promise.all([
      AuditLog.find({}).sort({ seq: -1 }).limit(limit).lean(),
      AuditLog.countDocuments(),
      AuditLog.countDocuments({ timestamp: { $gte: start30 } }),
      AuditLog.countDocuments({ severity: 'elevated', timestamp: { $gte: start24 } }),
      AuditLog.countDocuments({ severity: 'elevated', timestamp: { $gte: start30 } }),
      AuditLog.find({ timestamp: { $gte: start30 } }).select('timestamp severity').lean(),
      AuditLog.findOne().sort({ seq: -1 }).select('seq hash timestamp').lean(),
    ]);

  const [companiesTotal, companiesCreated30d, renewalsTotal, renewals30d, renewalsStamps] =
    await Promise.all([
      Company.countDocuments(),
      Company.countDocuments({ createdAt: { $gte: start30 } }),
      Subscription.aggregate([{ $match: { renewals: { $ne: null } } }, { $unwind: '$renewals' }, { $count: 'n' }]).then((r) => r[0]?.n ?? 0),
      Subscription.aggregate([
        { $match: { renewals: { $elemMatch: { renewedAt: { $gte: start30 } } } } },
        { $unwind: '$renewals' },
        { $match: { 'renewals.renewedAt': { $gte: start30 } } },
        { $count: 'n' },
      ]).then((r) => r[0]?.n ?? 0),
      Subscription.aggregate([
        { $match: { renewals: { $elemMatch: { renewedAt: { $gte: start30 } } } } },
        { $unwind: '$renewals' },
        { $match: { 'renewals.renewedAt': { $gte: start30 } } },
        { $project: { _id: 0, t: '$renewals.renewedAt' } },
      ]).then((r) => r.map((x) => x.t)),
    ]);

  const elevatedStamps = stamps30.filter((s) => s.severity === 'elevated').map((s) => s.timestamp);

  return {
    events,
    stats: {
      totalEvents,
      events30d,
      elevated24h,
      elevated30d,
      renewalsTotal,
      renewals30d,
      companiesTotal,
      companiesCreated30d,
      days: bucketDays(stamps30.map((s) => s.timestamp), 30),
      elevatedDays: bucketDays(elevatedStamps, 30),
      renewalsDays: bucketDays(renewalsStamps, 30),
      root: {
        seq: root?.seq ?? 0,
        hash: root?.hash ?? '0',
        updatedAt: root?.timestamp ?? null,
      },
      verify: await verifyAuditChain(),
    },
  };
}
