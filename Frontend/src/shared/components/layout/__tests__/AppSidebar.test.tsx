// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';

import authReducer from '@/features/auth/authSlice';
import settingsReducer, { setLanguage } from '@/features/settings/settingsSlice';
import syncReducer from '@/features/sync/syncSlice';
import { loadLanguage } from '@/shared/i18n';
import { useSidebarCollapsed } from '@/shared/hooks/useSidebarCollapsed';
import { AppSidebar } from '../AppSidebar';

const SIDEBAR_STORAGE_KEY = 'silvertours.sidebarCollapsed.v1';

function LocationProbe() {
  const { pathname } = useLocation();
  return <output data-testid="location">{pathname}</output>;
}

function SidebarHarness({ mobile = false }: { mobile?: boolean }) {
  const { collapsed, toggleCollapsed } = useSidebarCollapsed();

  return (
    <div className={collapsed ? 'app-shell app-shell--sidebar-collapsed' : 'app-shell'}>
      <AppSidebar
        mobile={mobile}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
        onClose={() => {}}
      />
      <LocationProbe />
    </div>
  );
}

function renderSidebar(options: { mobile?: boolean } = {}) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      settings: settingsReducer,
      sync: syncReducer,
    },
  });
  store.dispatch(setLanguage('en'));

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/']}>
        <SidebarHarness mobile={options.mobile} />
      </MemoryRouter>
    </Provider>,
  );
}

beforeAll(async () => {
  await loadLanguage('en');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('AppSidebar collapse', () => {
  it('toggles the desktop sidebar, persists the state, and keeps navigation usable', async () => {
    const user = userEvent.setup();
    renderSidebar();

    const sidebar = document.querySelector('#app-sidebar');
    const toggle = screen.getByRole('button', { name: 'Collapse Menu' });

    expect(sidebar).not.toBeNull();
    expect(sidebar).not.toHaveClass('app-chrome-sidebar--collapsed');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-controls', 'app-sidebar');

    await user.click(toggle);

    expect(sidebar).toHaveClass('app-chrome-sidebar--collapsed');
    expect(screen.getByRole('button', { name: 'Expand Menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe('true');

    await user.click(screen.getByRole('link', { name: 'Bookings' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/bookings');
  });

  it('restores the persisted state and expands from the keyboard', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, 'true');
    const first = renderSidebar();

    const expand = screen.getByRole('button', { name: 'Expand Menu' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelector('#app-sidebar')).toHaveClass(
      'app-chrome-sidebar--collapsed',
    );

    expand.focus();
    expect(expand).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Collapse Menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe('false');

    first.unmount();
    renderSidebar();

    expect(screen.getByRole('button', { name: 'Collapse Menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(document.querySelector('#app-sidebar')).not.toHaveClass(
      'app-chrome-sidebar--collapsed',
    );
  });

  it('keeps the mobile drawer expanded and hides the collapse control', () => {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, 'true');
    renderSidebar({ mobile: true });

    const drawer = document.querySelector('#app-sidebar-mobile');
    expect(drawer).not.toBeNull();
    expect(drawer).not.toHaveClass('app-chrome-sidebar--collapsed');
    expect(screen.queryByRole('button', { name: 'Expand Menu' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collapse Menu' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bookings' })).toHaveTextContent('Bookings');
  });
});
