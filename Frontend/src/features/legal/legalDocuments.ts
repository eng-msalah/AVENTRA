/** Canonical public legal-document identity and publication state.
 *
 * No approved content or version metadata has been supplied. Keep these
 * documents in DRAFT until an authorized owner approves the exact content.
 */
export type LegalDocumentId = 'terms' | 'privacy' | 'sla' | 'dpa';
export type LegalDocumentStatus = 'DRAFT' | 'APPROVED' | 'PUBLISHED';

export type LegalDocument = {
  id: LegalDocumentId;
  route: `/terms` | `/privacy` | `/sla` | `/dpa`;
  status: LegalDocumentStatus;
  revision: string | null;
  effectiveDate: string | null;
  contentHash: string | null;
  translationStatus: Readonly<Record<'en' | 'ar', LegalDocumentStatus>>;
};

export const LEGAL_DOCUMENTS: Readonly<Record<LegalDocumentId, LegalDocument>> = {
  terms: {
    id: 'terms',
    route: '/terms',
    status: 'DRAFT',
    revision: null,
    effectiveDate: null,
    contentHash: null,
    translationStatus: { en: 'DRAFT', ar: 'DRAFT' },
  },
  privacy: {
    id: 'privacy',
    route: '/privacy',
    status: 'DRAFT',
    revision: null,
    effectiveDate: null,
    contentHash: null,
    translationStatus: { en: 'DRAFT', ar: 'DRAFT' },
  },
  sla: {
    id: 'sla',
    route: '/sla',
    status: 'DRAFT',
    revision: null,
    effectiveDate: null,
    contentHash: null,
    translationStatus: { en: 'DRAFT', ar: 'DRAFT' },
  },
  dpa: {
    id: 'dpa',
    route: '/dpa',
    status: 'DRAFT',
    revision: null,
    effectiveDate: null,
    contentHash: null,
    translationStatus: { en: 'DRAFT', ar: 'DRAFT' },
  },
};
