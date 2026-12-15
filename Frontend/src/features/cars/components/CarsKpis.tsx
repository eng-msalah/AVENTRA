import type { Currency, CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { RateMap } from '@/shared/utils/finance/currency';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { dualText } from '@/features/cars/carsView';
import { CarKpiCard } from '@/features/cars/components/CarKpiCard';

interface CarsKpisProps {
  revenue: number;
  costsTotal: number;
  profit: number;
  margin: number | null;
  carsCount: number;
  activePct: number;
  settledCount: number;
  costEntryCount: number;
  trend: { up: boolean; pct: number } | null;
  base: CurrencyCode;
  refCurrency: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  unitCode: string | undefined;
}

export function CarsKpis({
  revenue,
  costsTotal,
  profit,
  margin,
  carsCount,
  activePct,
  settledCount,
  costEntryCount,
  trend,
  base,
  refCurrency,
  rates,
  currencies,
  unitCode,
}: CarsKpisProps) {
  const { t } = useI18n();

  return (
    <div className="fleet-kpis">
      <CarKpiCard
        label={t('cars.stats.revenueTitle')}
        value={formatMoney(revenue, base, currencies)}
        unit={unitCode}
        icon="payments"
        iconColor="var(--c-primary)"
        sub={dualText(revenue, base, refCurrency, rates, currencies) ?? t('cars.stats.noData')}
        pill={
          trend ? (
            <>
              <Msi name={trend.up ? 'trending_up' : 'trending_down'} size={13} />
              {trend.up ? '+' : '−'}
              {formatNumber(trend.pct, 0)}% {t('cars.stats.vsPrev')}
            </>
          ) : (
            t('cars.stats.noTrend')
          )
        }
        pillStyle={
          trend
            ? {
                background: trend.up
                  ? 'color-mix(in srgb, var(--c-secondary-container) 20%, transparent)'
                  : 'color-mix(in srgb, var(--c-error-container) 40%, transparent)',
                color: trend.up ? 'var(--c-secondary)' : 'var(--c-error)',
              }
            : { background: 'var(--c-surface-container)', color: 'var(--c-on-surface-variant)' }
        }
        footLabel={t('cars.console.reconciledBookings')}
        footValue={t('cars.console.settledBookings').replace(
          '{count}',
          formatNumber(settledCount, 0),
        )}
      />

      <CarKpiCard
        label={t('cars.stats.costsTitle')}
        value={formatMoney(costsTotal, base, currencies)}
        unit={unitCode}
        icon="receipt_long"
        iconColor="var(--c-tertiary)"
        sub={
          revenue > 0.001
            ? t('cars.stats.costsShare').replace(
                '{pct}',
                formatNumber((costsTotal / revenue) * 100, 0),
              )
            : t('cars.stats.noData')
        }
        pill={
          costsTotal <= 0.001
            ? t('cars.console.zeroBurn')
            : formatMoney(costsTotal, base, currencies)
        }
        pillStyle={{
          background: 'color-mix(in srgb, var(--c-secondary-container) 20%, transparent)',
          color: 'var(--c-secondary)',
        }}
        footLabel={t('cars.console.pendingReceipts')}
        footValue={t('cars.console.invoices').replace(
          '{count}',
          formatNumber(costEntryCount, 0),
        )}
      />

      <CarKpiCard
        label={t('cars.netProfit')}
        value={formatMoney(profit, base, currencies)}
        unit={unitCode}
        valueColor="var(--c-secondary)"
        icon="trending_up"
        iconColor="var(--c-secondary)"
        sub={`${t('cars.console.dual')}: ${
          dualText(profit, base, refCurrency, rates, currencies) ?? '—'
        }`}
        pill={
          margin !== null
            ? t('cars.console.margin').replace('{pct}', formatNumber(margin, 0))
            : t('cars.stats.noData')
        }
        pillStyle={
          margin !== null && margin >= 0
            ? {
                background: 'var(--c-secondary-container)',
                color: 'var(--c-on-secondary-container)',
                fontWeight: 700,
              }
            : { background: 'var(--c-surface-container)', color: 'var(--c-on-surface-variant)' }
        }
        footLabel={t('cars.console.opEfficiency')}
        footValue={
          margin !== null && margin >= 50
            ? t('cars.console.effStrong')
            : t('cars.console.effWeak')
        }
      />

      <CarKpiCard
        label={t('cars.console.fleetStatus')}
        value={formatNumber(carsCount, 0)}
        unit={t('cars.console.totalUnits')}
        icon="directions_car"
        iconColor="var(--c-primary)"
        sub={t('cars.stats.countSub')
          .replace('{active}', formatNumber(activePct, 0))
          .replace('{archived}', formatNumber(100 - activePct, 0))}
        pill={t('cars.console.health').replace('{pct}', formatNumber(activePct, 0))}
        pillStyle={{
          background: 'color-mix(in srgb, var(--c-primary-container) 30%, transparent)',
          color: 'var(--c-primary)',
        }}
        footLabel={t('cars.console.readiness')}
        footValue={t('cars.console.ready')}
      />
    </div>
  );
}
