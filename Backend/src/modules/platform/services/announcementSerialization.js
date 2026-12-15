import Company from '../../companies/models/Company.js';
import Employee from '../../employees/models/Employee.js';
import { toObjectId } from '../../../database/helpers.js';
import { iso } from './platformFormat.js';

const TYPE_ORDER = ['critical', 'maintenance', 'feature', 'compliance', 'informational'];

/** Resolves which companies an announcement targets + how many admins it reaches. */
async function resolveAudience(doc) {
  const specific =
    doc.scope?.mode === 'specific' &&
    Array.isArray(doc.scope?.companyIds) &&
    doc.scope.companyIds.length > 0;
  const ids = specific
    ? doc.scope.companyIds.map((id) => toObjectId(String(id))).filter(Boolean)
    : null;

  const companies = await Company.find(ids && ids.length ? { _id: { $in: ids } } : {})
    .select('_id name')
    .lean();
  const companyIds = companies.map((c) => String(c._id));
  const oids = companyIds.map((id) => toObjectId(id)).filter(Boolean);
  const totalAdmins = oids.length
    ? await Employee.countDocuments({
        passwordHash: { $exists: true },
        role: 'admin',
        companyId: { $in: oids },
      })
    : 0;

  const label =
    specific && ids && ids.length
      ? `${totalAdmins} admin${totalAdmins === 1 ? '' : 's'} · ${companies
          .map((c) => c.name)
          .join(', ')}`
      : `All ${companies.length} agenc${companies.length === 1 ? 'y' : 'ies'}`;

  return { companyIds, companies, totalAdmins, label };
}

/** Shapes one stored doc into the API row (live audience + derived rates). */
async function serialize(doc) {
  const audience = await resolveAudience(doc);
  const delivered = audience.totalAdmins;
  const ackCount = Number(doc.ackCount) || 0;
  const opened = Number(doc.opened) || 0;
  const pct = (n) => (delivered > 0 ? Math.round((n / delivered) * 1000) / 10 : 0);
  return {
    _id: String(doc._id),
    code: doc.code,
    title: doc.title,
    body: doc.body || '',
    type: doc.type,
    status: doc.status,
    tag: doc.tag || null,
    pinned: Boolean(doc.pinned),
    killed: Boolean(doc.killed),
    requireAck: Boolean(doc.requireAck),
    channels: doc.channels || [],
    scope: {
      mode: doc.scope?.mode || 'all',
      companyIds: (doc.scope?.companyIds || []).map((id) => String(id)),
    },
    audienceLabel: audience.label,
    delivered,
    ackCount,
    opened,
    ackRate: pct(ackCount),
    readRate: pct(opened),
    pendingAck: Math.max(0, delivered - ackCount),
    author: doc.author || { name: '', email: '', role: 'superadmin' },
    expireAt: iso(doc.expireAt),
    scheduledAt: iso(doc.scheduledAt),
    publishedAt: iso(doc.publishedAt),
    archivedAt: iso(doc.archivedAt),
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}

export { TYPE_ORDER, resolveAudience, serialize };
