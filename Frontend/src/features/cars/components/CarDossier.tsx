import { useMemo } from 'react';
import type { Car, Currency, CurrencyCode, OperationalCost, Transfer } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { Msi } from '@/shared/components/ui';
import type { CarPeriodTotals } from '@/shared/utils/finance/carTotals';
import { transferRevenueBase } from '@/shared/utils/finance/transferTotals';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { formatMoney, formatNumber, round2 } from '@/shared/utils/format';
import { COST_TYPES, dualText } from '../carsView';

/* ── Vehicle dossier ────────────────────────────────────────────── */
export function CarDossier({
  car,
  totals,
  costs,
  trips,
  base,
  refCode,
  rates,
  currencies,
  periodLabel,
  onOpenTrips,
  onOpenCosts,
  onAddCost,
  onEditCar,
  onArchive,
  onRestore,
  onDelete,
}: {
  car: Car;
  totals: CarPeriodTotals;
  costs: OperationalCost[];
  trips: Transfer[];
  base: CurrencyCode;
  refCode: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  periodLabel: string;
  onOpenTrips: (car: Car) => void;
  onOpenCosts: (car: Car) => void;
  onAddCost: (car: Car) => void;
  onEditCar: (car: Car) => void;
  onArchive: (car: Car) => void;
  onRestore: (car: Car) => void;
  onDelete: (car: Car) => void;
}) {
  const { t } = useI18n();

  const net = round2(totals.netProfitBase);
  const margin = totals.revenueBase > 0.001 ? (net / totals.revenueBase) * 100 : null;
  const netDual = dualText(net, base, refCode, rates, currencies);

  const totalCosts = round2(totals.costsBase);
  const categories = useMemo(
    () =>
      COST_TYPES.map(({ type, icon }) => {
        const entries = costs.filter((c) => c.type === type);
        const amount = round2(
          entries.reduce(
            (sum, c) => sum + (convertAmount(c.amount, c.currency, base, rates) ?? 0),
            0,
          ),
        );
        const pct = totalCosts > 0.001 ? (amount / totalCosts) * 100 : 0;
        return { type, icon, amount, pct, count: entries.length };
      }),
    [costs, base, rates, totalCosts],
  );

  const handshake = trips.slice(0, 5);

  return (
    <section className="fleet-dossier">
      <div className="fleet-dossier__head">
        <div className="fleet-dossier__id">
          <span className="fleet-dossier__avatar">
            <Msi name="directions_car" size={28} />
          </span>
          <div className="fleet-dossier__idtext">
            <div className="fleet-dossier__names">
              <h2 className="fleet-h2">{car.carType}</h2>
              <span className={`fleet-badge ${car.archived ? 'fleet-badge--archived' : 'fleet-badge--active'}`}>
                {t(car.archived ? 'cars.archived' : 'cars.console.activeBadge')}
              </span>
            </div>
            <div className="fleet-code fleet-dossier__unit">
              {t('cars.console.unitLine').replace('{detail}', car.plateNumber || car.driverName || car.carType)}
            </div>
          </div>
        </div>

        <div className="fleet-dossier__capsule">
          <div className="fleet-dossier__capsulecol">
            <span className="fleet-label fleet-dossier__capsulelabel">{t('cars.console.vehicleNet')}</span>
            <span className="fleet-dossier__capsuleval" dir="ltr">
              {formatMoney(net, base, currencies)}
              {netDual && <span className="fleet-dossier__capsuledual"> ({netDual})</span>}
            </span>
          </div>
          <span className="fleet-dossier__divider" aria-hidden="true" />
          <div className="fleet-dossier__capsulecol fleet-dossier__capsulecol--center">
            <span className="fleet-label fleet-dossier__marginlabel">{t('cars.console.marginLabel')}</span>
            <span className="fleet-dossier__margin">
              {margin !== null ? `${formatNumber(margin, 0)}%` : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="fleet-dossier__body">
        {/* Left: chauffeur, asset visualizer */}
        <div className="fleet-col fleet-col--left">
          <div className="fleet-sub">
            <div className="fleet-sub__head">
              <span className="fleet-label fleet-sub__label">{t('cars.console.assignedChauffeur')}</span>
              <span className="fleet-dutyon">
                <span className="fleet-dutyon__dot" aria-hidden="true" />
                {t('cars.console.dutyOn')}
              </span>
            </div>
            <div className="fleet-driver">
              <span className="fleet-driver__avatar">
                <Msi name="badge" size={24} />
              </span>
              <div className="fleet-driver__id">
                <h3 className="fleet-driver__name">{car.driverName || '—'}</h3>
                <p className="fleet-code fleet-driver__meta">
                  {car.driverEmployeeId
                    ? t('cars.console.badgeId').replace('{id}', car.driverEmployeeId.slice(-6).toUpperCase())
                    : t('cars.console.driverLine').replace('{name}', car.driverName || '—')}
                </p>
              </div>
            </div>
            <dl className="fleet-creds">
              <div className="fleet-cred">
                <dt className="fleet-label fleet-cred__label">{t('cars.console.licenseId')}</dt>
                <dd className="fleet-code fleet-cred__val" dir="ltr">{car.plateNumber || '—'}</dd>
              </div>
              <div className="fleet-cred">
                <dt className="fleet-label fleet-cred__label">{t('cars.console.contactDispatch')}</dt>
                <dd className="fleet-code fleet-cred__val fleet-cred__val--accent" dir="ltr">
                  {car.driverPhone || '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="fleet-sub">
            <span className="fleet-label fleet-sub__label">{t('cars.console.assetVisualizer')}</span>
            <div className="fleet-asset">
              <span className="fleet-asset__icon">
                <Msi name="airport_shuttle" size={64} />
              </span>
              <span className="fleet-asset__chip" dir="ltr">
                {car.plateNumber || car.carType}
              </span>
            </div>
            <div className="fleet-hw">
              <div className="fleet-hw__tile">
                <span className="fleet-label">{t('cars.console.hwStatus')}</span>
                <span className={`fleet-code ${car.archived ? 'fleet-hw__val--muted' : 'fleet-hw__val--ok'}`}>
                  {t(car.archived ? 'cars.archived' : 'cars.console.activeBadge')}
                </span>
              </div>
              <div className="fleet-hw__tile">
                <span className="fleet-label">{t('cars.tripsCount')}</span>
                <span className="fleet-code fleet-hw__val--accent">{formatNumber(totals.trips, 0)}</span>
              </div>
              <div className="fleet-hw__tile">
                <span className="fleet-label">{t('cars.costEntries')}</span>
                <span className="fleet-code fleet-hw__val--ok">{formatNumber(costs.length, 0)}</span>
              </div>
            </div>

            <div className="fleet-drill">
              <button type="button" className="fleet-drill__link" onClick={() => onOpenTrips(car)}>
                <span>{t('cars.tripsHistory')} ({trips.length})</span>
                <Msi name="chevron_right" size={14} />
              </button>
              <button
                type="button"
                className="fleet-drill__link fleet-drill__link--muted"
                onClick={() => onOpenCosts(car)}
              >
                <span>{t('cars.operationalCosts')} ({costs.length})</span>
                <Msi name="chevron_right" size={14} />
              </button>
            </div>

            <div className="fleet-admin">
              <button type="button" className="fleet-adminbtn" onClick={() => onEditCar(car)}>
                <Msi name="edit" size={15} />
                {t('common.edit')}
              </button>
              {car.archived ? (
                <button type="button" className="fleet-adminbtn" onClick={() => onRestore(car)}>
                  <Msi name="unarchive" size={15} />
                  {t('cars.restore')}
                </button>
              ) : (
                <button type="button" className="fleet-adminbtn" onClick={() => onArchive(car)}>
                  <Msi name="archive" size={15} />
                  {t('cars.archive')}
                </button>
              )}
              <button
                type="button"
                className="fleet-adminbtn fleet-adminbtn--danger"
                onClick={() => onDelete(car)}
              >
                <Msi name="delete" size={15} />
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>

        {/* Right: metrics, expense ledger, handshake */}
        <div className="fleet-col fleet-col--right">
          <div className="fleet-sumstats">
            <div className="fleet-sumstat">
              <span className="fleet-label">{t('cars.console.tripsExecuted')}</span>
              <div className="fleet-sumstat__row">
                <span className="fleet-sumstat__val">{formatNumber(totals.trips, 0)}</span>
                <span className="fleet-code fleet-sumstat__sub fleet-sumstat__sub--ok">
                  {t('cars.console.completedCount').replace('{count}', formatNumber(totals.trips, 0))}
                </span>
              </div>
            </div>
            <div className="fleet-sumstat">
              <span className="fleet-label">{t('cars.revenue')}</span>
              <div className="fleet-sumstat__row">
                <span className="fleet-sumstat__val fleet-sumstat__val--primary" dir="ltr">
                  {formatMoney(totals.revenueBase, base, currencies)}
                </span>
                <span className="fleet-code fleet-sumstat__sub">
                  {dualText(totals.revenueBase, base, refCode, rates, currencies) ?? '—'}
                </span>
              </div>
            </div>
            <div className="fleet-sumstat">
              <span className="fleet-label">{t('cars.operationalCosts')}</span>
              <div className="fleet-sumstat__row">
                <span className="fleet-sumstat__val fleet-sumstat__val--secondary" dir="ltr">
                  {formatMoney(totalCosts, base, currencies)}
                </span>
                <span className="fleet-code fleet-sumstat__sub fleet-sumstat__sub--ok">
                  {t('cars.console.burnEntries').replace('{count}', formatNumber(costs.length, 0))}
                </span>
              </div>
            </div>
          </div>

          <div className="fleet-sub fleet-ledger">
            <div className="fleet-ledger__head">
              <div className="fleet-ledger__intro">
                <span className="fleet-h3">
                  {t('cars.console.expenseCategories').replace('{date}', periodLabel)}
                </span>
                <p className="fleet-code fleet-ledger__sub">{t('cars.console.expenseCategoriesSub')}</p>
              </div>
              <button type="button" className="fleet-receipt" onClick={() => onAddCost(car)}>
                <Msi name="add_circle" size={16} />
                {t('cars.console.addReceipt')}
              </button>
            </div>

            <div className="fleet-costlist">
              {categories.map(({ type, icon, amount, pct, count }) => (
                <div className="fleet-costrow" key={type}>
                  <div className="fleet-costrow__left">
                    <span className="fleet-costrow__icon">
                      <Msi name={icon} size={18} />
                    </span>
                    <div className="fleet-costrow__meta">
                      <span className="fleet-costrow__name">{t(`cost.type.${type}`)}</span>
                      <span className="fleet-label fleet-costrow__count">
                        {t('cars.console.categoryEntries').replace('{count}', formatNumber(count, 0))}
                      </span>
                    </div>
                  </div>
                  <div className="fleet-costrow__right">
                    <span className="fleet-code fleet-costrow__share" dir="ltr">
                      {formatNumber(pct, 0)}%
                    </span>
                    <span className="fleet-code fleet-costrow__amt" dir="ltr">
                      {formatMoney(amount, base, currencies)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="fleet-notice">
              <Msi name="check_circle" size={20} cls="fleet-ic--secondary" />
              <p className="fleet-code fleet-notice__text">
                {totalCosts > 0.001
                  ? t('cars.console.ledgerTotal').replace('{amount}', formatMoney(totalCosts, base, currencies))
                  : t('cars.console.zeroLedger').replace('{date}', periodLabel)}{' '}
                <strong className="fleet-notice__code">{t('cars.console.ledgerBalanced')}</strong>
              </p>
            </div>
          </div>

          <div className="fleet-sub fleet-handshake">
            <div className="fleet-handshake__head">
              <span className="fleet-label fleet-sub__label">
                {t('cars.console.handshakeLog').replace('{date}', periodLabel)}
              </span>
              <span className="fleet-code fleet-handshake__ok">{t('cars.console.handshakeOk')}</span>
            </div>

            {handshake.length === 0 ? (
              <p className="fleet-empty">{t('cars.tripsHistoryEmpty')}</p>
            ) : (
              handshake.map((tr) => {
                const billedBase = transferRevenueBase(tr, base, rates);
                const isFree = tr.origin === 'complimentary_pickup';
                return (
                  <div className="fleet-hs" key={tr._id}>
                    <div className="fleet-hs__id">
                      <span className="fleet-hs__avatar">
                        <Msi name="near_me" size={20} />
                      </span>
                      <div className="fleet-hs__body">
                        <div className="fleet-hs__top">
                          <span className="fleet-code fleet-hs__num" dir="ltr">
                            {tr.transferNumber || tr._id.slice(-6).toUpperCase()}
                          </span>
                          <span className="fleet-code fleet-hs__badge">{t('cars.console.handshakeOk')}</span>
                        </div>
                        <span className="fleet-code fleet-hs__route">
                          {tr.from} → {tr.to} ({tr.serviceType})
                        </span>
                      </div>
                    </div>
                    <div className="fleet-hs__right">
                      <div className="fleet-hs__cell">
                        <span className="fleet-label">{t('cars.console.driverHandshake')}</span>
                        <span className="fleet-code fleet-hs__driver" dir="ltr">
                          {tr.driverName || car.driverName || '—'}
                        </span>
                      </div>
                      <div className="fleet-hs__cell">
                        <span className="fleet-label">{t('cars.console.billedAmount')}</span>
                        <span className="fleet-code fleet-hs__amt" dir="ltr">
                          {formatMoney(billedBase, base, currencies)}
                          {!isFree && (
                            <span className="fleet-hs__amtsoft"> ({formatMoney(tr.price, tr.currency, currencies)})</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
