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
  FAQ_SUPPORT_EMAIL: 'ops@aviora.test',
  FAQ_SUPPORT_WHATSAPP: '+20 (100) 000-0000',
  FAQ_HANDBOOK_URL: 'https://docs.aviora.test/handbook.pdf',
  FAQ_API_DOCS_URL: 'https://docs.aviora.test/api',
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

describe('FaqPage configured actions', () => {
  it('renders all five real destinations with safe external-link attributes', () => {
    renderPage();

    const support = screen.getByRole('link', { name: 'Contact Operations Support' });
    expect(support).toHaveAttribute('href', 'mailto:ops@aviora.test');
    expect(support).not.toHaveAttribute('target');

    const whatsapp = screen.getByRole('link', { name: 'WhatsApp Emergency Desk' });
    expect(whatsapp).toHaveAttribute('href', 'https://wa.me/201000000000');
    expect(whatsapp).toHaveAttribute('target', '_blank');
    expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');

    const handbook = screen.getByRole('link', { name: 'Download Handbook' });
    expect(handbook).toHaveAttribute('href', 'https://docs.aviora.test/handbook.pdf');
    expect(handbook).toHaveAttribute('target', '_blank');
    expect(handbook).toHaveAttribute('rel', 'noopener noreferrer');

    const api = screen.getByRole('link', { name: 'Explore API Specs' });
    expect(api).toHaveAttribute('href', 'https://docs.aviora.test/api');
    expect(api).toHaveAttribute('target', '_blank');
    expect(api).toHaveAttribute('rel', 'noopener noreferrer');

    const sla = screen.getByRole('link', { name: 'Review SLA Policy' });
    expect(sla).toHaveAttribute('href', '/sla');
    expect(sla).not.toHaveAttribute('target');
    expect(sla).not.toHaveAttribute('rel');

    expect(
      screen.queryByText(
        'Support channels shown as unavailable have not been configured for this deployment.',
      ),
    ).toBeNull();
    expect(screen.queryByText('This resource is not available in this deployment.')).toBeNull();
  });
});
