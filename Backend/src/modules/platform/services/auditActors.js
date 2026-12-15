import Company from '../../companies/models/Company.js';

/** Maps req.auth into the ledger's actor shape (real identity, or 'system'). */
export function actorFromAuth(auth) {
  return {
    name: auth?.name || '',
    email: auth?.email || auth?.uid || '',
    role: auth?.role || 'superadmin',
  };
}

/** Resolves a company id to the ledger's target shape (label = real name). */
export async function companyTarget(companyId) {
  const company = await Company.findById(companyId).select('name').lean();
  return {
    kind: 'company',
    label: company?.name || String(companyId),
    ref: String(companyId),
  };
}
