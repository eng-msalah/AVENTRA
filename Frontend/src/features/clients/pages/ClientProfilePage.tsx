import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Booking, Excursion, Flight, Transfer, WhatsAppRecipient } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { API_URL } from '@/shared/config';
import { printReport } from '@/shared/utils/documents/reportPrint';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import {
  findClientProfileById,
  clientProfilePath,
  findDuplicatePhoneClient,
  normalizePhoneE164,
  type ClientProfile,
} from '@/shared/utils/clientProfile';
import {
  buildBookingRecipient,
  buildTransferRecipient,
  buildExcursionRecipient,
  buildFlightRecipient,
  normalizePhoneForWhatsApp,
} from '@/shared/utils/messaging/whatsapp';
import { updateBooking } from '@/features/bookings/bookingsSlice';
import { updateTransfer } from '@/features/transfers/transfersSlice';
import { updateExcursion } from '@/features/excursions/excursionsSlice';
import { updateFlight } from '@/features/flights/flightsSlice';
import { updateClient } from '@/features/clients/clientsSlice';
import { countryByDial } from '@/shared/utils/geo/countries';
import { BookingForm } from '@/features/bookings/components/BookingForm';
import { TransferForm } from '@/features/transfers/components/TransferForm';
import { ExcursionForm } from '@/features/excursions/components/ExcursionForm';
import { FlightForm } from '@/features/flights/components/FlightForm';
import { WhatsAppSendModal } from '@/features/messages/components/WhatsAppSendModal';
import { EditClientModal, type ClientEditValues } from '@/features/clients/components/EditClientModal';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import {
  buildProfileRecords,
} from '@/features/clients/components/ClientProfileWidgets';
import '@/features/clients/components/clientProfile.css';
import './clientProfilePage.css';
import {
  KIND_AMOUNT_KEY,
  KIND_ICON,
  KIND_TONE,
  KIND_TYPE_KEY,
  ROWS_PER_PAGE,
  STREAM_COLORS,
  buildBookingMetrics,
  buildProfileMonthly,
  buildProfileRecordsMeta,
  buildProfileTotals,
  type ChartRange,
  type RecordFilter,
  type RecordSort,
} from '@/features/clients/clientProfileView';
import { Suspense, lazy } from 'react';
import { Msi } from '@/shared/components/ui';

const ClientProfileChart = lazy(() => import('@/features/clients/components/ClientProfileChart'));

export default function ClientProfilePage() {
  const { t, lang } = useI18n();
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const bookings = useAppSelector((s) => s.bookings.bookings);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const flights = useAppSelector((s) => s.flights.flights);
  const clients = useAppSelector((s) => s.clients.clients);
  const providers = useAppSelector((s) => s.providers.providers);
  const airlines = useAppSelector((s) => s.airlines.airlines);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const whatsappDeps = useWhatsAppDeps();
  const { printClientStatement } = useInvoices();

  const [editOpen, setEditOpen] = useState(false);
  const [whatsAppTarget, setWhatsAppTarget] = useState<WhatsAppRecipient | null>(null);
  const [createOpen, setCreateOpen] = useState<null | 'booking' | 'transfer' | 'excursion' | 'flight'>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [recordFilter, setRecordFilter] = useState<RecordFilter>('all');
  const [recordSort, setRecordSort] = useState<RecordSort>('recent');
  const [chartRange, setChartRange] = useState<ChartRange>('1y');
  const [page, setPage] = useState(1);
  const moreRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  const morePlacement = usePopupPlacement(moreMenuOpen, moreRef, moreMenuRef, { fixed: true, anchor: 'end' });
  const sortPlacement = usePopupPlacement(sortMenuOpen, sortRef, sortMenuRef, { fixed: true, anchor: 'end' });
  useCloseOnScroll(moreMenuOpen, moreRef, () => setMoreMenuOpen(false), moreMenuRef);
  useCloseOnScroll(sortMenuOpen, sortRef, () => setSortMenuOpen(false), sortMenuRef);

  const clientFromServices = useMemo(
    () => findClientProfileById(clientId, bookings, transfers, excursions, flights),
    [clientId, bookings, transfers, excursions, flights],
  );

  // Fallback: if the client has no service records, build a profile from the
  // Redux clients collection directly (mirrors what ClientsPage does).
  const clientFromCollection = useMemo((): ClientProfile | undefined => {
    if (clientFromServices) return undefined;
    if (!clientId) return undefined;
    let decoded = clientId;
    try { decoded = decodeURIComponent(clientId); } catch { /* keep raw */ }
    const found = clients.find((c) => c._id === decoded);
    if (!found) return undefined;
    return {
      key: found._id,
      clientId: found._id,
      name: found.fullName,
      phone: found.phone,
      defaultCountryCode: found.defaultCountryCode,
      nationality: found.nationality,
      companionName: found.companionName,
      companionNationality: found.companionNationality,
      bookings: [],
      transfers: [],
      excursions: [],
      flights: [],
    };
  }, [clientFromServices, clientId, clients]);

  const client = clientFromServices ?? clientFromCollection;

  const canonicalClient = useMemo(
    () => (client?.clientId ? clients.find((c) => c._id === client.clientId) : undefined),
    [client?.clientId, clients],
  );

  // Ownership gate (UX only — the backend enforces the same rule with 403s).
  const { canModify } = useRecordPermissions();
  const mayModifyClient = canModify(canonicalClient?.createdById);

  const prefill = useMemo(
    () => ({
      clientId: client?.clientId ?? '',
      clientName: client?.name ?? '',
      clientPhone: client?.phone ?? '',
      clientNationality: client?.nationality ?? '',
    }),
    [client],
  );

  const totals = useMemo(() => {
    if (!client) return null;
    return buildProfileTotals(client, base, rates);
  }, [client, base, rates]);

  const records = useMemo(
    () => (client ? buildProfileRecords(client, base, rates, currencies) : []),
    [client, base, rates, currencies],
  );

  // Per-record base value, used by the "highest value" sort.
  const recordsMeta = useMemo(
    () => (client ? buildProfileRecordsMeta(client, base, rates) : []),
    [client, base, rates],
  );

  const monthly = useMemo(
    () => buildProfileMonthly(client, base, rates, lang, chartRange),
    [client, base, rates, lang, chartRange],
  );

  const bookingMetrics = useMemo(
    () => buildBookingMetrics(client, totals?.bookingCharged ?? 0),
    [client, totals],
  );

  const filteredRecords = useMemo(() => {
    const list = records.filter((r) => recordFilter === 'all' || r.kind === recordFilter);
    return [...list].sort((a, z) => {
      if (recordSort === 'recent') return z.date.localeCompare(a.date);
      if (recordSort === 'oldest') return a.date.localeCompare(z.date);
      const aMeta = recordsMeta.find((x) => x.id === a.id && x.kind === a.kind);
      const zMeta = recordsMeta.find((x) => x.id === z.id && x.kind === z.kind);
      return (zMeta?.amountBase ?? 0) - (aMeta?.amountBase ?? 0);
    });
  }, [records, recordFilter, recordSort, recordsMeta]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / ROWS_PER_PAGE));
  const pageRecords = filteredRecords.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);

  useEffect(() => {
    setPage(1);
  }, [recordFilter, recordSort]);

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  // Dismiss the open popovers on an outside click.
  useEffect(() => {
    if (!moreMenuOpen && !sortMenuOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (moreRef.current?.contains(target)) return;
      if (sortRef.current?.contains(target)) return;
      // The menus are portaled to <body> (Popover), so they are no longer DOM
      // descendants of their trigger wrapper; clicks inside them must not
      // dismiss the popover prematurely.
      if (moreMenuRef.current?.contains(target)) return;
      if (sortMenuRef.current?.contains(target)) return;
      setMoreMenuOpen(false);
      setSortMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [moreMenuOpen, sortMenuOpen]);

  if (!client) {
    return (
      <div className="cp-root">
        <div className="cp-notfound">
          <div className="cp-empty">
            <p className="cp-bar__title">{t('clientProfile.notFoundTitle')}</p>
            <p>{t('clientProfile.notFoundSubtitle')}</p>
          </div>
          <Link to="/" className="cp-btn cp-btn--ghost cp-notfound__link">
            <Msi name="arrow_back" size={18} />
            {t('nav.dashboard')}
          </Link>
        </div>
      </div>
    );
  }

  const closeMenus = () => {
    setMoreMenuOpen(false);
    setSortMenuOpen(false);
  };

  const issueInvoice = () =>
    printClientStatement({
      clientName: client.name,
      clientPhone: client.phone,
      clientDefaultCountryCode: client.defaultCountryCode,
      bookings: client.bookings,
      transfers: client.transfers,
      excursions: client.excursions,
      flights: client.flights,
    });

  const openWhatsApp = () => {
    type Candidate =
      | { kind: 'booking'; r: Booking }
      | { kind: 'transfer'; r: Transfer }
      | { kind: 'excursion'; r: Excursion }
      | { kind: 'flight'; r: Flight };
    const candidates: Candidate[] = [
      ...client.bookings.map((r) => ({ kind: 'booking' as const, r })),
      ...client.transfers.map((r) => ({ kind: 'transfer' as const, r })),
      ...client.excursions.map((r) => ({ kind: 'excursion' as const, r })),
      ...client.flights.map((r) => ({ kind: 'flight' as const, r })),
    ].sort((a, z) => (z.r.createdAt ?? '').localeCompare(a.r.createdAt ?? ''));

    for (const c of candidates) {
      if (!c.r.clientPhone) continue;
      if (c.kind === 'booking') {
        setWhatsAppTarget(buildBookingRecipient(c.r, whatsappDeps));
      } else if (c.kind === 'transfer') {
        setWhatsAppTarget(buildTransferRecipient(c.r, whatsappDeps));
      } else if (c.kind === 'excursion') {
        setWhatsAppTarget(
          buildExcursionRecipient(
            c.r,
            providers.find((p) => p._id === c.r.providerId),
            whatsappDeps,
          ),
        );
      } else {
        setWhatsAppTarget(
          buildFlightRecipient(
            c.r,
            airlines.find((a) => a._id === c.r.airlineId),
            whatsappDeps,
          ),
        );
      }
      return;
    }

    // Fallback: no service record had a phone — use the client's own phone
    // from the canonical Client document so WhatsApp still opens.
    const phone = canonicalClient?.phone || client.phone;
    if (phone) {
      const normalized = normalizePhoneForWhatsApp(
        phone,
        canonicalClient?.defaultCountryCode || client.defaultCountryCode,
      );
      setWhatsAppTarget({
        id: canonicalClient?._id ?? client.clientId ?? '',
        kind: 'booking',
        clientName: client.name,
        phone: normalized,
        rawPhone: phone,
        data: {},
      });
    }
  };

  const saveClient = (v: ClientEditValues) => {
    const nextName = v.fullName.trim() || client.name;
    const nextCC = v.defaultCountryCode || undefined;

    // Defense-in-depth: block if phone already belongs to another client
    if (v.phone && canonicalClient) {
      const iso = nextCC ? countryByDial(nextCC)?.code : undefined;
      const dup = findDuplicatePhoneClient(clients, v.phone, iso || '', canonicalClient._id);
      if (dup) return;
    }

    const iso = nextCC ? countryByDial(nextCC)?.code : undefined;

    if (canonicalClient) {
      dispatch(
        updateClient({
          ...canonicalClient,
          fullName: nextName,
          phone: v.phone || undefined,
          defaultCountryCode: nextCC,
          phoneNormalized: v.phone ? normalizePhoneE164(v.phone, iso) : undefined,
          nationality: v.nationality || undefined,
          companionName: v.companionName || undefined,
          companionNationality: v.companionNationality || undefined,
        }),
      );
    }

    for (const b of client.bookings) {
      dispatch(
        updateBooking({
          ...b,
          clientName: nextName,
          clientPhone: v.phone || undefined,
          clientDefaultCountryCode: nextCC,
          clientNationality: v.nationality || undefined,
          companionName: v.companionName || undefined,
          companionNationality: v.companionNationality || undefined,
        }),
      );
    }
    for (const tr of client.transfers) {
      dispatch(
        updateTransfer({
          ...tr,
          clientName: nextName,
          clientPhone: v.phone || undefined,
          clientDefaultCountryCode: nextCC,
        }),
      );
    }
    for (const e of client.excursions) {
      dispatch(
        updateExcursion({
          ...e,
          clientName: nextName,
          clientPhone: v.phone || undefined,
          clientDefaultCountryCode: nextCC,
        }),
      );
    }
    for (const f of client.flights) {
      dispatch(
        updateFlight({
          ...f,
          clientName: nextName,
          clientPhone: v.phone || undefined,
          clientDefaultCountryCode: nextCC,
        }),
      );
    }

    setEditOpen(false);
    if (nextName !== client.name) {
      navigate(client.clientId ? `/clients/${client.clientId}` : clientProfilePath(nextName), {
        replace: true,
      });
    }
  };

  const handleExportReport = async () => {
    setExportLoading(true);
    try {
      await printReport({
        apiUrl: API_URL,
        body: {
          type: 'client',
          lang,
          clientId: client.clientId || '',
          clientName: client.name,
        },
      });
    } catch (err) {
      console.error('Client report export error:', err);
    } finally {
      setExportLoading(false);
    }
  };

  // --- Derived view data ------------------------------------------------
  const charged = totals?.charged ?? 0;
  const paid = totals?.paid ?? 0;
  const remaining = totals?.remaining ?? 0;
  const paidShare = charged > 0 ? Math.max(0, Math.min(100, (paid / charged) * 100)) : 0;

  const totalServices =
    client.bookings.length + client.transfers.length + client.excursions.length + client.flights.length;
  const fullyPaidCount = records.filter((r) => r.statusTone === 'badge--success').length;
  const completeRate = totalServices > 0 ? (fullyPaidCount / totalServices) * 100 : 100;
  const avgBookingValue = bookingMetrics.averageNet;
  const health = Math.max(0, Math.min(100, paidShare));
  const healthLabel =
    health >= 90
      ? t('clientProfile.healthExcellent')
      : health >= 60
        ? t('clientProfile.healthGood')
        : t('clientProfile.healthRisk');

  const initials =
    client.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '—';

  const services = [
    { key: 'booking', label: t('clientProfile.svcHotels'), unit: t('clientProfile.unitBookings'), icon: 'hotel', tone: 'primary', count: client.bookings.length, value: totals?.bookingCharged ?? 0 },
    { key: 'flight', label: t('clientProfile.svcFlights'), unit: t('clientProfile.unitRotations'), icon: 'flight_takeoff', tone: 'tertiary', count: client.flights.length, value: totals?.flightCharged ?? 0 },
    { key: 'transfer', label: t('clientProfile.svcTransfers'), unit: t('clientProfile.unitDispatches'), icon: 'directions_car', tone: 'secondary', count: client.transfers.length, value: totals?.transferCharged ?? 0 },
    { key: 'excursion', label: t('clientProfile.svcExcursions'), unit: t('clientProfile.unitPackages'), icon: 'explore', tone: 'neutral', count: client.excursions.length, value: totals?.excursionCharged ?? 0 },
  ] as const;

  const donut = (() => {
    const circumference = 2 * Math.PI * 62;
    const slices = services.map((s) => ({
      key: s.key,
      label: s.label,
      value: s.value,
      color: STREAM_COLORS[s.key],
      pct: charged > 0 ? (s.value / charged) * 100 : 0,
    }));
    let acc = 0;
    const arcs = slices.map((s) => {
      const dash = (s.pct / 100) * circumference;
      const offset = -(acc / 100) * circumference;
      acc += s.pct;
      return { ...s, dash, offset, circumference };
    });
    return { circumference, arcs };
  })();

  const filterCounts: Record<RecordFilter, number> = {
    all: records.length,
    booking: client.bookings.length,
    flight: client.flights.length,
    transfer: client.transfers.length,
    excursion: client.excursions.length,
  };

  const filterTabs: { key: RecordFilter; label: string }[] = [
    { key: 'all', label: t('clientProfile.filterAll') },
    { key: 'booking', label: t('clientProfile.filterBookings') },
    { key: 'flight', label: t('clientProfile.filterFlights') },
    { key: 'transfer', label: t('clientProfile.filterTransfers') },
    { key: 'excursion', label: t('clientProfile.filterExcursions') },
  ];

  const sortLabel =
    recordSort === 'recent'
      ? t('clientProfile.sortNewest')
      : recordSort === 'oldest'
        ? t('clientProfile.sortOldest')
        : t('clientProfile.sortValue');

  const pageItems: (number | 'gap')[] =
    totalPages <= 7
      ? Array.from({ length: totalPages }, (_, i) => i + 1)
      : [1, 2, 3, 'gap', totalPages];

  const memberSince = t('clientProfile.memberSince').replace(
    '{date}',
    client.firstActivityDate ? formatDate(client.firstActivityDate) : '—',
  );

  return (
    <div className="cp-root">
      <div className="cp-shell">
        {/* 1. Quick action toolbar */}
        <div className="cp-bar">
          <div className="cp-bar__lead">
            <span className="cp-bar__dot" />
            <span className="cp-bar__title">{t('clientProfile.consoleTitle')}</span>
            <span className="cp-bar__sub cp-mono">{t('clientProfile.consoleSubtitle')}</span>
          </div>
          <div className="cp-bar__actions">
            <button className="cp-btn cp-btn--primary" type="button" onClick={() => setCreateOpen('booking')}>
              <Msi name="add_circle" size={18} />
              {t('clientProfile.quickNewBooking')}
            </button>
            <button className="cp-btn cp-btn--ghost" type="button" onClick={issueInvoice}>
              <Msi name="receipt_long" size={17} />
              {t('clientProfile.issueInvoice')}
            </button>
            {mayModifyClient && (
              <button className="cp-btn cp-btn--ghost" type="button" onClick={() => setEditOpen(true)}>
                <Msi name="edit" size={17} />
                {t('clientProfile.editProfile')}
              </button>
            )}
            <div className="cp-more" ref={moreRef}>
              <button
                className="cp-btn cp-btn--icon"
                type="button"
                aria-label={t('clientProfile.moreActions')}
                aria-expanded={moreMenuOpen}
                onClick={() => setMoreMenuOpen((o) => !o)}
              >
                <Msi name="more_horiz" size={20} />
              </button>
              {moreMenuOpen && (
                <Popover open={moreMenuOpen} triggerRef={moreRef}>
                <div
                  ref={moreMenuRef}
                  className={`cp-more__menu ${morePlacement.up ? 'cp-more__menu--up' : ''}`}
                  style={morePlacement.dx || morePlacement.dy ? { transform: `translate(${morePlacement.dx}px, ${morePlacement.dy}px)` } : undefined}
                >
                  <button type="button" className="cp-more__item" onClick={() => { closeMenus(); setCreateOpen('transfer'); }}>
                    <Msi name="directions_car" size={18} />
                    {t('clientProfile.newTransfer')}
                  </button>
                  <button type="button" className="cp-more__item" onClick={() => { closeMenus(); setCreateOpen('excursion'); }}>
                    <Msi name="explore" size={18} />
                    {t('clientProfile.newExcursion')}
                  </button>
                  <button type="button" className="cp-more__item" onClick={() => { closeMenus(); setCreateOpen('flight'); }}>
                    <Msi name="flight_takeoff" size={18} />
                    {t('clientProfile.newFlight')}
                  </button>
                  <button type="button" className="cp-more__item" onClick={() => { closeMenus(); openWhatsApp(); }}>
                    <Msi name="chat" size={18} />
                    {t('clientProfile.sendWhatsApp')}
                  </button>
                  <button type="button" className="cp-more__item" onClick={() => { closeMenus(); issueInvoice(); }}>
                    <Msi name="receipt_long" size={18} />
                    {t('clients.generateStatement')}
                  </button>
                  <button type="button" className="cp-more__item" disabled={exportLoading} onClick={() => { closeMenus(); void handleExportReport(); }}>
                    <Msi name="download" size={18} />
                    {exportLoading ? t('dashboard.exportPdfLoading') : t('clientProfile.exportReport')}
                  </button>
                </div>
                </Popover>
              )}
            </div>
          </div>
        </div>

        {/* 2. Hero / lifetime value deck */}
        <div className="cp-hero">
          <span className="cp-hero__glow cp-hero__glow--a" />
          <span className="cp-hero__glow cp-hero__glow--b" />
          <div className="cp-hero__grid">
            <div className="cp-hero__left">
              <div className="cp-avatar">
                <div className="cp-avatar__shield">
                  <span className="cp-avatar__initials">{initials}</span>
                  {client.nationality && <span className="cp-avatar__label">{client.nationality}</span>}
                </div>
                <span className="cp-avatar__badge">
                  <span className="cp-avatar__ping" />
                  <span className="cp-avatar__check">✓</span>
                </span>
              </div>
              <div className="cp-hero__bio">
                <div className="cp-hero__name-row">
                  <h1 className="cp-hero__name">{client.name}</h1>
                  <span className="cp-pill cp-pill--secondary">{t('clientProfile.tierEnterprise')}</span>
                </div>
                <p className="cp-hero__role">{memberSince}</p>
                <p className="cp-hero__where">
                  <Msi name="badge" size={16} />
                  {client.nationality || t('clientProfile.never')}
                  {client.companionName && (
                    <>
                      <span className="cp-hero__where-sep">•</span>
                      <span>{t('clientProfile.travelingWith')}: {client.companionName}</span>
                    </>
                  )}
                </p>
                <div className="cp-chiprow">
                  {client.phone && (
                    <div className="cp-chip">
                      <Msi name="call" size={16} />
                      <span className="cp-mono">{client.phone}</span>
                    </div>
                  )}
                  <div className="cp-chip">
                    <Msi name="group" size={16} />
                    <span className="cp-mono">
                      {formatNumber(client.bookings.length + client.transfers.length + client.excursions.length + client.flights.length, 0)}
                    </span>
                  </div>
                </div>
                <div className="cp-hero__balance">
                  <div className="cp-balance__item">
                    <span className={`cp-balance__dot${remaining <= 0.001 ? ' cp-balance__dot--ok' : ''}`} />
                    <span className="cp-balance__label cp-mono">{t('clientProfile.outstandingLabel')}:</span>
                    <span className={`cp-balance__value cp-mono${remaining > 0.001 ? ' cp-balance__value--error' : ' cp-balance__value--ok'}`}>
                      {formatMoney(remaining, base, currencies)}
                    </span>
                  </div>
                  <span className="cp-balance__sep">•</span>
                  <div className="cp-balance__item">
                    <Msi name="verified_user" size={16} style={{ color: 'var(--c-secondary)' }} />
                    <span className="cp-balance__label cp-mono">{t('clientProfile.valueLabel')}:</span>
                    <span className="cp-balance__value cp-balance__value--ok cp-mono">{formatMoney(charged, base, currencies)}</span>
                    <span className="cp-balance__hint cp-mono">{formatNumber(paidShare, 0)}%</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="cp-hero__stats">
              <div className="cp-stat cp-stat--wide">
                <div className="cp-stat__head">
                  <span className="cp-caps">{t('clientProfile.ltv')}</span>
                  <span className="cp-stat__trend cp-mono">
                    <Msi name="trending_up" size={14} />
                    {formatNumber(paidShare, 1)}%
                  </span>
                </div>
                <div className="cp-stat__value">
                  <strong>{formatMoney(charged, base, currencies)}</strong>
                  <span className="cp-stat__unit cp-mono">{base}</span>
                </div>
              </div>
              <div className="cp-stat">
                <span className="cp-caps">{t('clientProfile.fulfillment')}</span>
                <div className="cp-stat__value cp-stat__value--sm">
                  <strong>{formatNumber(totalServices, 0)}</strong>
                  <span className="cp-stat__unit cp-mono">{t('clientProfile.services')}</span>
                </div>
                <div className="cp-stat__foot cp-mono">
                  <Msi name="task_alt" size={16} />
                  <span>
                    {formatNumber(completeRate, 0)}% {t('clientProfile.completeRate')}
                  </span>
                </div>
              </div>
              <div className="cp-stat">
                <span className="cp-caps">{t('clientProfile.health')}</span>
                <div className="cp-stat__value cp-stat__value--sm cp-stat__value--ok">
                  <strong>{formatNumber(health, 1)}</strong>
                  <span className="cp-stat__unit cp-mono">/ 100</span>
                </div>
                <div className="cp-stat__foot cp-mono">
                  <span className="cp-stat__foot-dot" />
                  <span>{healthLabel}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Service engagement chips */}
        <div className="cp-svc-row">
          {services.map((s) => {
            const pct = charged > 0 ? (s.value / charged) * 100 : 0;
            return (
              <div key={s.key} className="cp-svc">
                <div className="cp-svc__lead">
                  <div className={`cp-svc__icon cp-svc__icon--${s.tone}`}>
                    <Msi name={s.icon} size={24} />
                  </div>
                  <div className="cp-svc__meta">
                    <span className="cp-svc__label cp-mono">{s.label}</span>
                    <span className="cp-svc__count">
                      {formatNumber(s.count, 0)} {s.unit}
                    </span>
                  </div>
                </div>
                <div className="cp-svc__val cp-mono">
                  <span className={`cp-svc__amount cp-svc__amount--${s.tone}`}>
                    {formatMoney(s.value, base, currencies)}
                  </span>
                  <span className="cp-svc__vol cp-caps">
                    {t('clientProfile.volSuffix').replace('{pct}', formatNumber(pct, 0))}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4. Financial & analytics */}
        <div className="cp-fin">
          {/* Left: spend distribution donut */}
          <div className="cp-card">
            <div>
              <div className="cp-card__head">
                <div>
                  <h2 className="cp-card__title">{t('clientProfile.spendDistribution')}</h2>
                  <p className="cp-card__sub cp-mono">{t('clientProfile.spendDistributionSub')}</p>
                </div>
              </div>

              {charged <= 0 ? (
                <div className="cp-empty">{t('dashboard.noDataYet')}</div>
              ) : (
                <>
                  <div className="cp-donut">
                    <svg viewBox="0 0 160 160">
                      <circle
                        cx="80"
                        cy="80"
                        r="62"
                        fill="none"
                        stroke="var(--c-surface-container-highest)"
                        strokeWidth="16"
                      />
                      {donut.arcs.map((a) =>
                        a.pct > 0 ? (
                          <circle
                            key={a.key}
                            cx="80"
                            cy="80"
                            r="62"
                            fill="none"
                            stroke={a.color}
                            strokeWidth="16"
                            strokeLinecap="round"
                            strokeDasharray={`${a.dash} ${a.circumference}`}
                            strokeDashoffset={a.offset}
                          />
                        ) : null,
                      )}
                    </svg>
                    <div className="cp-donut__center">
                      <span className="cp-donut__value">{formatMoney(charged, base, currencies)}</span>
                      <span className="cp-donut__label cp-caps">{t('clientProfile.totalSpend')}</span>
                    </div>
                  </div>
                  <div className="cp-legend cp-mono">
                    {donut.arcs.map((a) => (
                      <div key={a.key} className="cp-legend__row">
                        <span className="cp-legend__name">
                          <span className="cp-legend__dot" style={{ backgroundColor: a.color }} />
                          {a.label}
                        </span>
                        <span className="cp-legend__nums">
                          <span className="cp-legend__pct">{formatNumber(a.pct, 0)}%</span>
                          <span className="cp-legend__val">{formatMoney(a.value, base, currencies)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="cp-fin__note cp-mono">
                <span className="cp-fin__note-lead">
                  <Msi name="credit_card" size={16} />
                  <span>{t('clientProfile.settlement')}</span>
                </span>
                <span className="cp-fin__note-active">{t('clientProfile.perfActive')}</span>
              </div>
            </div>
          </div>

          {/* Right: spend velocity chart */}
          <div className="cp-card">
            <div className="cp-card__head">
              <div>
                <h2 className="cp-card__title">{t('clientProfile.spendVelocity')}</h2>
                <p className="cp-card__sub cp-mono">{t(`clientProfile.spendVelocityRange.${chartRange}`)}</p>
              </div>
              <div className="cp-ranges cp-mono" role="group" aria-label={t('clientProfile.spendVelocity')}>
                {(['3m', '6m', '1y', 'all'] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    className={`cp-ranges__btn${chartRange === range ? ' cp-ranges__btn--active' : ''}`}
                    aria-pressed={chartRange === range}
                    onClick={() => setChartRange(range)}
                  >
                    {range === 'all' ? t('clientProfile.rangeAllTime') : range.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="cp-chartwrap">
              <Suspense fallback={<div className="dash-chart__ph" aria-hidden="true" />}>
                <ClientProfileChart
                  monthly={monthly}
                  t={t}
                  fmt={(amount, currency) => formatMoney(amount, currency, currencies)}
                  currency={base}
                  rtl={lang === 'ar'}
                  compact={false}
                  showCurrentPeriod={false}
                />
              </Suspense>
            </div>

            <div className="cp-kpis cp-mono">
              <div className="cp-kpi">
                <span className="cp-caps">{t('clientProfile.avgBookingNet')}</span>
                <span className="cp-kpi__value cp-kpi__value--primary">{formatMoney(avgBookingValue, base, currencies)}</span>
              </div>
              <div className="cp-kpi">
                <span className="cp-caps">{t('clientProfile.avgLeadTime')}</span>
                <span className="cp-kpi__value cp-kpi__value--tertiary">
                  {bookingMetrics.averageLeadDays === null ? '—' : `${formatNumber(bookingMetrics.averageLeadDays, 0)} ${t('clientProfile.daysShort')}`}
                </span>
              </div>
              <div className="cp-kpi">
                <span className="cp-caps">{t('clientProfile.cancellationRate')}</span>
                <span className="cp-kpi__row">
                  <span className="cp-kpi__value cp-kpi__value--secondary">{formatNumber(bookingMetrics.cancellationRate, 1)}%</span>
                  <Msi name="verified" size={16} />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Client records / manifest */}
        <div className="cp-log">
          <div className="cp-log__toolbar">
            <div>
              <div className="cp-log__title-row">
                <h2 className="cp-log__title">{t('clientProfile.serviceHistory')}</h2>
                <span className="cp-log__count cp-mono">
                  {t('clientProfile.recordsUnit').replace('{count}', formatNumber(records.length, 0))}
                </span>
              </div>
              <p className="cp-card__sub cp-mono">{t('clientProfile.serviceHistorySub')}</p>
            </div>
            <div className="cp-log__controls">
              <div className="cp-filters cp-mono">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`cp-filters__btn${recordFilter === tab.key ? ' cp-filters__btn--active' : ''}`}
                    onClick={() => setRecordFilter(tab.key)}
                  >
                    {tab.label} ({formatNumber(filterCounts[tab.key], 0)})
                  </button>
                ))}
              </div>
              <div className="cp-more" ref={sortRef}>
                <button
                  type="button"
                  className="cp-sort cp-mono"
                  aria-expanded={sortMenuOpen}
                  onClick={() => setSortMenuOpen((o) => !o)}
                >
                  <Msi name="swap_vert" size={16} />
                  <span>{sortLabel}</span>
                  <Msi name="expand_more" size={16} />
                </button>
                {sortMenuOpen && (
                  <Popover open={sortMenuOpen} triggerRef={sortRef}>
                  <div
                    ref={sortMenuRef}
                    className={`cp-more__menu ${sortPlacement.up ? 'cp-more__menu--up' : ''}`}
                    style={sortPlacement.dx || sortPlacement.dy ? { transform: `translate(${sortPlacement.dx}px, ${sortPlacement.dy}px)` } : undefined}
                  >
                    {(['recent', 'oldest', 'value'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        className="cp-more__item"
                        onClick={() => { setRecordSort(key); setSortMenuOpen(false); }}
                      >
                        <Msi name={key === 'value' ? 'payments' : 'schedule'} size={18} />
                        {key === 'recent'
                          ? t('clientProfile.sortNewest')
                          : key === 'oldest'
                            ? t('clientProfile.sortOldest')
                            : t('clientProfile.sortValue')}
                      </button>
                    ))}
                  </div>
                  </Popover>
                )}
              </div>
            </div>
          </div>

          {records.length === 0 ? (
            <div className="cp-empty">{t('clientProfile.recordsEmpty')}</div>
          ) : (
            <>
              <div className="cp-log__rows">
                {pageRecords.map((r) => {
                  const tone = r.statusTone === 'badge--success' ? 'paid' : r.statusTone === 'badge--danger' ? 'due' : 'partial';
                  return (
                    <Link key={`${r.kind}-${r.id}`} to={r.link} className="cp-record">
                      <div className="cp-record__lead">
                        <div className={`cp-record__icon cp-record__icon--${KIND_TONE[r.kind]}`}>
                          <Msi name={KIND_ICON[r.kind]} size={24} />
                        </div>
                        <div className="cp-record__body">
                          <div className="cp-record__top">
                            <span className={`cp-record__ref cp-mono cp-record__ref--${KIND_TONE[r.kind]}`}>
                              {r.refLabel}
                            </span>
                            <span className="cp-record__type cp-mono">{t(KIND_TYPE_KEY[r.kind])}</span>
                          </div>
                          <h3 className="cp-record__title">{r.title}</h3>
                          <p className="cp-record__sub">{r.sub}</p>
                        </div>
                      </div>
                      <div className="cp-record__trail">
                        <div className="cp-record__date cp-mono">
                          <span className="cp-record__date-main">{formatDate(r.date)}</span>
                          <span className="cp-record__date-sub">{t(KIND_TYPE_KEY[r.kind])}</span>
                        </div>
                        <div className="cp-record__amt cp-mono">
                          <span className="cp-record__amount">{r.amount}</span>
                          <span className="cp-record__amount-sub">{t(KIND_AMOUNT_KEY[r.kind])}</span>
                        </div>
                        <span className={`cp-status cp-status--${tone}`}>
                          <span className="cp-status__dot" />
                          {t(r.statusKey)}
                        </span>
                        <span className="cp-record__go">
                          <Msi name="chevron_right" size={18} />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="cp-pager">
                <span className="cp-pager__info cp-mono">
                  {t('clientProfile.showingRecords')
                    .replace('{shown}', formatNumber(pageRecords.length, 0))
                    .replace('{total}', formatNumber(filteredRecords.length, 0))}
                </span>
                <div className="cp-pager__pages cp-mono">
                  {pageItems.map((item, i) =>
                    item === 'gap' ? (
                      <span key={`gap-${i}`} className="cp-pager__gap">…</span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        className={`cp-pager__num${item === page ? ' cp-pager__num--active' : ''}`}
                        onClick={() => setPage(item)}
                      >
                        {item}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    className="cp-pager__next cp-mono"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  >
                    <span>{t('clientProfile.nextPage')}</span>
                    <Msi name="arrow_forward" size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {editOpen && (
        <EditClientModal client={client} onClose={() => setEditOpen(false)} onSave={saveClient} />
      )}

      <BookingForm
        open={createOpen === 'booking'}
        editing={null}
        prefill={prefill}
        onClose={() => setCreateOpen(null)}
      />
      <TransferForm
        open={createOpen === 'transfer'}
        editing={null}
        prefill={prefill}
        onClose={() => setCreateOpen(null)}
      />
      <ExcursionForm
        open={createOpen === 'excursion'}
        editing={null}
        prefill={prefill}
        onClose={() => setCreateOpen(null)}
      />
      <FlightForm
        open={createOpen === 'flight'}
        editing={null}
        prefill={prefill}
        onClose={() => setCreateOpen(null)}
      />

      <WhatsAppSendModal open={!!whatsAppTarget} recipient={whatsAppTarget} onClose={() => setWhatsAppTarget(null)} />
    </div>
  );
}
