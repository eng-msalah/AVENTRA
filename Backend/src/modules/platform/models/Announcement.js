import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/**
 * Platform broadcast announcement.
 *
 * A superadmin-authored dispatch to the tenant mesh: critical advisories,
 * scheduled maintenance windows, feature releases, regulatory compliance
 * and informational notices. Each row carries its dispatch code (BCST-YYYY-NNNN),
 * type/severity, life-cycle status (draft → scheduled → published → archived),
 * the dispatch channels, optional acknowledgment requirement, the target
 * audience scope and its live delivery metrics (`ackCount` / `opened` are
 * stored; the amount of tenant admins actually reached is resolved live at
 * read time from the `employees` collection).
 *
 * On publish the service broadcasts a real-time `{ type: "announcement" }`
 * push to every connected admin socket of the targeted companies (see
 * services/platform/announcementWorkflows.js + ws.js).
 */
const announcementSchema = new Schema({
  /** Human dispatch id, e.g. BCST-2026-0001. Unique per broadcast. */
  code: { type: String, required: true },
  /** Short headline shown in the banner / card. */
  title: { type: String, required: true },
  /** Full narrative body. */
  body: { type: String, default: '' },
  /** Severity family — drives the accent color + pill on the console. */
  type: {
    type: String,
    required: true,
    enum: ['critical', 'maintenance', 'feature', 'compliance', 'informational'],
    default: 'informational',
    index: true,
  },
  /** Life cycle: draft → scheduled → published → archived. */
  status: {
    type: String,
    required: true,
    enum: ['draft', 'scheduled', 'published', 'archived'],
    default: 'draft',
    index: true,
  },
  /** Small label pill on the card (e.g. "LOCK-IN REQUIREMENT"). */
  tag: { type: String, default: '' },
  /** Dispatch channels (banner / modal / email / webhook / feed). */
  channels: { type: [String], default: [] },
  /** Tenants cannot dismiss a `requireAck` broadcast until an admin signs off. */
  requireAck: { type: Boolean, default: false },
  /** Pinned top-banner treatment while active. */
  pinned: { type: Boolean, default: false },
  /** Marks a broadcast that was forcibly terminated via the killswitch. */
  killed: { type: Boolean, default: false },
  /** Target audience. mode 'all' = every tenant; 'specific' = listed companies. */
  scope: {
    type: { mode: { type: String, enum: ['all', 'specific'], default: 'all' }, companyIds: { type: [Schema.Types.ObjectId], default: [] } },
    default: () => ({ mode: 'all', companyIds: [] }),
  },
  /** When a published banner stops being active (null = no expiry). */
  expireAt: { type: Date, default: null },
  /** When a `scheduled` dispatch is due to be pushed. */
  scheduledAt: { type: Date, default: null },
  /** When it actually went live. */
  publishedAt: { type: Date, default: null },
  /** When it was archived. */
  archivedAt: { type: Date, default: null },
  /** The publishing identity (populated from the real session actor). */
  author: {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    role: { type: String, default: 'superadmin' },
  },
  /** Stored engagement counters (no real ack flow exists pre-ack-flow). */
  ackCount: { type: Number, default: 0 },
  opened: { type: Number, default: 0 },
  createdAt: { type: Date },
  updatedAt: { type: Date },
});

configureSchema(announcementSchema);

// Unique dispatch code — prevents a second broadcast adopting the same id.
announcementSchema.index({ code: 1 }, { unique: true });

export default model('Announcement', announcementSchema);