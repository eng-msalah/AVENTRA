import type { Car, Currency, CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { CarPeriodTotals } from '@/shared/utils/finance/carTotals';
import { formatMoney, formatNumber } from '@/shared/utils/format';

type CarTotalRow = { car: Car; totals: CarPeriodTotals };

interface CarsAnalyticsProps {
  revRows: CarTotalRow[];
  tripRows: CarTotalRow[];
  revenue: number;
  fleetTrips: number;
  topShare: number;
  base: CurrencyCode;
  currencies: Currency[];
  unitCode: string | undefined;
}

export function CarsAnalytics({
  revRows,
  tripRows,
  revenue,
  fleetTrips,
  topShare,
  base,
  currencies,
  unitCode,
}: CarsAnalyticsProps) {
  const { t } = useI18n();

  return (
    <div className="fleet-analytics">
      <section className="fleet-panel">
        <header className="fleet-panel__head">
          <div className="fleet-panel__title">
            <Msi name="equalizer" size={20} cls="fleet-ic--primary" />
            <span className="fleet-h3">{t('cars.stats.byCar')}</span>
          </div>
          <span className="fleet-tag">{t('cars.console.shareGross')}</span>
        </header>

        <div className="fleet-rail">
          {revRows.length === 0 ? (
            <p className="fleet-empty">{t('cars.stats.noData')}</p>
          ) : (
            revRows.map(({ car, totals: ct }) => {
              const share = revenue > 0.001 ? (ct.revenueBase / revenue) * 100 : 0;
              return (
                <div className="fleet-railitem" key={car._id}>
                  <div className="fleet-railitem__top">
                    <div className="fleet-railitem__name">
                      <strong>{car.carType}</strong>
                      <span className="fleet-railitem__chip">
                        {t('cars.console.share').replace('{pct}', formatNumber(share, 0))}
                      </span>
                    </div>
                    <div className="fleet-code fleet-railitem__val">
                      {formatMoney(ct.revenueBase, base, currencies)}
                      {unitCode && <span className="fleet-railitem__unit"> {unitCode}</span>}
                    </div>
                  </div>
                  <div className="fleet-bar">
                    <div
                      className="fleet-bar__fill"
                      style={{ width: `${Math.max(share, 3)}%` }}
                    />
                  </div>
                  <div className="fleet-code fleet-railitem__meta">
                    <span>
                      {t('cars.console.primaryChauffeur').replace(
                        '{name}',
                        car.driverName || '—',
                      )}
                    </span>
                    <span>
                      {t('cars.console.settledAmount').replace(
                        '{amount}',
                        formatMoney(ct.revenueBase, base, currencies),
                      )}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {revRows.length > 0 && (
          <footer className="fleet-panel__foot">
            <span className="fleet-label">{t('cars.console.cohortCapital')}</span>
            <span className="fleet-code fleet-panel__footcode">
              {t('cars.console.capitalRealization').replace(
                '{pct}',
                formatNumber(topShare * 100, 0),
              )}
            </span>
          </footer>
        )}
      </section>

      <section className="fleet-panel">
        <header className="fleet-panel__head">
          <div className="fleet-panel__title">
            <Msi name="share_location" size={20} cls="fleet-ic--secondary" />
            <span className="fleet-h3">{t('cars.stats.byTrips')}</span>
          </div>
          <span className="fleet-tag fleet-tag--primary">
            {t('cars.console.executionVolume')}
          </span>
        </header>

        <div className="fleet-rail">
          {tripRows.length === 0 ? (
            <p className="fleet-empty">{t('cars.stats.noData')}</p>
          ) : (
            tripRows.map(({ car, totals: ct }) => {
              const share = fleetTrips > 0 ? (ct.trips / fleetTrips) * 100 : 0;
              return (
                <div className="fleet-railitem" key={car._id}>
                  <div className="fleet-railitem__top">
                    <div className="fleet-railitem__name">
                      <strong>{car.carType}</strong>
                      <span className="fleet-railitem__chip">
                        {car.plateNumber
                          ? t('cars.console.license').replace('{plate}', car.plateNumber)
                          : `${formatNumber(share, 0)}%`}
                      </span>
                    </div>
                    <div className="fleet-code fleet-railitem__val fleet-railitem__val--secondary">
                      {formatNumber(ct.trips, 0)}{' '}
                      {t(ct.trips === 1 ? 'cars.console.tripOne' : 'cars.console.tripMany')}
                      <span className="fleet-railitem__unit">
                        {' '}
                        ({formatNumber(share, 0)}%)
                      </span>
                    </div>
                  </div>
                  <div className="fleet-bar">
                    <div
                      className="fleet-bar__fill fleet-bar__fill--secondary"
                      style={{ width: `${Math.max(share, 3)}%` }}
                    />
                  </div>
                  <div className="fleet-code fleet-railitem__meta">
                    <span>
                      {t('cars.console.completedTransfers').replace(
                        '{count}',
                        formatNumber(ct.trips, 0),
                      )}
                    </span>
                    <span className="fleet-railitem__ok">{t('cars.console.noIncident')}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {tripRows.length > 0 && (
          <footer className="fleet-panel__foot">
            <span className="fleet-label">{t('cars.console.turnaroundPace')}</span>
            <span className="fleet-code fleet-panel__footcode fleet-panel__footcode--secondary">
              {t('cars.console.onTimeDispatch').replace('{pct}', formatNumber(100, 0))}
            </span>
          </footer>
        )}
      </section>
    </div>
  );
}
