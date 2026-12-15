// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LegalPage from '../LegalPage';
import { LEGAL_DOCUMENTS } from '../../legalDocuments';

const { i18nState } = vi.hoisted(() => ({ i18nState: { dir: 'ltr' as 'ltr' | 'rtl' } }));

vi.mock('@/shared/hooks/useI18n', () => ({
  useI18n: () => ({
    dir: i18nState.dir,
    t: (key: string) => ({
      'terms.header.effective': 'AWAITING LEGAL REVIEW',
      'terms.doc.badge': 'PUBLICATION STATUS',
      'terms.doc.title': 'Terms of Service',
      'terms.doc.subtitle': 'AVENTRA terms information',
      'privacy.doc.title': 'Privacy Notice',
      'privacy.doc.subtitle': 'AVENTRA privacy information',
      'sla.doc.title': 'Service Level Agreement',
      'sla.doc.subtitle': 'AVENTRA service information',
      'dpa.doc.title': 'Data Processing Agreement',
      'dpa.doc.subtitle': 'AVENTRA processing information',
      'terms.preview.title': 'Awaiting legal review',
      'terms.preview.message': 'This document is not published and awaits legal approval.',
      'terms.preview.contact': 'No approved document content or version is available.',
      'terms.preview.status': 'Acceptance is unavailable.',
    })[key] ?? key,
  }),
}));

vi.mock('@/shared/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));
vi.mock('@/shared/components/layout/PublicChrome', () => ({
  PublicFooter: () => null,
  PublicHeader: () => null,
  ReadingProgress: () => null,
  useRevealSweep: () => ({ current: null }),
}));

afterEach(() => { i18nState.dir = 'ltr'; });

describe('LegalPage preview state', () => {
  it.each([
    ['terms', 'Terms of Service'],
    ['privacy', 'Privacy Notice'],
    ['sla', 'Service Level Agreement'],
    ['dpa', 'Data Processing Agreement'],
  ] as const)(
    'keeps the %s route in an unpublished state with no simulated acceptance', (doc, title) => {
    render(<MemoryRouter><LegalPage doc={doc} /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: title, level: 1 })).toBeTruthy();
    expect(screen.getByText('Awaiting legal review')).toBeTruthy();
    expect(screen.getByText('This document is not published and awaits legal approval.')).toBeTruthy();
    expect(document.querySelector(`[data-document-id="${doc}"][data-document-status="DRAFT"]`)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /accept|signature|download/i })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(document.body.textContent).not.toContain('admin@travelconcierge.com');
    expect(document.body.textContent).not.toContain('Covenant Activated');
    },
  );

  it('preserves RTL direction for Arabic', () => {
    i18nState.dir = 'rtl';
    render(<MemoryRouter><LegalPage doc="dpa" /></MemoryRouter>);
    expect(document.querySelector('.tp[dir="rtl"]')).toBeTruthy();
  });

  it('does not expose a revision, effective date, or content hash without approved material', () => {
    for (const document of Object.values(LEGAL_DOCUMENTS)) {
      expect(document.status).toBe('DRAFT');
      expect(document.revision).toBeNull();
      expect(document.effectiveDate).toBeNull();
      expect(document.contentHash).toBeNull();
      expect(document.translationStatus.en).toBe('DRAFT');
      expect(document.translationStatus.ar).toBe('DRAFT');
    }
  });
});
