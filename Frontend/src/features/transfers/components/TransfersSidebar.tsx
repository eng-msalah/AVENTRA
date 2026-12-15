import { Link } from 'react-router-dom';
import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { TONES, initials, type TransferAnalytics } from '../transfersView';

interface TransfersSidebarProps {
  analytics: TransferAnalytics;
  base: CurrencyCode;
}

export function TransfersSidebar({ analytics, base }: TransfersSidebarProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <aside className="trf-side">
      <div className="trf-widget">
        <div className="trf-widget__head">
          <span className="trf-widget__title">
            <Msi name="bar_chart" size={20} />
            {t('transfers.ops.widgetByCar')}
          </span>
          <span className="trf-widget__meta">{t('transfers.stats.revenueTitle')}</span>
        </div>
        {analytics.byCar.length === 0 ? (
          <div className="trf-empty-mini">{t('transfers.stats.noData')}</div>
        ) : (
          <div className="trf-barrow">
            {analytics.byCar.map((row) => {
              const max = analytics.byCar[0]?.value || 1;
              return (
                <div key={row.name}>
                  <div className="trf-barrow__top">
                    <span className="trf-barrow__label">{row.name}</span>
                    <span className="trf-barrow__val" dir="ltr">
                      {formatMoney(row.value, base, currencies)}
                    </span>
                  </div>
                  <div className="trf-barrow__track">
                    <span
                      className="trf-barrow__fill"
                      style={{ width: `${Math.max(2, (row.value / max) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="trf-widget">
        <div className="trf-widget__head">
          <span className="trf-widget__title">
            <Msi name="monitor_heart" size={20} />
            {t('transfers.ops.widgetPayments')}
          </span>
          <span className="trf-widget__meta">{t('transfers.ops.widgetPaymentsMeta')}</span>
        </div>
        <div className="trf-diag">
          <div className="trf-diag__cell">
            <span className="trf-label trf-kpi__label">{t('table.paidFull')}</span>
            <span className="trf-diag__val trf-diag__val--ok">
              {formatNumber(analytics.paidCount, 0)}
            </span>
            <span className="trf-diag__sub">
              {t('transfer.serviceType')}: {t('transfers.ops.settled')}
            </span>
          </div>
          <div className="trf-diag__cell">
            <span className="trf-label trf-kpi__label">{t('table.paidPartial')}</span>
            <span className="trf-diag__val trf-diag__val--warn">
              {formatNumber(analytics.partialCount, 0)}
            </span>
            <span className="trf-diag__sub" dir="ltr">
              {formatMoney(analytics.remainingBase, base, currencies)}
            </span>
          </div>
          <div className="trf-diag__cell">
            <span className="trf-label trf-kpi__label">{t('table.unpaid')}</span>
            <span className="trf-diag__val trf-diag__val--err">
              {formatNumber(analytics.unpaidCount, 0)}
            </span>
            <span className="trf-diag__sub">{t('transfers.ops.outstanding')}</span>
          </div>
          <div className="trf-diag__cell">
            <span className="trf-label trf-kpi__label">{t('transfers.netProfit')}</span>
            <span className="trf-diag__val trf-diag__val--plain" dir="ltr">
              {formatMoney(analytics.profit, base, currencies)}
            </span>
            <span className="trf-diag__sub trf-diag__sub--ok">
              {t('transfers.ops.afterCosts')}
            </span>
          </div>
        </div>
      </div>

      <div className="trf-widget">
        <div className="trf-widget__head">
          <span className="trf-widget__title">
            <Msi name="badge" size={20} />
            {t('transfers.ops.widgetDrivers')}
          </span>
          <span className="trf-widget__meta">
            {t('transfers.ops.widgetDriversMeta').replace(
              '{n}',
              formatNumber(analytics.topDrivers.length, 0),
            )}
          </span>
        </div>
        {analytics.topDrivers.length === 0 ? (
          <div className="trf-empty-mini">{t('transfers.stats.noData')}</div>
        ) : (
          <div className="trf-barrow" style={{ gap: '0.5rem' }}>
            {analytics.topDrivers.map((d, i) => (
              <div className="trf-row" key={d.name}>
                <div className="trf-row__main">
                  <span className={`trf-row__avatar trf-mf__avatar--${TONES[i % TONES.length]}`}>
                    {initials(d.name)}
                  </span>
                  <span className="trf-row__txt">
                    <span className="trf-row__name">{d.name}</span>
                    <span className="trf-row__sub" dir="ltr">
                      {formatNumber(d.revenue, 0)} {base}
                    </span>
                  </span>
                </div>
                <span className="trf-row__val">
                  {formatNumber(d.trips, 0)} {t('transfers.ops.trips')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="trf-widget">
        <div className="trf-widget__head">
          <span className="trf-widget__title">
            <Msi name="local_gas_station" size={20} />
            {t('transfers.ops.widgetLedger')}
          </span>
          <span className="trf-widget__meta" dir="ltr">
            {base}
          </span>
        </div>
        {analytics.costEntries === 0 ? (
          <div className="trf-empty-mini">{t('transfer.noCosts')}</div>
        ) : (
          <>
            <div className="trf-ledger">
              {analytics.costs.slice(0, 4).map((c) => (
                <div className="trf-ledger__row" key={c.type}>
                  <span>{t(`transfers.ops.cost.${c.type}`)}</span>
                  <span dir="ltr">{formatMoney(c.value, base, currencies)}</span>
                </div>
              ))}
              <div className="trf-ledger__row trf-ledger__row--total">
                <span>{t('transfer.costTotal')}</span>
                <span dir="ltr" className="trf-barrow__val">
                  {formatMoney(analytics.costTotal, base, currencies)}
                </span>
              </div>
            </div>
            <div className="trf-ledger__foot">
              <span className="trf-widget__sub">
                {formatNumber(analytics.costEntries, 0)} {t('transfer.costEntries')}
              </span>
              <Link to="/cars" className="trf-linkbtn">
                {t('transfers.manageCars')}
                <Msi name="arrow_forward" size={14} />
              </Link>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
