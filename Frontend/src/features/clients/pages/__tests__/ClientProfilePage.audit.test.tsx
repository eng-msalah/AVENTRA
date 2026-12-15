// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ClientProfilePage from '../ClientProfilePage';

vi.mock('@/shared/store/hooks', () => {
  const state = {
    bookings: { bookings: [] },
    transfers: { transfers: [] },
    excursions: { excursions: [] },
    flights: { flights: [] },
    clients: {
      clients: [
        {
          _id: '64b000000000000000000001',
          fullName: 'Test Client',
          phone: '+201000000001',
          defaultCountryCode: '+20',
          nationality: 'EG',
          archived: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    },
    providers: { providers: [] },
    airlines: { airlines: [] },
    settings: { baseCurrency: 'USD' },
  };
  return {
    useAppSelector: (selector: (value: typeof state) => unknown) => selector(state),
    useAppDispatch: () => vi.fn(),
  };
});

vi.mock('@/shared/hooks/useI18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    lang: 'en',
  }),
}));

vi.mock('@/shared/hooks/useCurrencies', () => ({
  useCurrencies: () => [{ code: 'USD', symbol: '$', name: 'US Dollar' }],
}));

vi.mock('@/features/exchangeRates/useExchangeRates', () => ({
  useExchangeRates: () => ({ rates: { USD: 1 } }),
}));

vi.mock('@/shared/hooks/useInvoices', () => ({
  useInvoices: () => ({ printClientStatement: vi.fn() }),
}));

vi.mock('@/shared/hooks/useWhatsAppDeps', () => ({
  useWhatsAppDeps: () => ({ base: 'USD', rates: { USD: 1 }, currencies: [], lang: 'en' }),
}));

vi.mock('@/shared/hooks/useRecordPermissions', () => ({
  useRecordPermissions: () => ({ canModify: () => true }),
}));

vi.mock('@/shared/utils/auth/authStorage', () => ({
  refreshSessionToken: vi.fn(),
}));

vi.mock('@/features/bookings/components/BookingForm', () => ({ BookingForm: () => null }));
vi.mock('@/features/transfers/components/TransferForm', () => ({ TransferForm: () => null }));
vi.mock('@/features/excursions/components/ExcursionForm', () => ({ ExcursionForm: () => null }));
vi.mock('@/features/flights/components/FlightForm', () => ({ FlightForm: () => null }));
vi.mock('@/features/messages/components/WhatsAppSendModal', () => ({
  WhatsAppSendModal: () => null,
}));
vi.mock('@/features/clients/components/EditClientModal', () => ({
  EditClientModal: () => null,
}));
vi.mock('@/features/clients/components/ClientProfileChart', () => ({
  default: () => null,
}));

afterEach(cleanup);

describe('ClientProfilePage audit details', () => {
  it('does not render the unsupported client audit drilldown control', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/clients/64b000000000000000000001']}>
        <Routes>
          <Route path="/clients/:clientId" element={<ClientProfilePage />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByText('Test Client');
    expect(screen.getByText('clientProfile.spendDistribution')).toBeInTheDocument();
    expect(container.querySelector('.cp-card__iconbtn')).toBeNull();
    expect(screen.queryByText('query_stats')).not.toBeInTheDocument();
  });
});
