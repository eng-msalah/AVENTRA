import mongoose from 'mongoose';
import Announcement from '../models/Announcement.js';
import Company from '../../companies/models/Company.js';
import Employee from '../../employees/models/Employee.js';
import { connectedSocketCount } from '../../../realtime/ws.js';
import { bootstrapAnnouncements } from './announcementSeed.js';
import { serialize } from './announcementSerialization.js';
import { bucketDays } from './platformFormat.js';

/** Real DB round-trip latency — best-effort, never fails the probe. */
async function pingDb() {
  try {
    const started = process.hrtime.bigint();
    await mongoose.connection.db.admin().command({ ping: 1 });
    return Math.round(Number(process.hrtime.bigint() - started) / 1e3) / 1e3;
  } catch {
    return null;
  }
}

/**
 * Full broadcast center snapshot: the manifest rows + live statistics. Seeds
 * the store on first access, like the audit ledger does.
 */
export async function getAnnouncements() {
  await bootstrapAnnouncements();

  const docs = await Announcement.find({}).lean();
  const announcements = [];
  for (const doc of docs) announcements.push(await serialize(doc));

  const now = Date.now();
  const state = (r) => {
    if (r.status === 'archived') return 4;
    if (r.status === 'draft') return 3;
    if (r.status === 'scheduled') return 2;
    return r.pinned ? 0 : 1;
  };
  announcements.sort(
    (a, b) => state(a) - state(b) || String(b.publishedAt || b.createdAt).localeCompare(String(a.publishedAt || a.createdAt)),
  );

  const start30 = new Date(now - 30 * 86400_000).toISOString();
  const isActive = (r) => r.status === 'published' && (!r.expireAt || new Date(r.expireAt).getTime() >= now);

  const broadcastRows = announcements.filter((r) => r.status !== 'draft');
  const activeRows = announcements.filter(isActive);
  const delivered = broadcastRows.reduce((s, r) => s + r.delivered, 0);
  const acks = broadcastRows.reduce((s, r) => s + r.ackCount, 0);
  const opened = broadcastRows.reduce((s, r) => s + r.opened, 0);
  const pct = (n) => (delivered > 0 ? Math.round((n / delivered) * 1000) / 10 : 0);

  const [companies, admins] = await Promise.all([
    Company.countDocuments(),
    Employee.countDocuments({ passwordHash: { $exists: true }, role: 'admin', companyId: { $ne: null } }),
  ]);

  return {
    announcements,
    stats: {
      total: announcements.length,
      broadcasts30d: announcements.filter(
        (r) => (r.publishedAt ? r.publishedAt >= start30 : r.createdAt >= start30) && r.status !== 'draft',
      ).length,
      broadcastsTotal: broadcastRows.length,
      active: activeRows.length,
      pinned: activeRows.filter((r) => r.pinned).length,
      scheduled: announcements.filter((r) => r.status === 'scheduled').length,
      drafts: announcements.filter((r) => r.status === 'draft').length,
      archived: announcements.filter((r) => r.status === 'archived').length,
      criticalActive: activeRows.filter((r) => r.type === 'critical').length,
      maintenanceActive: activeRows.filter((r) => r.type === 'maintenance').length,
      maintenanceUpcoming: announcements.filter(
        (r) => (r.status === 'scheduled' || isActive(r)) && r.type === 'maintenance',
      ).length,
      requiresAck: activeRows.filter((r) => r.requireAck).length,
      delivered,
      acks,
      ackRate: pct(acks),
      readRate: pct(opened),
      companies,
      admins,
      delays: announcements.filter((r) => r.status === 'scheduled' && r.scheduledAt && new Date(r.scheduledAt).getTime() < now).length,
      pingMs: await pingDb(),
      sockets: connectedSocketCount(),
      days: bucketDays(
        announcements.filter((r) => r.publishedAt).map((r) => r.publishedAt),
        30,
      ),
    },
  };
}
