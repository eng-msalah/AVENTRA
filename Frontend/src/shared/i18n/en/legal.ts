import type { Dictionary } from '../types';

/** Public legal-page navigation and publication-status messages. */
export const enLegal = {
  'terms.backToApp': 'Back to app',
  'terms.header.archive': 'Legal documents //',
  'terms.header.effective': 'AWAITING LEGAL REVIEW',
  'terms.header.dpa': 'Data Processing Agreement',
  'terms.doc.badge': 'PUBLICATION STATUS',
  'terms.doc.title': 'Legal document',
  'terms.doc.subtitle': 'AVENTRA legal information',
  'terms.preview.title': 'Awaiting legal review',
  'terms.preview.message':
    'This document is not published. Its content is awaiting review and approval by an authorized legal owner.',
  'terms.preview.contact': 'No approved document content or version is available.',
  'terms.preview.status': 'Acceptance is unavailable. Viewing this page does not record acceptance.',
  'terms.toc.title': 'Document status',
  'terms.footer.brand': 'AVENTRA legal documents',
  'terms.footer.note': 'Legal documents are being prepared for authorized review.',
  'terms.footer.audit': 'UNPUBLISHED // NO ACCEPTANCE AVAILABLE',
  'terms.footer.copyright': 'AVENTRA is the product brand. Contracting entity details are pending authorized review.',
  'terms.footer.terms': 'Terms of Service',
  'terms.footer.privacy': 'Privacy Notice',
  'terms.footer.sla': 'Service Level Agreement',
  'privacy.doc.title': 'Privacy Notice',
  'privacy.doc.subtitle': 'AVENTRA privacy information',
  'sla.doc.title': 'Service Level Agreement',
  'sla.doc.subtitle': 'AVENTRA service-level information',
  'dpa.doc.title': 'Data Processing Agreement',
  'dpa.doc.subtitle': 'AVENTRA data-processing information',
} satisfies Dictionary;

/** Every translation key owned by the `legal` namespace. */
export type EnLegalKey = keyof typeof enLegal;
