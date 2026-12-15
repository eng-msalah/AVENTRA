// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import SuperAdminSearch from '../SuperAdminSearch';

const mocks = vi.hoisted(() => ({
  companies: [] as {
    _id: string;
    name: string;
    adminEmail?: string | null;
    active: boolean;
  }[],
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock('@/features/superadmin/superAdminApi', () => ({
  useGetCompaniesQuery: () => ({
    data: mocks.companies,
    isLoading: mocks.isLoading,
    isError: mocks.isError,
    refetch: mocks.refetch,
  }),
}));

vi.mock('@/shared/hooks/useI18n', () => {
  const labels: Record<string, string> = {
    'sa.overview': 'Overview',
    'spa.navDashboard': 'Dashboard',
    'sa.agencies': 'Agencies',
    'spa.navHealth': 'System Health',
    'spa.navAudit': 'Audit Log',
    'spa.navAnnounce': 'Announcements',
    'spa.navSettings': 'Platform Settings',
    'spa.searchPlaceholder': 'Search pages and agencies',
    'spa.searchHint': 'Type to search pages and agencies.',
    'spa.searchList': 'Search results',
    'spa.searchPages': 'Pages',
    'spa.searchAgencies': 'Agencies',
    'spa.searchLoading': 'Loading agencies…',
    'spa.searchEmpty': 'No pages or agencies match.',
    'spa.searchEmptyHint': 'Try another page name or agency.',
    'spa.searchError': 'Agency results are unavailable.',
    'sa.retry': 'Retry',
  };
  return { useI18n: () => ({ t: (key: string) => labels[key] ?? key }) };
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function renderSearch() {
  return render(
    <MemoryRouter initialEntries={['/superadmin/overview']}>
      <SuperAdminSearch />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.companies = [
    {
      _id: 'company-alpha',
      name: 'Alpha Travel',
      adminEmail: 'alpha@example.com',
      active: true,
    },
    {
      _id: 'company-beta',
      name: 'Beta Travel',
      adminEmail: 'beta@example.com',
      active: true,
    },
  ];
  mocks.isLoading = false;
  mocks.isError = false;
  mocks.refetch.mockClear();
});

describe('SuperAdminSearch', () => {
  it('focuses with Ctrl+K, filters agencies, and opens the selected result', () => {
    renderSearch();
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'true');

    fireEvent.change(input, { target: { value: 'alpha' } });

    expect(screen.getByRole('option', { name: /Alpha Travel/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Beta Travel/ })).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/superadmin/agencies?q=Alpha%20Travel',
    );
    expect(input).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('focuses with Cmd+K and matches agencies by admin email', () => {
    renderSearch();
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    fireEvent.change(input, { target: { value: 'beta@example.com' } });

    expect(input).toHaveFocus();
    expect(screen.getByRole('option', { name: /Beta Travel/ })).toBeInTheDocument();
  });

  it('supports arrow-key selection and opens a page', () => {
    renderSearch();
    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 's' } });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByTestId('location')).toHaveTextContent('/superadmin/platform-settings');
  });

  it('removes the global shortcut listener on unmount', () => {
    const { unmount } = renderSearch();
    const input = screen.getByRole('combobox');

    unmount();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    expect(input).not.toHaveFocus();
  });

  it('closes on Escape and on an outside pointer press', () => {
    renderSearch();
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByText('Type to search pages and agencies.')).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveAttribute('aria-expanded', 'false');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.pointerDown(document.body);
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders the empty, loading, and error states', () => {
    const { rerender } = renderSearch();
    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'zzzz' } });
    expect(screen.getByText('No pages or agencies match.')).toBeInTheDocument();

    mocks.isLoading = true;
    rerender(
      <MemoryRouter initialEntries={['/superadmin/overview']}>
        <SuperAdminSearch />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'alpha' } });
    expect(screen.getByText('Loading agencies…')).toBeInTheDocument();

    mocks.isLoading = false;
    mocks.isError = true;
    rerender(
      <MemoryRouter initialEntries={['/superadmin/overview']}>
        <SuperAdminSearch />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'alpha' } });
    expect(screen.getByText('Agency results are unavailable.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
