import Announcement from '../models/Announcement.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { broadcastToCompanySet } from '../../../realtime/ws.js';
import { NotFoundError, ValidationError } from '../../../errors/AppError.js';
import { serialize } from './announcementSerialization.js';

/** Next dispatch code: BCST-<year>-<count+1 zero padded to 4>. */
async function nextCode() {
  const year = new Date().getFullYear();
  const count = await Announcement.countDocuments();
  return `BCST-${year}-${String(count + 1).padStart(4, '0')}`;
}

/**
 * Creates a broadcast. `status` 'draft' | 'scheduled' | 'published' drives the
 * initial life-cycle state; a published creation is pushed to the mesh
 * immediately. Returns the serialized row.
 */
export async function createAnnouncement(input, actor) {
  const status = input.status || 'draft';
  if (status === 'scheduled' && !input.scheduledAt) {
    throw new ValidationError('A scheduled broadcast requires a scheduledAt timestamp');
  }

  const now = new Date().toISOString();
  const doc = await Announcement.create({
    code: await nextCode(),
    title: String(input.title).trim(),
    body: String(input.body || '').trim(),
    type: input.type || 'informational',
    status,
    tag: String(input.tag || '').trim() || '',
    channels: Array.isArray(input.channels) ? input.channels : [],
    requireAck: Boolean(input.requireAck),
    pinned: Boolean(input.pinned),
    scope: normalizeScope(input.scope),
    expireAt: input.expireAt || null,
    scheduledAt: status === 'scheduled' ? input.scheduledAt : input.scheduledAt || null,
    publishedAt: status === 'published' ? now : null,
    author: actor || { name: 'Platform', email: '', role: 'superadmin' },
    killed: false,
    ackCount: 0,
    opened: 0,
    createdAt: now,
    updatedAt: now,
  });

  const row = await serialize(doc);
  if (row.status === 'published') await broadcastRow(row);
  return row;
}

/** PATCH surface for edit + life-cycle actions. Returns { row, kind }. */
export async function updateAnnouncement(id, input) {
  if (!isObjectIdHex(id)) throw new NotFoundError('Announcement', id);
  const doc = await Announcement.findById(id);
  if (!doc) throw new NotFoundError('Announcement', id);

  const action = input.action || 'edit';
  const now = new Date().toISOString();

  if (action === 'publish') {
    doc.status = 'published';
    doc.publishedAt = now;
    doc.scheduledAt = null;
  } else if (action === 'archive') {
    doc.status = 'archived';
    doc.archivedAt = now;
  } else if (action === 'killswitch') {
    doc.status = 'archived';
    doc.archivedAt = now;
    doc.killed = true;
  } else if (action === 'reschedule') {
    if (!input.scheduledAt) throw new ValidationError('Reschedule requires a scheduledAt timestamp');
    doc.status = 'scheduled';
    doc.scheduledAt = input.scheduledAt;
    doc.publishedAt = null;
  } else {
    // Plain edit — whitelisted fields only, status untouched.
    if (input.title !== undefined) doc.title = String(input.title).trim();
    if (input.body !== undefined) doc.body = String(input.body).trim();
    if (input.type !== undefined) doc.type = input.type;
    if (input.tag !== undefined) doc.tag = String(input.tag).trim();
    if (input.channels !== undefined) doc.channels = Array.isArray(input.channels) ? input.channels : [];
    if (input.requireAck !== undefined) doc.requireAck = Boolean(input.requireAck);
    if (input.pinned !== undefined) doc.pinned = Boolean(input.pinned);
    if (input.scope !== undefined) doc.scope = normalizeScope(input.scope);
    if (input.expireAt !== undefined) doc.expireAt = input.expireAt || null;
    if (input.scheduledAt !== undefined) doc.scheduledAt = input.scheduledAt || null;
  }

  doc.updatedAt = now;
  await doc.save();
  const row = await serialize(doc);
  if (action === 'publish') await broadcastRow(row);
  return { row, kind: action };
}

/** Permanently removes a non-live broadcast (drafts + future schedules only). */
export async function deleteAnnouncement(id) {
  if (!isObjectIdHex(id)) throw new NotFoundError('Announcement', id);
  const doc = await Announcement.findById(id).lean();
  if (!doc) throw new NotFoundError('Announcement', id);
  if (doc.status === 'published') {
    throw new ValidationError('A live broadcast cannot be deleted — archive it instead');
  }
  await Announcement.deleteOne({ _id: doc._id });
  return { id: String(doc._id), code: doc.code };
}

/**
 * Pushes a serialized announcement to the connected admin sockets of every
 * targeted company via `{ type: "announcement" }`. Company web clients
 * ignore the message type gracefully; the push is the real mesh dispatch.
 */
async function broadcastRow(row) {
  if (!row || row.status !== 'published') return;
  const scope = row.scope?.mode === 'specific' ? row.scope.companyIds : null;
  broadcastToCompanySet(scope, JSON.stringify({ type: 'announcement', payload: row }));
}

function normalizeScope(scope) {
  if (scope && scope.mode === 'specific' && Array.isArray(scope.companyIds) && scope.companyIds.length) {
    const oids = scope.companyIds.map((id) => toObjectId(String(id))).filter(Boolean);
    if (oids.length) return { mode: 'specific', companyIds: oids };
  }
  return { mode: 'all', companyIds: [] };
}
