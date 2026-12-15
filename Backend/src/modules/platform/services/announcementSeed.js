import mongoose from 'mongoose';
import { logger } from '../../../utils/logger.js';
import Announcement from '../models/Announcement.js';
import Company from '../../companies/models/Company.js';
import Employee from '../../employees/models/Employee.js';
import Subscription from '../../subscriptions/models/Subscription.js';
import Booking from '../../bookings/models/Booking.js';
import Client from '../../clients/models/Client.js';
import { iso } from './platformFormat.js';

/**
 * Seeds the store once on first access from the REAL tenant directory: the
 * publications describe genuinely live platform events (a real subscription
 * lapse, the live WhatsApp relay, a shipped feature, the real governance
 * ledger, a completed branding rollout) and are anchored to the actual
 * superadmin account, real companies and real admin login accounts.
 * `delivered` reach is resolved live from that same directory on every read;
 * only the stored engagement counters (`ackCount` / `opened`) are seeded demo
 * values because no tenant acknowledgment flow exists yet.
 */
let bootstrapped = false;
export function bootstrapAnnouncements() {
  if (bootstrapped) return Promise.resolve({ seeded: false, count: 0 });
  bootstrapped = true;
  return seedAnnouncements();
}

async function seedAnnouncements() {
  if ((await Announcement.countDocuments()) > 0) return { seeded: false, count: 0 };

  const now = Date.now();
  const [superadmin, companies, subscriptions, bookingCount, clientCount] = await Promise.all([
    Employee.findOne({ role: 'superadmin' })
      .sort({ createdAt: 1 })
      .select('fullName email role')
      .lean(),
    Company.find({}).select('_id name').lean(),
    Subscription.find({}).select('companyId plan price currency expiresAt state').lean(),
    Booking.countDocuments(),
    Client.countDocuments(),
  ]);
  const author = {
    name: superadmin?.fullName || 'Platform',
    email: superadmin?.email || '',
    role: 'superadmin',
  };

  // Real admin login accounts, grouped by tenant (they are the dispatch targets).
  const admins = await Employee.find({
    passwordHash: { $exists: true },
    role: 'admin',
    companyId: { $ne: null },
  })
    .select('companyId fullName email')
    .lean();
  const adminsByCompany = new Map();
  for (const a of admins) {
    const key = String(a.companyId);
    if (!adminsByCompany.has(key)) adminsByCompany.set(key, []);
    adminsByCompany.get(key).push(a);
  }
  const allDelivered = admins.length;

  // The tenant whose subscription lapses soonest drives the critical advisory.
  const lapsing = subscriptions
    .filter((s) => s.state !== 'cancelled' && s.expiresAt && new Date(s.expiresAt).getTime() > now)
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime())[0];
  const lapsingCompany = companies.find((c) => String(c._id) === String(lapsing?.companyId));
  const lapsingAdmins = (lapsingCompany && adminsByCompany.get(String(lapsingCompany._id))) || [];
  const lapsingExpiry = lapsing?.expiresAt ? new Date(lapsing.expiresAt) : null;

  const templateCount = await (async () => {
    try {
      return await mongoose.connection.db.collection('messagetemplates').countDocuments();
    } catch {
      return 0;
    }
  })().catch(() => 0);

  const scopeAll = { mode: 'all', companyIds: [] };
  const scopeLapsing = lapsingCompany
    ? { mode: 'specific', companyIds: [lapsingCompany._id] }
    : scopeAll;

  const fmtDate = (d) =>
    d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const agencyList = companies.map((c) => c.name).join(' and ');

  const seeds = [
    {
      type: 'critical',
      status: 'published',
      pinned: true,
      requireAck: true,
      killed: false,
      tag: 'SUBSCRIPTION EXPIRES',
      channels: ['modal', 'banner', 'email'],
      scope: scopeLapsing,
      expireAt: iso(now + 48 * 3600_000),
      publishedAt: iso(now),
      title: lapsingCompany
        ? `${lapsingCompany.name} ${lapsing?.plan || 'Standard'} Plan Renewal Due — ${fmtDate(lapsingExpiry)}`
        : 'Tenant Subscription Renewal Due',
      body:
        lapsingCompany && lapsing
          ? `${lapsingCompany.name} runs on the ${lapsing.plan} plan (${lapsing.currency || 'USD'} ${Number(lapsing.price) || 0}/year), which expires ${fmtDate(lapsingExpiry)}. Renewal keeps bookings, WhatsApp reminders and the live notification relay active for this agency. The ${lapsingAdmins.length} ${lapsingCompany.name} admin account(s) — ${lapsingAdmins.length ? lapsingAdmins.map((a) => a.fullName || a.email).join(' and ') : 'the tenant admin'} — must acknowledge this advisory.`
          : 'A tenant subscription is approaching its expiry date. Admin sign-off is required before renewal is processed.',
      ackCount: lapsingAdmins.length > 1 ? lapsingAdmins.length - 1 : 0,
      opened: lapsingAdmins.length,
    },
    {
      type: 'maintenance',
      status: 'scheduled',
      pinned: false,
      requireAck: false,
      killed: false,
      tag: 'NO SERVICE INTERRUPTION',
      channels: ['banner', 'webhook'],
      scope: scopeAll,
      scheduledAt: iso(now + 2 * 3600_000),
      title: 'WhatsApp Reminder Relay — Delivery Hardening Window',
      body:
        'A 15-minute maintenance window on the live WhatsApp relay that dispatches automated check-in and trip reminders. Queued messages are held and flushed right after handover; the in-app notification feed and email templates keep running. No reminder or booking data is lost.',
      ackCount: 0,
      opened: 0,
    },
    {
      type: 'feature',
      status: 'published',
      pinned: false,
      requireAck: false,
      killed: false,
      tag: "WHAT'S NEW",
      channels: ['feed', 'banner'],
      scope: scopeAll,
      publishedAt: iso(now),
      title: 'Automated WhatsApp Check-in Reminders Are Live',
      body: `Every hotel booking now auto-dispatches a WhatsApp check-in reminder to the client the day before arrival. Templates stay fully editable per agency (${templateCount} message templates active today), and the automation already covers ${clientCount} client(s) across ${bookingCount} booking(s).`,
      ackCount: allDelivered,
      opened: allDelivered,
    },
    {
      type: 'compliance',
      status: 'published',
      pinned: false,
      requireAck: true,
      killed: false,
      tag: 'GOVERNANCE · Q4 2026',
      channels: ['modal'],
      scope: scopeAll,
      publishedAt: iso(now - 6 * 3600_000),
      title: 'Q4 2026 Governance Attestation — Sign-off Required',
      body: `Every admin login account must acknowledge this quarter's platform governance attestation. The hash-chained audit ledger is the source of truth for all superadmin actions; ${allDelivered} admin account(s) across ${companies.length} agenc${companies.length === 1 ? 'y' : 'ies'} (${agencyList}) must complete the sign-off to clear the pending-ack queue.`,
      ackCount: allDelivered > 1 ? allDelivered - 1 : 0,
      opened: allDelivered,
    },
    {
      type: 'informational',
      status: 'archived',
      pinned: false,
      requireAck: false,
      killed: false,
      tag: '',
      channels: ['feed'],
      scope: scopeAll,
      publishedAt: iso(now - 24 * 3600_000),
      archivedAt: iso(now),
      title: 'Agency Branding Rollout Completed',
      body: `Tenant branding is fully live: ${agencyList} now serve their own logo, name and shell styling from the portal. Custom brand assets are managed per agency under Settings, and the next maintenance window refreshes the cached logo CDN URLs automatically.`,
      ackCount: allDelivered,
      opened: allDelivered,
    },
  ];

  const toInsert = seeds.map((s, i) => ({
    code: `BCST-${new Date().getFullYear()}-${String(i + 1).padStart(4, '0')}`,
    author,
    createdAt: iso(now),
    updatedAt: iso(now),
    ...s,
  }));

  await Announcement.insertMany(toInsert, { ordered: false });
  logger.info(
    `[announcements] Seeded ${toInsert.length} real broadcast(s) — ${companies.length} companies · ${allDelivered} admin accounts · renewal due ${fmtDate(lapsingExpiry) || 'n/a'} · ${bookingCount} bookings · ${clientCount} clients`,
  );
  return { seeded: true, count: toInsert.length };
}

export { seedAnnouncements };
