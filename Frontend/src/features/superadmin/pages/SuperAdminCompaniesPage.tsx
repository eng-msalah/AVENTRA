import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  createCompany,
  deleteCompany,
  deleteSubscription,
  listSubscriptions,
  renewSubscription,
  resetCompanyPassword,
  subscribeCompany,
  updateCompany,
  updateSubscription,
  type ManagedSubscription,
  type SubscriptionLifecycle,
  type SubscriptionPaymentStatus,
  type SubscriptionPeriod,
} from '@/features/superadmin/superAdminRequests';
import { useCompanies } from '@/features/superadmin/useCompanies';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  DateField,
  IconBuilding,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconPlus,
  IconRepeat,
  LoadingGate,
  NumberField,
  SelectField,
  Spinner,
  TextAreaField,
  TextField,
} from '@/shared/components/ui';
import '@/features/settings/pages/settings.css';
import './superadmin.css';

/**
 * Super Admin — Agencies page (Companies + Subscriptions merged).
 *
 * Creates agencies, manages their admin accounts (activate / reactivate,
 * reset password, delete), and fully manages one subscription per agency:
 * subscribe with a plan/price + billing period (weekly / monthly / yearly),
 * renew by the same periods, edit plan/expiry/state/payment details, and
 * unsubscribe. An agency shows as ACTIVE only when it has an active
 * subscription; everything else (no subscription, lapsed, suspended,
 * cancelled) shows as INACTIVE.
 */

interface CreateFormState extends Record<string, unknown> {
  name: string;
  logoText: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

const EMPTY_CREATE_FORM: CreateFormState = {
  name: '',
  logoText: '',
  adminName: '',
  adminEmail: '',
  adminPassword: '',
};

interface SubscribeFormState extends Record<string, unknown> {
  companyId: string;
  plan: string;
  price: string;
  currency: string;
  period: SubscriptionPeriod;
  quantity: string;
  paymentMethod: string;
  paymentStatus: SubscriptionPaymentStatus;
  userLimit: string;
  notes: string;
  expiresAt: string;
  state: SubscriptionLifecycle;
}

const EMPTY_SUB_FORM: SubscribeFormState = {
  companyId: '',
  plan: 'Standard',
  price: '',
  currency: 'USD',
  period: 'month',
  quantity: '1',
  paymentMethod: '',
  paymentStatus: 'unpaid',
  userLimit: '',
  notes: '',
  expiresAt: '',
  state: 'active',
};

const PERIODS: SubscriptionPeriod[] = ['week', 'month', 'year'];

const periodLabel = (t: (k: string) => string, p: SubscriptionPeriod) =>
  t(p === 'week' ? 'sa.unitWeek' : p === 'month' ? 'sa.unitMonth' : 'sa.unitYear');

const formatDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

/** ISO → `YYYY-MM-DD` in local time for the date input */
const toLocalDateInput = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function SuperAdminCompaniesPage() {
  const { t } = useI18n();
  const { companies, reload: reloadCompanies } = useCompanies();
  const [rows, setRows] = useState<ManagedSubscription[]>([]);
  const [subsStatus, setSubsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [subsError, setSubsError] = useState('');

  const [createForm, setCreateForm] = useState<CreateFormState>(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdInfo, setCreatedInfo] = useState('');

  const [subForm, setSubForm] = useState<SubscribeFormState>(EMPTY_SUB_FORM);
  /** companyId of the subscription being edited ('' = create mode). */
  const [editing, setEditing] = useState<string>('');
  const [expanded, setExpanded] = useState<string>('');

  const [busy, setBusy] = useState<string>('');
  const [msg, setMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const subFormRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    setSubsStatus('loading');
    setSubsError('');
    const res = await listSubscriptions();
    if (!res.ok) {
      setSubsError(res.error || t('sa.errSubscriptions'));
      setSubsStatus('error');
      return;
    }
    setRows(res.data ?? []);
    setSubsStatus('ready');
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const companiesBySub = new Map(rows.map((r) => [r.companyId, r]));
  const subscribed = new Set(rows.filter((r) => r.status !== 'none').map((r) => r.companyId));
  const companyName = (companyId: string) =>
    companies.find((c) => c._id === companyId)?.name || companiesBySub.get(companyId)?.companyName || '';

  /* ── Agency account actions ── */

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError('');
    setCreatedInfo('');
    setActionError('');
    const res = await createCompany(createForm);
    if (!res.ok) {
      setCreateError(res.error || t('sa.errCreate'));
    } else {
      setCreatedInfo(
        `${t('sa.company')} "${createForm.name}" ${t('sa.createdSuffix')} ${createForm.adminEmail}`,
      );
      setCreateForm(EMPTY_CREATE_FORM);
      await Promise.all([reloadCompanies(), load()]);
    }
    setCreating(false);
  };

  const toggleActive = async (companyId: string) => {
    const row = companies.find((c) => c._id === companyId);
    if (!row) return;
    setBusy(`toggle:${companyId}`);
    setActionError('');
    setMsg('');
    const res = await updateCompany(companyId, { active: !row.active });
    setBusy('');
    if (!res.ok) {
      setActionError(res.error || t('sa.errUpdate'));
      return;
    }
    setMsg(`${row.name} ${t(row.active ? 'sa.deactivatedSuffix' : 'sa.activatedSuffix')}`);
    await Promise.all([reloadCompanies(), load()]);
  };

  const handleResetPassword = async (companyId: string) => {
    const name = companyName(companyId);
    const adminEmail = companies.find((c) => c._id === companyId)?.adminEmail;
    const newPassword = window.prompt(
      `${t('sa.promptReset')} ${name} (${t('sa.adminEmailShort')}: ${adminEmail || '—'})`,
    );
    if (newPassword === null) return;
    if (newPassword.trim().length < 8) {
      setActionError(t('sa.passwordTooShort'));
      return;
    }
    setBusy(`reset:${companyId}`);
    setActionError('');
    setMsg('');
    const res = await resetCompanyPassword(companyId, newPassword);
    setBusy('');
    if (!res.ok) {
      setActionError(res.error || t('sa.errReset'));
      return;
    }
    setMsg(`${t('sa.passwordResetFor')} ${name}.`);
  };

  const handleDelete = async (companyId: string) => {
    const name = companyName(companyId);
    const confirmed = window.confirm(
      `${t('sa.confirmDeleteBefore')} "${name}" ${t('sa.confirmDeleteAfter')}`,
    );
    if (!confirmed) return;
    setBusy(`delCompany:${companyId}`);
    setActionError('');
    setMsg('');
    const res = await deleteCompany(companyId);
    setBusy('');
    if (!res.ok) {
      setActionError(res.error || t('sa.errDelete'));
      return;
    }
    setMsg(`${t('sa.deletedPrefix')} "${name}" ${t('sa.deletedSuffix')}`);
    if (expanded === companyId) setExpanded('');
    await Promise.all([reloadCompanies(), load()]);
  };

  /* ── Subscription actions ── */

  const handleSaveSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save');
    setActionError('');
    setMsg('');

    const result = editing
      ? await updateSubscription(editing, {
          plan: subForm.plan,
          price: subForm.price === '' ? 0 : Number(subForm.price),
          currency: subForm.currency || 'USD',
          expiresAt: subForm.expiresAt || undefined,
          state: subForm.state,
          paymentMethod: subForm.paymentMethod,
          paymentStatus: subForm.paymentStatus,
          userLimit: subForm.userLimit === '' ? 0 : Number(subForm.userLimit),
          notes: subForm.notes,
        })
      : await subscribeCompany({
          companyId: subForm.companyId,
          plan: subForm.plan,
          price: subForm.price === '' ? 0 : Number(subForm.price),
          currency: subForm.currency || 'USD',
          period: subForm.period,
          quantity: Number(subForm.quantity) || 1,
          paymentMethod: subForm.paymentMethod,
          paymentStatus: subForm.paymentStatus,
          userLimit: subForm.userLimit === '' ? 0 : Number(subForm.userLimit),
          notes: subForm.notes,
        });

    setBusy('');
    if (!result.ok) {
      setActionError(result.error || t(editing ? 'sa.errUpdateSub' : 'sa.errSubscribe'));
      return;
    }
    setMsg(
      editing
        ? `"${companyName(editing)}" ${t('sa.editSuffix')}`
        : `"${companyName(subForm.companyId)}" ${t('sa.subscribeMsg')} ${formatDate(result.data?.expiresAt)}`,
    );
    setSubForm(EMPTY_SUB_FORM);
    setEditing('');
    await Promise.all([reloadCompanies(), load()]);
  };

  const handleRenew = async (row: ManagedSubscription, period: SubscriptionPeriod) => {
    const key = `renew:${row.companyId}:${period}`;
    setBusy(key);
    setActionError('');
    setMsg('');
    const res = await renewSubscription({ companyId: row.companyId, period });
    setBusy('');
    if (!res.ok) {
      setActionError(res.error || t('sa.errRenew'));
      return;
    }
    setMsg(`${row.companyName} ${t('sa.renewedSuffix')} ${formatDate(res.data?.expiresAt)}`);
    await load();
  };

  const handleEditSubscription = (row: ManagedSubscription) => {
    setMsg('');
    setActionError('');
    setEditing(row.companyId);
    setSubForm({
      ...EMPTY_SUB_FORM,
      companyId: row.companyId,
      plan: row.plan ?? 'Standard',
      price: row.price != null ? String(row.price) : '',
      currency: row.currency ?? 'USD',
      paymentMethod: row.paymentMethod ?? '',
      paymentStatus: row.paymentStatus ?? 'unpaid',
      userLimit: row.userLimit ? String(row.userLimit) : '',
      notes: row.notes ?? '',
      expiresAt: toLocalDateInput(row.expiresAt),
      state: row.state ?? 'active',
    });
    subFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleUnsubscribe = async (row: ManagedSubscription) => {
    const confirmed = window.confirm(
      `${t('sa.unsubscribeConfirmBefore')} "${row.companyName}" ${t('sa.unsubscribeConfirmAfter')}`,
    );
    if (!confirmed) return;
    setBusy(`del:${row.companyId}`);
    setActionError('');
    setMsg('');
    const res = await deleteSubscription(row.companyId);
    setBusy('');
    if (!res.ok) {
      setActionError(res.error || t('sa.errDeleteSub'));
      return;
    }
    setMsg(`${t('sa.unsubscribedSuffix')} "${row.companyName}"`);
    await load();
  };

  const goSubscribe = (row: ManagedSubscription) => {
    setMsg('');
    setActionError('');
    setEditing('');
    setSubForm({ ...EMPTY_SUB_FORM, companyId: row.companyId });
    subFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const editingCompany = editing ? companyName(editing) : '';

  const rowStatus = (row: ManagedSubscription) => {
    if (!row.companyActive) {
      return <span className="badge badge--muted">{t('sa.deactivated')}</span>;
    }
    if (row.status === 'active') {
      return (
        <span className="badge badge--success">
          {t('sa.active')}
          {row.daysLeft !== null && row.daysLeft <= 14 ? ` · ${row.daysLeft} ${t('sa.daysLeft')}` : ''}
        </span>
      );
    }
    return <span className="badge badge--muted">{t('sa.inactive')}</span>;
  };

  const payStatusLabel = (s: SubscriptionPaymentStatus | null) =>
    s === 'paid' ? t('sa.payPaid') : s === 'partial' ? t('sa.payPartial') : t('sa.payUnpaid');

  return (
    <div className="sa-main">
      <div className="sa-dashboard__head">
        <h2 className="sa-page__title sa-dashboard__title">
          <IconBuilding className="icon--sm" />
          {t('sa.agencies')}
        </h2>
        <p className="sa-page__subtitle">{t('sa.agenciesSubtitle')}</p>
      </div>

      {/* New agency */}
      <section className="card st-card">
        <h3 className="st-card__title">{t('sa.newCompany')}</h3>
        <p className="st-card__hint">{t('sa.newCompanyHint')}</p>
        <form onSubmit={handleCreate} className="st-form-stack">
          <div className="st-form-grid">
            <TextField
              label={t('sa.companyName')}
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              required
              maxLength={255}
            />
            <TextField
              label={t('sa.logoInitials')}
              value={createForm.logoText}
              onChange={(e) => setCreateForm({ ...createForm, logoText: e.target.value })}
              maxLength={10}
              placeholder="ST"
            />
            <TextField
              label={t('sa.adminName')}
              value={createForm.adminName}
              onChange={(e) => setCreateForm({ ...createForm, adminName: e.target.value })}
              maxLength={255}
            />
            <TextField
              label={t('sa.adminEmail')}
              type="email"
              value={createForm.adminEmail}
              onChange={(e) => setCreateForm({ ...createForm, adminEmail: e.target.value })}
              required
            />
            <TextField
              label={t('sa.adminPassword')}
              type="password"
              value={createForm.adminPassword}
              onChange={(e) => setCreateForm({ ...createForm, adminPassword: e.target.value })}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </div>
          <div className="st-form-actions">
            <button type="submit" className="btn btn--primary" disabled={creating}>
              <IconPlus className="icon--sm" />
              <span>{creating ? t('sa.creating') : t('sa.createCompany')}</span>
            </button>
            {createdInfo && (
              <span className="st-saved">
                <IconCheck className="icon--sm" />
                {createdInfo}
              </span>
            )}
          </div>
          {createError && <p className="st-error">{createError}</p>}
        </form>
      </section>

      {/* Subscription editor (create + edit) */}
      <section className="card st-card" ref={subFormRef}>
        <h3 className="st-card__title">
          <IconRepeat className="icon--sm st-card__icon" />
          {editing
            ? `${t('sa.editSubscription')}${editingCompany ? ` — ${editingCompany}` : ''}`
            : t('sa.newSubscription')}
        </h3>
        <p className="st-card__hint">{editing ? t('sa.editHint') : t('sa.newSubscriptionHint')}</p>
        <form onSubmit={handleSaveSubscription} className="st-form-stack">
          <div className="st-form-grid">
            <SelectField
              label={t('sa.subCompany')}
              value={subForm.companyId}
              onChange={(e) => setSubForm({ ...subForm, companyId: e.target.value })}
              required
              disabled={editing !== ''}
            >
              <option value="">—</option>
              {companies.map((c) => (
                <option
                  key={c._id}
                  value={c._id}
                  disabled={subscribed.has(c._id) && editing !== c._id}
                >
                  {c.name}
                  {subscribed.has(c._id) && editing !== c._id ? ` · ${t('sa.subActive')}` : ''}
                </option>
              ))}
            </SelectField>
            <TextField
              label={t('sa.subPlan')}
              value={subForm.plan}
              onChange={(e) => setSubForm({ ...subForm, plan: e.target.value })}
              maxLength={100}
            />
            <NumberField
              label={t('sa.subPrice')}
              value={subForm.price}
              onChange={(e) => setSubForm({ ...subForm, price: e.target.value })}
              min={0}
              placeholder="0"
            />
            <TextField
              label={t('sa.subCurrency')}
              value={subForm.currency}
              onChange={(e) => setSubForm({ ...subForm, currency: e.target.value })}
              maxLength={10}
              placeholder="USD"
            />
            {editing ? (
              <DateField
                label={t('sa.subExpiry')}
                value={subForm.expiresAt}
                onChange={(e) => setSubForm({ ...subForm, expiresAt: e.target.value })}
              />
            ) : (
              <>
                <SelectField
                  label={t('sa.subPeriod')}
                  value={subForm.period}
                  onChange={(e) =>
                    setSubForm({ ...subForm, period: e.target.value as SubscriptionPeriod })
                  }
                  required
                >
                  {PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {t(
                        p === 'week'
                          ? 'sa.periodWeek'
                          : p === 'month'
                            ? 'sa.periodMonth'
                            : 'sa.periodYear',
                      )}
                    </option>
                  ))}
                </SelectField>
                <NumberField
                  label={t('sa.subLength')}
                  value={subForm.quantity}
                  onChange={(e) => setSubForm({ ...subForm, quantity: e.target.value })}
                  min={1}
                  max={120}
                />
              </>
            )}
            <SelectField
              label={t('sa.subLifecycle')}
              value={subForm.state}
              onChange={(e) =>
                setSubForm({ ...subForm, state: e.target.value as SubscriptionLifecycle })
              }
            >
              <option value="active">{t('sa.subActive')}</option>
              <option value="suspended">{t('sa.subSuspended')}</option>
              <option value="cancelled">{t('sa.subCancelled')}</option>
            </SelectField>
            <TextField
              label={t('sa.subPaymentMethod')}
              value={subForm.paymentMethod}
              onChange={(e) => setSubForm({ ...subForm, paymentMethod: e.target.value })}
              maxLength={100}
              placeholder={t('sa.payPlaceholder')}
            />
            <SelectField
              label={t('sa.subPaymentStatus')}
              value={subForm.paymentStatus}
              onChange={(e) =>
                setSubForm({
                  ...subForm,
                  paymentStatus: e.target.value as SubscriptionPaymentStatus,
                })
              }
            >
              <option value="unpaid">{t('sa.payUnpaid')}</option>
              <option value="paid">{t('sa.payPaid')}</option>
              <option value="partial">{t('sa.payPartial')}</option>
            </SelectField>
            <NumberField
              label={t('sa.subUserLimit')}
              value={subForm.userLimit}
              onChange={(e) => setSubForm({ ...subForm, userLimit: e.target.value })}
              min={0}
              placeholder="0"
            />
          </div>
          <TextAreaField
            label={t('sa.subNotes')}
            value={subForm.notes}
            onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
            rows={2}
            maxLength={2000}
          />
          <div className="st-form-actions">
            <button
              type="submit"
              className="btn btn--primary"
              disabled={busy !== '' || subForm.companyId === ''}
            >
              {busy === 'save' ? (
                <Spinner className="icon--sm" />
              ) : (
                <IconPlus className="icon--sm" />
              )}
              <span>
                {busy === 'save' ? t('sa.saving') : editing ? t('sa.saveChanges') : t('sa.subscribe')}
              </span>
            </button>
            {editing && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  setEditing('');
                  setSubForm(EMPTY_SUB_FORM);
                  setActionError('');
                }}
              >
                {t('sa.cancelEdit')}
              </button>
            )}
            {(msg || actionError) && (
              <span className={actionError ? 'st-error' : 'st-saved'}>
                {actionError ? null : <IconCheck className="icon--sm" />}
                {actionError || msg}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Merged table */}
      <section className="card st-card">
        <h3 className="st-card__title">{t('sa.agencies')}</h3>
        <p className="st-card__hint">{t('sa.companiesListHint')}</p>

        {subsStatus === 'loading' ? (
          <LoadingGate className="sa-loading" />
        ) : subsError ? (
          <p className="st-error">{subsError}</p>
        ) : rows.length === 0 ? (
          <div className="sa-empty">
            <p className="sa-empty__title">{t('sa.noCompanies')}</p>
            <p className="sa-empty__hint">{t('sa.noCompaniesHint')}</p>
          </div>
        ) : (
          <div className="st-table-wrap">
            <table className="st-table">
              <thead className="st-table__head">
                <tr>
                  <th className="st-table__head-cell">{t('sa.subCompany')}</th>
                  <th className="st-table__head-cell">{t('sa.subPlan')}</th>
                  <th className="st-table__head-cell">{t('sa.subPrice')}</th>
                  <th className="st-table__head-cell">{t('sa.expires')}</th>
                  <th className="st-table__head-cell">{t('sa.status')}</th>
                  <th className="st-table__head-cell">{t('sa.adminEmail')}</th>
                  <th className="st-table__head-cell st-table__head-cell--end">
                    {t('sa.actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const company = companies.find((c) => c._id === row.companyId);
                  return (
                    <AgencyRow
                      key={row.companyId}
                      row={row}
                      adminEmail={company?.adminEmail ?? null}
                      userCount={company?.userCount ?? 0}
                      expanded={expanded === row.companyId}
                      onToggle={() => setExpanded(expanded === row.companyId ? '' : row.companyId)}
                      onSubscribe={() => goSubscribe(row)}
                      onEdit={() => handleEditSubscription(row)}
                      onUnsubscribe={() => void handleUnsubscribe(row)}
                      onRenew={(p) => void handleRenew(row, p)}
                      onToggleActive={() => void toggleActive(row.companyId)}
                      onResetPassword={() => void handleResetPassword(row.companyId)}
                      onDelete={() => void handleDelete(row.companyId)}
                      busy={busy}
                      rowStatus={rowStatus}
                      payStatusLabel={payStatusLabel}
                      periodLabel={periodLabel}
                      t={t}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

interface AgencyRowProps {
  row: ManagedSubscription;
  adminEmail: string | null;
  userCount: number;
  expanded: boolean;
  onToggle: () => void;
  onSubscribe: () => void;
  onEdit: () => void;
  onUnsubscribe: () => void;
  onRenew: (p: SubscriptionPeriod) => void;
  onToggleActive: () => void;
  onResetPassword: () => void;
  onDelete: () => void;
  busy: string;
  rowStatus: (row: ManagedSubscription) => ReactElement;
  payStatusLabel: (s: SubscriptionPaymentStatus | null) => string;
  periodLabel: (t: (k: string) => string, p: SubscriptionPeriod) => string;
  t: (k: string) => string;
}

function AgencyRow({
  row,
  adminEmail,
  userCount,
  expanded,
  onToggle,
  onSubscribe,
  onEdit,
  onUnsubscribe,
  onRenew,
  onToggleActive,
  onResetPassword,
  onDelete,
  busy,
  rowStatus,
  payStatusLabel,
  periodLabel,
  t,
}: AgencyRowProps) {
  const hasSub = row.status !== 'none';
  const status = rowStatus(row);
  return (
    <>
      <tr className="st-table__row">
        <td className="st-table__cell st-table__cell--strong" data-label={t('sa.subCompany')} data-primary="true">
          <div className="sa-sub-company">
            <button
              type="button"
              className="sa-sub-expand"
              onClick={onToggle}
              aria-expanded={expanded}
              title={t('sa.details')}
            >
              {expanded ? (
                <IconChevronDown className="icon--xs" />
              ) : (
                <IconChevronRight className="icon--xs" />
              )}
            </button>
            <span>{row.companyName}</span>
          </div>
        </td>
        <td className="st-table__cell" data-label={t('sa.subPlan')}>{hasSub ? row.plan || '—' : '—'}</td>
        <td className="st-table__cell" data-label={t('sa.subPrice')}>{hasSub ? `${row.currency} ${row.price}` : '—'}</td>
        <td className="st-table__cell" data-label={t('sa.expires')}>{hasSub ? formatDate(row.expiresAt) : '—'}</td>
        <td className="st-table__cell" data-label={t('sa.status')}>{status}</td>
        <td className="st-table__cell" data-label={t('sa.adminEmail')}>{adminEmail || '—'}</td>
        <td className="st-table__cell st-table__cell--end" data-label={t('sa.actions')} data-actions="true">
          {!hasSub ? (
            <button type="button" className="btn btn--sm btn--secondary" onClick={onSubscribe}>
              {t('sa.subscribe')}
            </button>
          ) : (
            <div className="sa-sub-actions">
              {PERIODS.map((p) => {
                const key = `renew:${row.companyId}:${p}`;
                return (
                  <button
                    key={key}
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={() => onRenew(p)}
                    disabled={busy !== ''}
                  >
                    {busy === key ? (
                      <Spinner className="icon--xs sa-sub-actions__spinner" />
                    ) : (
                      <span>+1 {periodLabel(t, p)}</span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                className="btn btn--sm btn--secondary"
                onClick={onEdit}
                disabled={busy !== ''}
              >
                {t('sa.edit')}
              </button>
              <button
                type="button"
                className="btn btn--sm btn--danger"
                onClick={onUnsubscribe}
                disabled={busy !== ''}
              >
                {busy === `del:${row.companyId}` ? (
                  <Spinner className="icon--xs sa-sub-actions__spinner" />
                ) : (
                  t('sa.unsubscribe')
                )}
              </button>
            </div>
          )}
        </td>
      </tr>

      {expanded && (
        <tr className="st-table__row sa-sub-details__row">
          <td className="st-table__cell" colSpan={7}>
            <div className="sa-sub-details">
              {hasSub && (
                <div className="sa-sub-details__grid">
                  <div className="sa-sub-details__item">
                    <span className="sa-sub-details__k">{t('sa.billingTitle')}</span>
                    <span className="sa-sub-details__v">
                      {row.paymentMethod || '—'} · {payStatusLabel(row.paymentStatus)}
                    </span>
                  </div>
                  <div className="sa-sub-details__item">
                    <span className="sa-sub-details__k">{t('sa.limitLabel')}</span>
                    <span className="sa-sub-details__v">
                      {row.userLimit ? `${row.userLimit}` : t('sa.unlimited')}
                    </span>
                  </div>
                  <div className="sa-sub-details__item">
                    <span className="sa-sub-details__k">{t('sa.subNotes')}</span>
                    <span className="sa-sub-details__v">{row.notes || '—'}</span>
                  </div>
                  {hasSub && (
                    <>
                      <div className="sa-sub-details__item">
                        <span className="sa-sub-details__k">{t('sa.subscribedOn')}</span>
                        <span className="sa-sub-details__v">{formatDate(row.subscribedAt)}</span>
                      </div>
                      <div className="sa-sub-details__item">
                        <span className="sa-sub-details__k">{t('sa.subLifecycle')}</span>
                        <span className="sa-sub-details__v">
                          {row.state === 'cancelled'
                            ? t('sa.subCancelled')
                            : row.state === 'suspended'
                              ? t('sa.subSuspended')
                              : t('sa.subActive')}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="sa-sub-details__grid">
                <div className="sa-sub-details__item">
                  <span className="sa-sub-details__k">{t('sa.adminEmailShort')}</span>
                  <span className="sa-sub-details__v">{adminEmail || '—'}</span>
                </div>
                <div className="sa-sub-details__item">
                  <span className="sa-sub-details__k">{t('sa.accounts')}</span>
                  <span className="sa-sub-details__v">{String(userCount ?? 0)}</span>
                </div>
              </div>

              {hasSub && row.renewals.length > 0 && (
                <div className="sa-sub-details__renewals">
                  <h4 className="sa-sub-details__renewals-title">{t('sa.renewals')}</h4>
                  <ul className="sa-sub-renewals">
                    {row.renewals.map((r, i) => (
                      <li key={i} className="sa-sub-renewal">
                        <span className="sa-sub-renewal__badge">
                          +{r.quantity} {periodLabel(t, r.period ?? 'month')}
                        </span>
                        <span className="sa-sub-renewal__range">
                          {formatDate(r.from)} → {formatDate(r.to)}
                        </span>
                        {(r.amount ?? 0) > 0 && (
                          <span className="sa-sub-renewal__amount">
                            {row.currency} {r.amount}
                          </span>
                        )}
                        {r.paymentReference && (
                          <span className="sa-sub-renewal__ref">#{r.paymentReference}</span>
                        )}
                        <span className="sa-sub-renewal__meta">
                          {r.by ? `${t('sa.by')} ${r.by}` : ''}
                        </span>
                        <span className="sa-sub-renewal__meta">{formatDate(r.renewedAt)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="sa-sub-management">
                <span className="sa-sub-management__label">{t('sa.management')}</span>
                <div className="sa-sub-management__actions">
                  <button
                    type="button"
                    className={`btn btn--sm ${row.companyActive ? 'btn--danger' : 'btn--secondary'}`}
                    onClick={onToggleActive}
                    disabled={busy !== ''}
                  >
                    {busy === `toggle:${row.companyId}` ? (
                      <Spinner className="icon--xs sa-sub-actions__spinner" />
                    ) : row.companyActive ? (
                      t('sa.deactivate')
                    ) : (
                      t('sa.activate')
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--secondary"
                    onClick={onResetPassword}
                    disabled={busy !== ''}
                  >
                    {t('sa.resetPassword')}
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--danger"
                    onClick={onDelete}
                    disabled={busy !== ''}
                  >
                    {busy === `delCompany:${row.companyId}` ? (
                      <Spinner className="icon--xs sa-sub-actions__spinner" />
                    ) : (
                      t('sa.delete')
                    )}
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
