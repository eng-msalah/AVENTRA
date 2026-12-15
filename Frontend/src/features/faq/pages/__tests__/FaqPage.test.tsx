// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FaqPage from '../FaqPage';

const labels: Record<string, string> = {
  'faq.support.cta': 'Contact Operations Support',
  'faq.support.whatsapp': 'WhatsApp Emergency Desk',
  'faq.support.unavailable':
    'Support channels shown as unavailable have not been configured for this deployment.',
  'faq.res.manual.cta': 'Download Handbook',
  'faq.res.api.cta': 'Explore API Specs',
  'faq.res.sla.cta': 'Review SLA Policy',
  'faq.resource.unavailable': 'This resource is not available in this deployment.',
};

vi.mock('@/shared/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/config')>()),
  FAQ_SUPPORT_EMAIL: '',
  FAQ_SUPPORT_WHATSAPP: '',
  FAQ_HANDBOOK_URL: '',
  FAQ_API_DOCS_URL: '',
}));

vi.mock('@/shared/hooks/useI18n', () => ({
  useI18n: () => ({
    lang: 'en',
    dir: 'ltr',
    changeLanguage: vi.fn(),
    t: (key: string) => labels[key] ?? key,
  }),
}));

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(cleanup);

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/faq']}>
      <FaqPage />
    </MemoryRouter>,
  );
}

describe('FaqPage unconfigured actions', () => {
  it('disables all four missing support/resource CTAs and links the real SLA page', () => {
    renderPage();

    const support = screen.getByRole('button', { name: 'Contact Operations Support' });
    const whatsapp = screen.getByRole('button', { name: 'WhatsApp Emergency Desk' });
    const handbook = screen.getByRole('button', { name: 'Download Handbook' });
    const api = screen.getByRole('button', { name: 'Explore API Specs' });

    for (const cta of [support, whatsapp, handbook, api]) {
      expect(cta).toBeDisabled();
      expect(cta).toHaveAttribute('aria-describedby');
      const note = document.getElementById(cta.getAttribute('aria-describedby') ?? '');
      expect(note).not.toBeNull();
    }

    expect(
      screen.getByText(
        'Support channels shown as unavailable have not been configured for this deployment.',
      ),
    ).toBeVisible();
    expect(screen.getAllByText('This resource is not available in this deployment.')).toHaveLength(2);

    const sla = screen.getByRole('link', { name: 'Review SLA Policy' });
    expect(sla).toHaveAttribute('href', '/sla');
    expect(sla).not.toHaveAttribute('target');
    expect(sla).not.toHaveAttribute('rel');

    expect(screen.queryByRole('link', { name: 'Contact Operations Support' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'WhatsApp Emergency Desk' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Download Handbook' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Explore API Specs' })).toBeNull();
  });
});
