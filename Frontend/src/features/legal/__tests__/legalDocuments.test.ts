import { describe, expect, it } from 'vitest';
import { arLegal } from '@/shared/i18n/ar/legal';
import { enLegal } from '@/shared/i18n/en/legal';
import { LEGAL_DOCUMENTS } from '../legalDocuments';

describe('canonical legal document metadata', () => {
  it('keeps the four public document identities aligned with their routes', () => {
    expect(Object.keys(LEGAL_DOCUMENTS).sort()).toEqual(['dpa', 'privacy', 'sla', 'terms']);
    expect(Object.values(LEGAL_DOCUMENTS).map(({ route }) => route).sort()).toEqual([
      '/dpa', '/privacy', '/sla', '/terms',
    ]);
  });

  it('keeps English and Arabic publication-status structures in parity', () => {
    expect(Object.keys(arLegal).sort()).toEqual(Object.keys(enLegal).sort());
    expect(LEGAL_DOCUMENTS.terms.translationStatus).toEqual({ en: 'DRAFT', ar: 'DRAFT' });
    expect(LEGAL_DOCUMENTS.privacy.translationStatus).toEqual({ en: 'DRAFT', ar: 'DRAFT' });
    expect(LEGAL_DOCUMENTS.sla.translationStatus).toEqual({ en: 'DRAFT', ar: 'DRAFT' });
    expect(LEGAL_DOCUMENTS.dpa.translationStatus).toEqual({ en: 'DRAFT', ar: 'DRAFT' });
  });
});
