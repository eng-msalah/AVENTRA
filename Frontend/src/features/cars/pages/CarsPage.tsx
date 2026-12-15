import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Car, CurrencyCode, OperationalCost } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  archiveCar,
  deleteCar,
  removeOperationalCost,
  restoreCar,
} from '@/features/cars/carsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { CarForm } from '@/features/cars/components/CarForm';
import { CarCostForm } from '@/features/cars/components/CarCostForm';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  carPeriodTotals,
  fleetTotals,
  inDateRange,
  type CarPeriodTotals,
} from '@/shared/utils/finance/carTotals';
import { transferRevenueBase, transferTotals } from '@/shared/utils/finance/transferTotals';
import { convertAmount } from '@/shared/utils/finance/currency';
import { currencySymbol, formatDate, round2, todayISO } from '@/shared/utils/format';
import { CarDossier } from '@/features/cars/components/CarDossier';
import { CarTripsHistoryModal } from '@/features/cars/components/CarTripsHistoryModal';
import { CarCostEntriesModal } from '@/features/cars/components/CarCostEntriesModal';
import { CarsHeader } from '@/features/cars/components/CarsHeader';
import { CarsFilterBar } from '@/features/cars/components/CarsFilterBar';
import { CarsEmpty } from '@/features/cars/components/CarsEmpty';
import { CarsKpis } from '@/features/cars/components/CarsKpis';
import { CarsAnalytics } from '@/features/cars/components/CarsAnalytics';
import { CarsRoster } from '@/features/cars/components/CarsRoster';
import '@/features/cars/components/cars.css';
import '@/features/cars/components/carsOps.css';

export default function CarsPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const cars = useAppSelector((s) => s.cars.cars);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const [searchParams] = useSearchParams();

  const today = todayISO();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [carFormOpen, setCarFormOpen] = useState(false);
  const [editingCar, setEditingCar] = useState<Car | null>(null);

  const [costFormCar, setCostFormCar] = useState<Car | null>(null);
  const [editingCost, setEditingCost] = useState<OperationalCost | null>(null);

  const [tripsCar, setTripsCar] = useState<Car | null>(null);
  const [costsCar, setCostsCar] = useState<Car | null>(null);

  const [deleting, setDeleting] = useState<Car | null>(null);

  const focusCarId = searchParams.get('car') ?? undefined;
  const [selectedId, setSelectedId] = useState<string>(focusCarId ?? '');

  useEffect(() => {
    if (!focusCarId) return;
    const match = cars.find((c) => c._id === focusCarId);
    if (!match) return;
    setSelectedId(focusCarId);
    setTripsCar(match);
  }, [focusCarId, cars]);

  const from = dateFrom || undefined;
  const to = dateTo || undefined;

  const refCurrency: CurrencyCode = useMemo(
    () => currencies.find((c) => c.code !== base)?.code ?? base,
    [currencies, base],
  );

  const fleet = useMemo(
    () => fleetTotals(cars, transfers, base, rates, from, to),
    [cars, transfers, base, rates, from, to],
  );
  const revenue = round2(fleet.revenueBase);
  const costsTotal = round2(fleet.costsBase);
  const profit = round2(fleet.netProfitBase);
  const margin = revenue > 0.001 ? (profit / revenue) * 100 : null;

  const activeCount = cars.filter((c) => !c.archived).length;
  const activePct = cars.length > 0 ? (activeCount / cars.length) * 100 : 0;

  const carIds = useMemo(() => new Set(cars.map((c) => c._id)), [cars]);

  const periodTrips = useMemo(
    () => transfers.filter((tr) => carIds.has(tr.carId) && inDateRange(tr.date, from, to)),
    [transfers, carIds, from, to],
  );

  const settledCount = useMemo(
    () => periodTrips.filter((tr) => transferTotals(tr, base, rates).remaining <= 0.001).length,
    [periodTrips, base, rates],
  );

  const costEntryCount = useMemo(
    () =>
      cars.reduce(
        (sum, car) =>
          sum + (car.operationalCosts ?? []).filter((c) => inDateRange(c.date, from, to)).length,
        0,
      ),
    [cars, from, to],
  );

  const trend = useMemo(() => {
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    let cur = 0;
    let prev = 0;
    for (const tr of transfers) {
      if (!tr.createdAt || !carIds.has(tr.carId)) continue;
      const key = tr.createdAt.slice(0, 7);
      if (key === curKey) cur += transferRevenueBase(tr, base, rates);
      else if (key === prevKey) prev += transferRevenueBase(tr, base, rates);
    }
    if (prev <= 0) return null;
    const pct = ((cur - prev) / prev) * 100;
    return { up: pct >= 0, pct: Math.abs(pct) };
  }, [transfers, carIds, base, rates]);

  const carTotals = useMemo(
    () =>
      cars.map((car) => ({
        car,
        totals: carPeriodTotals(car, transfers, base, rates, from, to),
      })),
    [cars, transfers, base, rates, from, to],
  );

  const revRows = useMemo(
    () =>
      carTotals
        .filter((r) => r.totals.revenueBase > 0.001)
        .sort((a, b) => b.totals.revenueBase - a.totals.revenueBase),
    [carTotals],
  );
  const tripRows = useMemo(
    () =>
      carTotals.filter((r) => r.totals.trips > 0).sort((a, b) => b.totals.trips - a.totals.trips),
    [carTotals],
  );

  const fleetTrips = useMemo(
    () => carTotals.reduce((sum, r) => sum + r.totals.trips, 0),
    [carTotals],
  );

  const topShare =
    revRows.length > 0 && revenue > 0.001 ? revRows[0].totals.revenueBase / revenue : 0;

  const peg = convertAmount(1, refCurrency, base, rates);
  const baseSymbol = currencySymbol(base, currencies);
  const unitCode = baseSymbol === base ? undefined : base;

  const selectedCar = useMemo(() => {
    const byId = cars.find((c) => c._id === selectedId);
    if (byId) return byId;
    return cars.find((c) => !c.archived) ?? cars[0] ?? null;
  }, [cars, selectedId]);

  const periodLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return dateFrom === dateTo
        ? formatDate(dateFrom)
        : `${formatDate(dateFrom)} – ${formatDate(dateTo)}`;
    }
    if (dateFrom) return formatDate(dateFrom);
    if (dateTo) return formatDate(dateTo);
    return formatDate(today);
  }, [dateFrom, dateTo, today]);

  /* ---- Handlers ------------------------------------------------- */
  const openAdd = () => {
    setEditingCar(null);
    setCarFormOpen(true);
  };
  const openEdit = (car: Car) => {
    setEditingCar(car);
    setCarFormOpen(true);
  };
  const openAddCost = (car: Car) => {
    setEditingCost(null);
    setCostFormCar(car);
  };
  const openEditCost = (car: Car, cost: OperationalCost) => {
    setEditingCost(cost);
    setCostFormCar(car);
  };
  const openDelete = (car: Car) => setDeleting(car);

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    const linked = transfers.filter((x) => x.carId === deleting._id).length;
    if (linked > 0) {
      if (deleting.archived) dispatch(restoreCar(deleting._id));
      else dispatch(archiveCar(deleting._id));
    } else {
      dispatch(deleteCar(deleting._id));
    }
    setDeleting(null);
  };

  const deletingLinkedCount = deleting
    ? transfers.filter((x) => x.carId === deleting._id).length
    : 0;
  const deleteBlocked = deletingLinkedCount > 0;
  const willRestoreOnBlocked = deleteBlocked && deleting?.archived;

  const confirmRemoveCost = (carId: string, costId: string) => {
    dispatch(removeOperationalCost({ carId, costId }));
  };

  const exportLedger = () => {
    const rows: string[][] = [['Car', 'Type', 'Description', 'Amount', 'Currency', 'Date']];
    for (const car of cars) {
      for (const c of (car.operationalCosts ?? []).filter((x) =>
        inDateRange(x.date, from, to),
      )) {
        rows.push([
          car.carType,
          t(`cost.type.${c.type}`),
          c.description ?? '',
          String(c.amount),
          c.currency,
          c.date,
        ]);
      }
    }
    const csv = rows
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cost-ledger-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedTrips = selectedCar
    ? transfers
        .filter((tr) => tr.carId === selectedCar._id)
        .filter((tr) => inDateRange(tr.date, from, to))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const selectedCosts = selectedCar
    ? (selectedCar.operationalCosts ?? []).filter((c) => inDateRange(c.date, from, to))
    : [];
  const selectedTotals: CarPeriodTotals | null = selectedCar
    ? carPeriodTotals(selectedCar, transfers, base, rates, from, to)
    : null;

  const showRoster = cars.length > 1;

  const handleRangeChange = (nextFrom: string, nextTo: string) => {
    setDateFrom(nextFrom);
    setDateTo(nextTo);
  };

  return (
    <div className="fleet-root">
      <div className="fleet-stack">
        <CarsHeader onExport={exportLedger} onAdd={openAdd} />

        <CarsFilterBar
          dateFrom={dateFrom}
          dateTo={dateTo}
          onRangeChange={handleRangeChange}
          refCurrency={refCurrency}
          base={base}
          peg={peg}
        />

        {cars.length === 0 ? (
          <CarsEmpty onAdd={openAdd} />
        ) : (
          <>
            <CarsKpis
              revenue={revenue}
              costsTotal={costsTotal}
              profit={profit}
              margin={margin}
              carsCount={cars.length}
              activePct={activePct}
              settledCount={settledCount}
              costEntryCount={costEntryCount}
              trend={trend}
              base={base}
              refCurrency={refCurrency}
              rates={rates}
              currencies={currencies}
              unitCode={unitCode}
            />

            <CarsAnalytics
              revRows={revRows}
              tripRows={tripRows}
              revenue={revenue}
              fleetTrips={fleetTrips}
              topShare={topShare}
              base={base}
              currencies={currencies}
              unitCode={unitCode}
            />

            {showRoster && (
              <CarsRoster
                cars={cars}
                selectedId={selectedCar?._id ?? ''}
                onSelect={setSelectedId}
              />
            )}

            {selectedCar && selectedTotals && (
              <CarDossier
                car={selectedCar}
                totals={selectedTotals}
                costs={selectedCosts}
                trips={selectedTrips}
                base={base}
                refCode={refCurrency}
                rates={rates}
                currencies={currencies}
                periodLabel={periodLabel}
                onOpenTrips={(car) => setTripsCar(car)}
                onOpenCosts={(car) => setCostsCar(car)}
                onAddCost={openAddCost}
                onEditCar={openEdit}
                onArchive={(car) => dispatch(archiveCar(car._id))}
                onRestore={(car) => dispatch(restoreCar(car._id))}
                onDelete={openDelete}
              />
            )}
          </>
        )}
      </div>

      <CarForm open={carFormOpen} editing={editingCar} onClose={() => setCarFormOpen(false)} />

      <CarCostForm
        open={!!costFormCar}
        car={costFormCar}
        editingCost={editingCost}
        onClose={() => setCostFormCar(null)}
      />

      {tripsCar && (
        <CarTripsHistoryModal
          open={!!tripsCar}
          car={tripsCar}
          trips={transfers
            .filter((tr) => tr.carId === tripsCar._id)
            .filter((tr) => inDateRange(tr.date, from, to))
            .sort((a, b) => b.date.localeCompare(a.date))}
          currencies={currencies}
          onClose={() => setTripsCar(null)}
        />
      )}

      {costsCar && (
        <CarCostEntriesModal
          open={!!costsCar}
          car={costsCar}
          costs={(costsCar.operationalCosts ?? []).filter((c) => inDateRange(c.date, from, to))}
          currencies={currencies}
          onAddCost={openAddCost}
          onEditCost={openEditCost}
          onRemoveCost={confirmRemoveCost}
          onClose={() => setCostsCar(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'cars.deleteBlockedTitle' : 'cars.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('cars.deleteBlockedMessage').replace(
                '{count}',
                String(deletingLinkedCount),
              )}\n${deleting?.carType ?? ''}`
            : `${t('cars.deleteConfirmMessage')}\n${deleting?.carType ?? ''}`
        }
        confirmLabel={t(
          !deleteBlocked
            ? 'common.delete'
            : willRestoreOnBlocked
              ? 'cars.restore'
              : 'cars.archiveAction',
        )}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
