import { Types } from 'mongoose';
import { TENANT } from '../config/constants.js';
import { DEFAULT_CITIES } from './cities.js';
import { DEFAULT_MESSAGE_TEMPLATES } from './messageTemplates.js';

/**
 * Reference-data seeding (cities + WhatsApp message templates).
 *
 * Reference data is per company and seeded on demand for the SilverTours
 * anchor tenant: a collection that already holds ANY row for the company is
 * left untouched, so the seed is idempotent. Email templates are NOT part of
 * this pass - they are seeded for every company on boot by
 * `src/seeds/seedEmailTemplates.js`.
 *
 * Writes go through the raw collections (not the Mongoose models) so the
 * stored shape stays exactly what the operator seed has always produced.
 * `apply: false` performs the full read/plan and writes nothing.
 *
 * @param {import('mongodb').Db} db
 * @param {{ apply?: boolean, companyId?: string|import('mongoose').Types.ObjectId }} [options]
 * @returns {Promise<{
 *   cities: { existing: number, pending: number, inserted: number },
 *   messageTemplates: { existing: number, pending: number, inserted: number },
 *   emailTemplates: number,
 * }>}
 */
export async function seedReferenceData(db, { apply = false, companyId = TENANT.DEFAULT_COMPANY_ID } = {}) {
  const companyOid = new Types.ObjectId(companyId);
  const now = new Date().toISOString();

  const cities = await seedCities(db, companyOid, now, apply);
  const messageTemplates = await seedMessageTemplates(db, companyOid, now, apply);
  const emailTemplates = await db.collection('emailtemplates').countDocuments({ companyId: companyOid });

  return { cities, messageTemplates, emailTemplates };
}

async function seedCities(db, companyOid, now, apply) {
  const collection = db.collection('cities');
  const existing = await collection.countDocuments({ companyId: companyOid });
  if (existing > 0) return { existing, pending: 0, inserted: 0 };

  const docs = DEFAULT_CITIES.map((c) => ({
    _id: new Types.ObjectId(),
    companyId: companyOid,
    nameEn: c.en,
    nameAr: c.ar,
    createdAt: now,
    updatedAt: now,
  }));
  if (apply) await collection.insertMany(docs);
  return { existing: 0, pending: docs.length, inserted: apply ? docs.length : 0 };
}

async function seedMessageTemplates(db, companyOid, now, apply) {
  const collection = db.collection('messagetemplates');
  const existing = await collection.countDocuments({ companyId: companyOid });
  if (existing > 0) return { existing, pending: 0, inserted: 0 };

  const docs = DEFAULT_MESSAGE_TEMPLATES.map((t) => ({
    _id: new Types.ObjectId(),
    companyId: companyOid,
    id: t.id,
    name: t.name,
    kind: t.kind,
    message: t.message,
    ...(t.messageAr ? { messageAr: t.messageAr } : {}),
  }));
  if (apply) await collection.insertMany(docs);
  return { existing: 0, pending: docs.length, inserted: apply ? docs.length : 0 };
}

export default seedReferenceData;

