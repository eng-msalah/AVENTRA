import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Flight } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { deleteFlight, archiveFlight, restoreFlight } from '@/features/flights/flightsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { buildFlightRecipient } from '@/shared/utils/messaging/whatsapp';
import { formatMoney, formatNumber, todayISO } from '@/shared/utils/format';
import { FlightForm } from '@/features/flights/components/FlightForm';
import { WhatsAppSendModal } from '@/features/messages/components/WhatsAppSendModal';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  PAGE_SIZE,
  buildAirlineNameMap,
  buildFlightAnalytics,
  buildFlightCounts,
  buildFilteredFlights,
  buildUnpaidIds,
  csvCell,
  downloadText,
  type FilterKey,
} from '@/features/flights/flightsView';
import { FlightsHeader } from '@/features/flights/components/FlightsHeader';
import { FlightsStats } from '@/features/flights/components/FlightsStats';
import { FlightsAlert } from '@/features/flights/components/FlightsAlert';
import { FlightsToolbar } from '@/features/flights/components/FlightsToolbar';
import { FlightsResults } from '@/features/flights/components/FlightsResults';
import { FlightsSidebar } from '@/features/flights/components/FlightsSidebar';
import '@/features/flights/components/flightsOps.css';

export default function FlightsPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const flights = useAppSelector((s) => s.flights.flights);
  const airlines = useAppSelector((s) => s.airlines.airlines);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const { printFlightInvoice } = useInvoices();
  const whatsappDeps = useWhatsAppDeps();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [lookup, setLookup] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Flight | null>(null);
  const [deleting, setDeleting] = useState<Flight | null>(null);
  const [whatsAppTarget, setWhatsAppTarget] = useState<Flight | null>(null);
  const [alertDismissed, setAlertDismissed] = useState(false);

  const today = todayISO();

  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('flight');
    const q = searchParams.get('q');
    if (q) setSearch(q);
    if (!id) return;
    const found = flights.find((f) => f._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, flights]);

  const airlineName = useMemo(() => buildAirlineNameMap(airlines), [airlines]);

  const active = useMemo(() => flights.filter((f) => !f.archived), [flights]);
  const archivedCount = flights.length - active.length;

  const unpaidIds = useMemo(() => buildUnpaidIds(active, base, rates), [active, base, rates]);

  const analytics = useMemo(
    () => buildFlightAnalytics(active, base, rates, today),
    [active, base, rates, today],
  );

  const todayFlights = useMemo(
    () => active.filter((f) => f.departureDate === today),
    [active, today],
  );
  const upcomingFlights = useMemo(
    () => active.filter((f) => f.departureDate && f.departureDate >= today),
    [active, today],
  );
  const completedFlights = useMemo(
    () => active.filter((f) => f.departureDate && f.departureDate < today),
    [active, today],
  );
  const unpaidFlights = useMemo(
    () => active.filter((f) => unpaidIds.has(f._id)),
    [active, unpaidIds],
  );
  const pendingFlights = unpaidFlights;

  const counts: Record<FilterKey, number> = buildFlightCounts(
    flights,
    { upcoming: upcomingFlights, today: todayFlights, unpaid: unpaidFlights },
    archivedCount,
  );

  const filtered = useMemo(
    () =>
      buildFilteredFlights(
        flights,
        filter,
        search,
        { upcoming: upcomingFlights, today: todayFlights, unpaid: unpaidFlights },
        airlineName,
      ),
    [flights, filter, search, upcomingFlights, todayFlights, unpaidFlights, airlineName],
  );

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filtered]);

  const shown = filtered.slice(0, visible);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (flight: Flight) => {
    setEditing(flight);
    setFormOpen(true);
  };

  const toggleArchive = (flight: Flight) => {
    if (flight.archived) dispatch(restoreFlight(flight._id));
    else dispatch(archiveFlight(flight._id));
  };

  const confirmDelete = () => {
    if (deleting) dispatch(deleteFlight(deleting._id));
    setDeleting(null);
  };

  const handleExport = () => {
    const header = [
      'Flight',
      'Airline',
      'PNR',
      'Client',
      'From',
      'To',
      'Departure',
      'Passengers',
      'Price',
      'Currency',
      'Remaining',
      'Status',
    ];
    const rows: string[][] = [header];
    for (const f of filtered) {
      const tt = flightTotals(f, base, rates);
      rows.push([
        f.flightCode || f.flightNumber || '',
        airlineName.get(f.airlineId) ?? '',
        f.pnr ?? '',
        f.clientName,
        f.from,
        f.to,
        `${f.departureDate} ${f.departureTime}`.trim(),
        String(f.passengers ?? 0),
        String(Math.round(f.clientPrice * 100) / 100),
        f.clientCurrency,
        String(Math.round(tt.remaining * 100) / 100),
        f.archived ? 'Archived' : 'Active',
      ]);
    }
    downloadText(
      `\ufeff${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`,
      'Aviora-Flights.csv',
    );
  };

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    setFilter('all');
    setSearch(lookup.trim());
  };

  const alert =
    !alertDismissed && pendingFlights.length > 0
      ? {
          text: t('flights.ops.alert.text')
            .replace('{count}', formatNumber(pendingFlights.length, 0))
            .replace('{amount}', formatMoney(analytics.outstandingBase, base, currencies)),
          onAction: () => {
            setFilter('unpaid');
            setSearch('');
          },
        }
      : null;

  return (
    <div className="flc-root">
      <FlightsHeader activeCount={active.length} onExport={handleExport} onAdd={openAdd} />

      <FlightsStats
        analytics={analytics}
        activeCount={active.length}
        flightsCount={flights.length}
        upcomingCount={upcomingFlights.length}
        todayCount={todayFlights.length}
        completedCount={completedFlights.length}
        pendingCount={pendingFlights.length}
        base={base}
      />

      {alert && (
        <FlightsAlert
          text={alert.text}
          onAction={alert.onAction}
          onDismiss={() => setAlertDismissed(true)}
        />
      )}

      <div className="flc-workspace">
        <div className="flc-main">
          <FlightsToolbar
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
          />

          <FlightsResults
            shown={shown}
            filteredCount={filtered.length}
            base={base}
            rates={rates}
            unpaidIds={unpaidIds}
            today={today}
            airlineName={airlineName}
            bookings={bookings}
            onEdit={openEdit}
            onToggleArchive={toggleArchive}
            onDelete={setDeleting}
            onWhatsApp={setWhatsAppTarget}
            onPrintInvoice={printFlightInvoice}
            onAdd={openAdd}
            onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
          />
        </div>

        <FlightsSidebar
          analytics={analytics}
          activeCount={active.length}
          archivedCount={archivedCount}
          base={base}
          rates={rates}
          lookup={lookup}
          onLookupChange={setLookup}
          onLookup={handleLookup}
          onEdit={openEdit}
        />
      </div>

      <FlightForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <WhatsAppSendModal
        open={!!whatsAppTarget}
        recipient={
          whatsAppTarget
            ? buildFlightRecipient(
                whatsAppTarget,
                airlines.find((a) => a._id === whatsAppTarget.airlineId),
                whatsappDeps,
              )
            : null
        }
        onClose={() => setWhatsAppTarget(null)}
      />

      <ConfirmDialog
        open={!!deleting}
        title={t('flight.deleteTitle')}
        message={`${t('common.deleteConfirm')}\n${deleting?.clientName ?? ''} — ${deleting?.flightNumber ?? '—'}`}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
