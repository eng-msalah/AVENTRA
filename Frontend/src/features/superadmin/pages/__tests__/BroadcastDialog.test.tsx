// @vitest-environment happy-dom
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer, { setLanguage } from '@/features/settings/settingsSlice';
import { loadLanguage, translate } from '@/shared/i18n';
import { BroadcastDialog, type BroadcastDialogProps } from '../BroadcastDialog';
import type { AnnouncementInput } from '@/features/superadmin/superAdminApi';

const t = (key: string) => translate('en', key);

beforeAll(async () => {
  await loadLanguage('en');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDialog(overrides: Partial<BroadcastDialogProps> = {}) {
  const store = configureStore({ reducer: { settings: settingsReducer } });
  store.dispatch(setLanguage('en'));
  const onClose = vi.fn();
  const onPublish = vi.fn<(input: AnnouncementInput) => Promise<void>>().mockResolvedValue(undefined);
  const props: BroadcastDialogProps = {
    open: true,
    companies: [
      { _id: 'company-1', name: 'Alpha Tours', active: true },
      { _id: 'company-2', name: 'Beta Travel', active: true },
    ],
    onClose,
    onPublish,
    ...overrides,
  };
  render(
    <Provider store={store}>
      <BroadcastDialog {...props} />
    </Provider>,
  );
  return props;
}

describe('BroadcastDialog', () => {
  it('renders with an accessible name and validates required fields', async () => {
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByRole('dialog', { name: t('ov.bdTitle') })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: t('ov.bdPublish') }));
    expect(screen.getByRole('alert')).toHaveTextContent(t('ov.bdErrTitle'));
    expect(screen.getByLabelText(t('ov.bdTitleLabel'))).toHaveFocus();

    await user.type(screen.getByLabelText(t('ov.bdTitleLabel')), 'Maintenance window');
    await user.click(screen.getByRole('button', { name: t('ov.bdPublish') }));
    expect(screen.getByRole('alert')).toHaveTextContent(t('ov.bdErrBody'));
  });

  it('publishes the normalized payload and closes on success', async () => {
    const user = userEvent.setup();
    const { onClose, onPublish } = renderDialog();

    await user.type(screen.getByLabelText(t('ov.bdTitleLabel')), '  Maintenance window  ');
    await user.type(screen.getByLabelText(t('ov.bdBodyLabel')), '  Platform updates tonight.  ');
    await user.selectOptions(screen.getByLabelText(t('ov.bdTypeLabel')), 'maintenance');
    await user.click(screen.getByRole('checkbox', { name: t('saan.channelEmail') }));
    await user.click(screen.getByRole('checkbox', { name: t('saan.cb.ackTitle') }));
    await user.click(screen.getByRole('button', { name: t('ov.bdPublish') }));

    await waitFor(() => expect(onPublish).toHaveBeenCalledTimes(1));
    expect(onPublish).toHaveBeenCalledWith({
      title: 'Maintenance window',
      body: 'Platform updates tonight.',
      type: 'maintenance',
      channels: ['banner', 'email'],
      requireAck: true,
      pinned: false,
      scope: { mode: 'all' },
      status: 'published',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('requires a specific audience when that scope is selected', async () => {
    const user = userEvent.setup();
    const { onPublish } = renderDialog();

    await user.type(screen.getByLabelText(t('ov.bdTitleLabel')), 'Targeted advisory');
    await user.type(screen.getByLabelText(t('ov.bdBodyLabel')), 'Only for one agency.');
    await user.click(screen.getByRole('radio', { name: t('ov.bdAudienceSpecific') }));
    await user.click(screen.getByRole('button', { name: t('ov.bdPublish') }));

    expect(screen.getByRole('alert')).toHaveTextContent(t('ov.bdErrAudience'));
    expect(onPublish).not.toHaveBeenCalled();

    await user.click(screen.getByRole('checkbox', { name: 'Beta Travel' }));
    await user.click(screen.getByRole('button', { name: t('ov.bdPublish') }));

    await waitFor(() => expect(onPublish).toHaveBeenCalledTimes(1));
    expect(onPublish).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: { mode: 'specific', companyIds: ['company-2'] },
      }),
    );
  });

  it('prevents double submission while the broadcast is in flight', async () => {
    const user = userEvent.setup();
    let resolvePublish: () => void = () => {};
    const onPublish = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePublish = resolve;
        }),
    );
    renderDialog({ onPublish });

    await user.type(screen.getByLabelText(t('ov.bdTitleLabel')), 'Double submit guard');
    await user.type(screen.getByLabelText(t('ov.bdBodyLabel')), 'Only one broadcast should be sent.');
    const submit = screen.getByRole('button', { name: t('ov.bdPublish') });
    await user.click(submit);

    expect(onPublish).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(submit).toBeDisabled());
    fireEvent.click(submit);
    expect(onPublish).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvePublish();
    });
  });

  it('shows an API failure and allows retrying', async () => {
    const user = userEvent.setup();
    const onPublish = vi.fn().mockRejectedValue(new Error('Relay offline'));
    const { onClose } = renderDialog({ onPublish });

    await user.type(screen.getByLabelText(t('ov.bdTitleLabel')), 'Failure path');
    await user.type(screen.getByLabelText(t('ov.bdBodyLabel')), 'This attempt should fail.');
    await user.click(screen.getByRole('button', { name: t('ov.bdPublish') }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Relay offline'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: t('ov.bdPublish') })).toBeEnabled();
  });
});
