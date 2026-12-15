import MessageTemplate from '../../messaging/models/MessageTemplate.js';
import { isObjectIdHex, toObjectId } from '../../../database/helpers.js';
import { buildReminderParts, REMINDER_DEFAULT_BODY } from '../../../utils/reminderMessage.js';

/**
 * Editable check-in reminder template (kind 'reminder').
 *
 * The reminder message is a normal WhatsApp message template like the booking /
 * transfer / excursion / flight ones, so the dashboard WhatsApp-templates
 * editor is its home. When a company has a `kind: 'reminder'` template, every
 * producer (the 48h cron job, the notification contact refresher, and the web
 * bell) composes the message from it; otherwise they all fall back to the
 * hard-coded `buildReminderMessage` default. The shipped default template is
 * the same `REMINDER_DEFAULT_BODY` the built-in message interpolates, so it
 * renders byte-identical to the hard-coded default.
 *
 * Missing / unknown placeholders are replaced with '' and fully-blank blocks
 * are stripped, mirroring the built-in builder.
 */

/**
 * Starter template shipped on a fresh install (and editable in the dashboard).
 */
export const DEFAULT_REMINDER_TEMPLATE = {
  id: 'reminder-default',
  name: 'Check-in Reminder',
  kind: 'reminder',
  message: REMINDER_DEFAULT_BODY.en,
  messageAr: REMINDER_DEFAULT_BODY.ar,
};

/**
 * Interpolate a reminder template for a booking. Returns '' when the input is
 * empty or the payload produces no content.
 */
export function buildReminderFromTemplate(templateText, snap, booking, lang = 'en') {
  if (!templateText) return '';
  const parts = buildReminderParts(snap, booking, lang);
  const filled = templateText.replace(/\{(\w+)\}/g, (_, key) => parts[key] ?? '');
  return filled
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .join('\n\n');
}

/** The company's active reminder template (first `kind: 'reminder'`), or null. */
export async function loadReminderTemplate(companyId) {
  if (!companyId || !isObjectIdHex(String(companyId))) return null;
  return MessageTemplate.findOne({
    companyId: toObjectId(companyId),
    kind: 'reminder',
  })
    .sort({ _id: 1 })
    .lean()
    .catch(() => null);
}

/** First reminder template per company, keyed by companyId string. */
export async function loadReminderTemplatesByCompany(companyIds) {
  const ids = [
    ...new Set(
      (companyIds || [])
        .filter((c) => c && isObjectIdHex(String(c)))
        .map((c) => toObjectId(c)),
    ),
  ];
  if (ids.length === 0) return new Map();
  const templates = await MessageTemplate.find({
    companyId: { $in: ids },
    kind: 'reminder',
  })
    .sort({ _id: 1 })
    .lean();
  const map = new Map();
  for (const t of templates) {
    if (!map.has(String(t.companyId))) map.set(String(t.companyId), t);
  }
  return map;
}