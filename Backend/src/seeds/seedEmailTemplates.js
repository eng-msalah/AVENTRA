import Company from '../modules/companies/models/Company.js';
import { logger } from '../utils/logger.js';
import EmailTemplate from '../modules/email/models/EmailTemplate.js';
import { Types } from 'mongoose';
import { DEFAULT_EMAIL_TEMPLATES } from './emailTemplates.js';

/**
 * Multi-tenant email-template seeding: every company owns its own copies of
 * the starter templates (reference data is per company). Companies that
 * already have ANY template of their own are left untouched.
 */
export async function seedEmailTemplates() {
  // Legacy rows (pre-multi-tenancy) may lack `kind` or still use {{x}} —
  // normalize them regardless of tenant.
  await EmailTemplate.updateMany(
    { kind: { $exists: false } },
    { $set: { kind: 'booking' } },
    { runValidators: true },
  );
  const legacy = await EmailTemplate.find({ $or: [{ subject: /\{\{/ }, { body: /\{\{/ }] });
  for (const tpl of legacy) {
    let changed = false;
    for (const field of ['subject', 'body', 'subjectAr', 'bodyAr']) {
      if (typeof tpl[field] === 'string' && tpl[field].includes('{{')) {
        tpl[field] = tpl[field].replace(/\{\{(\w+)\}\}/g, '{$1}');
        changed = true;
      }
    }
    if (changed) await tpl.save();
  }

  const companies = await Company.find({}).select('_id').lean();
  let seededCompanies = 0;
  const now = new Date().toISOString();
  for (const c of companies) {
    const count = await EmailTemplate.countDocuments({ companyId: c._id });
    if (count > 0) continue;
    await EmailTemplate.insertMany(
      DEFAULT_EMAIL_TEMPLATES.map((t) => ({
        ...t,
        _id: new Types.ObjectId(),
        companyId: c._id,
        createdAt: now,
      })),
    );
    seededCompanies += 1;
  }
  if (seededCompanies > 0) {
    logger.info(`Email templates seeded for ${seededCompanies} company(ies) without any`);
  }
}

export default seedEmailTemplates;