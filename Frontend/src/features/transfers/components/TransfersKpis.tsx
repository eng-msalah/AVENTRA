import type { CurrencyCode } from '@/shared/types';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { buildSpark, type TransferAnalytics } from '../transfersView';

interface TransfersKpisProps {
  analytics: TransferAnalytics;
  carsCount: number;
  base: CurrencyCode;
}

export function TransfersKpis({ analytics, carsCount, base }: TransfersKpisProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();
  const spark = buildSpark(analytics.monthly.map((m) => m.total));
  const kpiBarTotal = Math.max(analytics.totalCars, 1);
  const engagedPct = (analytics.engagedCars / kpiBarTotal) * 100;
  const idlePct = (analytics.idleCars / kpiBarTotal) * 100;
  const archivedPct = (analytics.archivedCars / kpiBarTotal) * 100;

  return (
    <div className="trf-kpis">
      <article className="trf-kpi">
        <div className="trf-kpi__glow trf-kpi__glow--p" />
        <div>
          <div className="trf-kpi__top">
            <span className="trf-label trf-kpi__label">{t('transfers.ops.kpiFleet')}</span>
            <span className="trf-kpi__tag trf-kpi__tag--s">
              {t('transfers.ops.kpiFleetTag').replace('{n}', formatNumber(carsCount, 0))}
            </span>
          </div>
          <div className="trf-kpi__valuerow">
            <span className="trf-kpi__value">{formatNumber(analytics.totalCars, 0)}</span>
            <span className="trf-kpi__unit">{t('transfers.ops.units')}</span>
          </div>
          <p className="trf-kpi__sub">
            <span className="ok">
              {formatNumber(analytics.engagedCars, 0)} {t('transfers.ops.engaged')}
            </span>
            <span className="trf-kpi__sep">/</span>
            <span>
              {formatNumber(analytics.idleCars, 0)} {t('transfers.ops.idle')}
            </span>
            <span className="trf-kpi__sep">/</span>
            <span className="bad">
              {formatNumber(analytics.archivedCars, 0)} {t('transfer.archived')}
            </span>
          </p>
        </div>
        <div>
          <div className="trf-kpi__bar">
            <span
              className="trf-kpi__barseg trf-kpi__barseg--active"
              style={{ width: `${engagedPct}%` }}
            />
            <span
              className="trf-kpi__barseg trf-kpi__barseg--idle"
              style={{ width: `${idlePct}%` }}
            />
            <span
              className="trf-kpi__barseg trf-kpi__barseg--off"
              style={{ width: `${archivedPct}%` }}
            />
          </div>
          <div className="trf-kpi__foot">
            <span>
              {analytics.totalCars > 0
                ? t('transfers.ops.utilized').replace(
                    '{pct}',
                    formatNumber((analytics.engagedCars / kpiBarTotal) * 100, 0),
                  )
                : t('transfers.stats.noData')}
            </span>
            <span>{t('transfers.ops.compliant')}</span>
          </div>
        </div>
      </article>

      <article className="trf-kpi">
        <div className="trf-kpi__glow trf-kpi__glow--s" />
        <div>
          <div className="trf-kpi__top">
            <span className="trf-label trf-kpi__label">{t('transfers.ops.kpiCollection')}</span>
            <span className="trf-kpi__tag trf-kpi__tag--s">
              {analytics.remainingBase > 0.001
                ? t('transfers.ops.outstanding')
                : t('transfers.ops.allCleared')}
            </span>
          </div>
          <div className="trf-kpi__valuerow">
            <span className="trf-kpi__value trf-kpi__value--s">
              {analytics.collectionRate !== null
                ? `${formatNumber(analytics.collectionRate, 0)}%`
                : '—'}
            </span>
            <span className="trf-kpi__unit">{t('transfers.ops.collected')}</span>
          </div>
          <p className="trf-kpi__sub">
            <span dir="ltr">{formatMoney(analytics.paidBase, base, currencies)}</span>
            <span className="trf-kpi__sep">•</span>
            <span className="warn">
              {formatMoney(analytics.remainingBase, base, currencies)}{' '}
              {t('transfer.remaining')}
            </span>
          </p>
        </div>
        <div>
          <div className="trf-kpi__progress">
            <span style={{ width: `${Math.min(100, analytics.collectionRate ?? 0)}%` }} />
          </div>
          <div className="trf-kpi__foot">
            <span>{t('transfers.stats.revenueTitle')}</span>
            <span dir="ltr">{formatMoney(analytics.revenue, base, currencies)}</span>
          </div>
        </div>
      </article>

      <article className="trf-kpi">
        <div className="trf-kpi__glow trf-kpi__glow--t" />
        <div>
          <div className="trf-kpi__top">
            <span className="trf-label trf-kpi__label">{t('transfers.ops.kpiRevenue')}</span>
            <span className="trf-kpi__tag trf-kpi__tag--t">{base}</span>
          </div>
          <div className="trf-kpi__valuerow">
            <span className="trf-kpi__value" dir="ltr">
              {formatMoney(analytics.revenue, base, currencies)}
            </span>
          </div>
          <p className="trf-kpi__sub">
            <span className="info">{formatMoney(analytics.profit, base, currencies)}</span>{' '}
            {t('transfers.netProfit')}
          </p>
        </div>
        <div>
          <div className="trf-kpi__foot" style={{ marginTop: 0, marginBottom: '0.25rem' }}>
            <span>
              {analytics.trend
                ? `${analytics.trend.up ? '+' : '−'}${formatNumber(analytics.trend.pct, 1)}% ${t(
                    'transfers.stats.vsPrev',
                  )}`
                : t('transfers.stats.noTrend')}
            </span>
          </div>
          <svg
            className="trf-kpi__spark"
            viewBox={`0 0 ${spark.w} ${spark.h}`}
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={spark.line}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {analytics.monthly.some((m) => m.total > 0) && (
              <circle cx={spark.x} cy={spark.y} r="2.5" fill="currentColor" />
            )}
          </svg>
        </div>
      </article>

      <article className="trf-kpi">
        <div className="trf-kpi__glow trf-kpi__glow--pf" />
        <div>
          <div className="trf-kpi__top">
            <span className="trf-label trf-kpi__label">{t('transfers.ops.kpiVip')}</span>
            <span className="trf-kpi__tag trf-kpi__tag--s">{t('transfers.ops.vipTier')}</span>
          </div>
          <div className="trf-kpi__valuerow">
            <span className="trf-kpi__value">
              {analytics.vipShare !== null ? `${formatNumber(analytics.vipShare, 0)}%` : '—'}
            </span>
            <span className="trf-kpi__unit">{t('transfer.serviceTypeVip')}</span>
          </div>
          <p className="trf-kpi__sub">
            <span className="ok">
              {formatNumber(analytics.vip, 0)} {t('transfer.serviceTypeVip')}
            </span>
            <span className="trf-kpi__sep">•</span>
            <span>
              {formatNumber(analytics.regular, 0)} {t('transfer.serviceTypeRegular')}
            </span>
          </p>
        </div>
        <div className="trf-kpi__foot">
          <span>
            {formatNumber(analytics.costEntries, 0)} {t('transfer.costEntries')}
          </span>
          <span dir="ltr">{formatMoney(analytics.costTotal, base, currencies)}</span>
        </div>
      </article>
    </div>
  );
}
