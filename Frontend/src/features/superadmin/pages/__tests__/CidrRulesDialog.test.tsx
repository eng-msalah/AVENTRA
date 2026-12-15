// @vitest-environment happy-dom
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer, { setLanguage } from '@/features/settings/settingsSlice';
import { loadLanguage, translate } from '@/shared/i18n';
import type { PlatformCidrRule } from '@/features/superadmin/superAdminApi';
import { CidrRulesDialog, type CidrRulesDialogProps } from '../CidrRulesDialog';

const t = (key: string) => translate('en', key);

beforeAll(async () => {
  await loadLanguage('en');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDialog(overrides: Partial<CidrRulesDialogProps> = {}) {
  const store = configureStore({ reducer: { settings: settingsReducer } });
  store.dispatch(setLanguage('en'));
  const onClose = vi.fn();
  const onSave = vi.fn<(rules: PlatformCidrRule[]) => Promise<void>>().mockResolvedValue(undefined);
  const rules: PlatformCidrRule[] = [
    { country: 'EG', cidr: '203.0.113.0/24', label: 'Cairo office' },
  ];
  const props: CidrRulesDialogProps = {
    open: true,
    rules,
    onClose,
    onSave,
    ...overrides,
  };
  render(
    <Provider store={store}>
      <CidrRulesDialog {...props} />
    </Provider>,
  );
  return { onClose, onSave, rules };
}

describe('CidrRulesDialog', () => {
  it('renders existing rules and distinguishes invalid prefixes from malformed CIDR syntax', async () => {
    const user = userEvent.setup();
    const { onSave } = renderDialog();

    expect(screen.getByRole('dialog', { name: t('sps.cidrTitle') })).toBeInTheDocument();
    expect(screen.getByText('EG / 203.0.113.0/24')).toBeInTheDocument();
    expect(screen.getByText('Cairo office')).toBeInTheDocument();

    await user.type(screen.getByLabelText(t('sps.cidrCountry')), 'EG');
    await user.type(screen.getByLabelText(t('sps.cidrNetwork')), '10.0.0.0/33');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));

    expect(screen.getByRole('alert')).toHaveTextContent(t('sps.cidrErrPrefix'));
    expect(onSave).not.toHaveBeenCalled();

    const cidrInput = screen.getByLabelText(t('sps.cidrNetwork'));
    await user.clear(cidrInput);
    await user.type(cidrInput, 'not-a-cidr/24');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));

    expect(screen.getByRole('alert')).toHaveTextContent(t('sps.cidrErrFormat'));
    expect(screen.getByRole('alert')).not.toHaveTextContent(t('sps.cidrErrPrefix'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('adds IPv4 and IPv6 rules to the draft and saves the full list', async () => {
    const user = userEvent.setup();
    const { onClose, onSave, rules } = renderDialog();

    await user.type(screen.getByLabelText(t('sps.cidrCountry')), 'us');
    await user.type(screen.getByLabelText(t('sps.cidrNetwork')), '198.51.100.0/24');
    await user.type(screen.getByLabelText(t('sps.cidrLabel')), ' Office ');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));

    await user.type(screen.getByLabelText(t('sps.cidrNetwork')), '2001:DB8::/32');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));

    await user.click(screen.getByRole('button', { name: t('sps.cidrSave') }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith([
      ...rules,
      { country: 'US', cidr: '198.51.100.0/24', label: 'Office' },
      { country: 'US', cidr: '2001:db8:0:0:0:0:0:0/32', label: '' },
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate CIDR ranges in the draft', async () => {
    const user = userEvent.setup();
    const { onSave } = renderDialog();

    await user.type(screen.getByLabelText(t('sps.cidrCountry')), 'EG');
    await user.type(screen.getByLabelText(t('sps.cidrNetwork')), '203.0.113.0/24');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));

    expect(screen.getByRole('alert')).toHaveTextContent(t('sps.cidrErrDuplicate'));
    expect(screen.getByRole('button', { name: t('sps.cidrSave') })).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('rejects overlapping ranges in the draft', async () => {
    const user = userEvent.setup();
    const { onSave } = renderDialog();

    await user.type(screen.getByLabelText(t('sps.cidrCountry')), 'EG');
    await user.type(screen.getByLabelText(t('sps.cidrNetwork')), '203.0.113.128/25');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));

    expect(screen.getByRole('alert')).toHaveTextContent(t('sps.cidrErrOverlap'));
    expect(screen.getByRole('button', { name: t('sps.cidrSave') })).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('removes rules only from the draft and discards changes on cancel', async () => {
    const user = userEvent.setup();
    const { onClose, onSave } = renderDialog();

    await user.click(
      screen.getByRole('button', { name: `${t('sps.cidrRemove')} 203.0.113.0/24` }),
    );

    expect(screen.queryByText('EG / 203.0.113.0/24')).not.toBeInTheDocument();
    expect(screen.getByText(t('sps.cidrEmpty'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t('sps.cidrSave') })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: t('sps.cidrCancel') }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('validates the country and surfaces save failures', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new Error('Relay offline'));
    const { onClose } = renderDialog({ onSave });

    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));
    expect(screen.getByRole('alert')).toHaveTextContent(t('sps.cidrErrCountry'));

    await user.type(screen.getByLabelText(t('sps.cidrCountry')), 'EG');
    await user.type(screen.getByLabelText(t('sps.cidrNetwork')), '198.51.100.0/24');
    await user.click(screen.getByRole('button', { name: t('sps.cidrAddToList') }));
    await user.click(screen.getByRole('button', { name: t('sps.cidrSave') }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Relay offline'));
    expect(onClose).not.toHaveBeenCalled();
  });
});
