import type { CurrencyCode } from '@/shared/types';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { RING_C, RING_R } from '../clientsView';
import { Msi } from '@/shared/components/ui';

export interface ClientsBarDatum {
  arrKey: string;
  tone: string;
  labelKey: string;
  count: number;
  h: number;
}

interface ClientsStatsProps {
  profilesCount: number;
  repeatRate: number;
  nationalityCount: number;
  newThisMonth: number;
  recentlyActive: number;
  spD: string;
  spPts: { x: number; y: number }[];
  ringOffset: number;
  repeatCount: number;
  servicesCount: number;
  charged: number;
  collectedShare: number;
  loyaltyKey: string;
  barData: ClientsBarDatum[];
  base: CurrencyCode;
}

export function ClientsStats({
  profilesCount,
  repeatRate,
  nationalityCount,
  newThisMonth,
  recentlyActive,
  spD,
  spPts,
  ringOffset,
  repeatCount,
  servicesCount,
  charged,
  collectedShare,
  loyaltyKey,
  barData,
  base,
}: ClientsStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <section className="cld-stats" aria-label={t('clients.statActiveAccounts')}>
      <article className="cld-kpi">
        <div className="cld-kpi__head">
          <div>
            <p className="cld-kpi__label">{t('clients.statActiveAccounts')}</p>
            <p className="cld-kpi__value">{formatNumber(profilesCount, 0)}</p>
          </div>
          <span className="cld-kpi__flag cld-kpi__flag--secondary">
            <Msi name="trending_up" />
            {t('clients.statRepeatShare').replace('{pct}', formatNumber(repeatRate, 0))}
          </span>
        </div>
        <div className="cld-kpi__foot">
          <span className="cld-kpi__foot-text">
            {t('clients.statAcrossMarkets').replace(
              '{count}',
              formatNumber(nationalityCount, 0),
            )}
          </span>
          <Msi name="public" cls="cld-kpi__foot-icon" />
        </div>
      </article>

      <article className="cld-kpi">
        <div className="cld-kpi__head">
          <div>
            <p className="cld-kpi__label">{t('clients.statNewThisMonth')}</p>
            <p className="cld-kpi__value">{formatNumber(newThisMonth, 0)}</p>
          </div>
        </div>
        <div className="cld-kpi__foot">
          <span className="cld-kpi__foot-text">
            {t('clients.statRecentlyActive').replace(
              '{count}',
              formatNumber(recentlyActive, 0),
            )}
          </span>
          <svg className="cld-spark" viewBox="0 0 96 36" width="96" height="36" aria-hidden="true">
            <path
              d={spD}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              className="cld-spark__dot cld-spark__dot--ping"
              cx={spPts[spPts.length - 1].x.toFixed(1)}
              cy={spPts[spPts.length - 1].y.toFixed(1)}
              r="3"
            />
          </svg>
        </div>
      </article>

      <article className="cld-kpi">
        <div className="cld-kpi__head">
          <div>
            <p className="cld-kpi__label">{t('clients.statRepeatRate')}</p>
            <p className="cld-kpi__value">{formatNumber(repeatRate, 0)}%</p>
          </div>
          <div className="cld-ring" role="img" aria-label={`${formatNumber(repeatRate, 0)}%`}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <circle
                className="cld-ring__track"
                cx="24"
                cy="24"
                r={RING_R}
                fill="none"
                strokeWidth="4"
              />
              <circle
                className="cld-ring__bar"
                cx="24"
                cy="24"
                r={RING_R}
                fill="none"
                strokeWidth="4"
                strokeDasharray={RING_C.toFixed(2)}
                strokeDashoffset={ringOffset.toFixed(2)}
              />
            </svg>
            <span className="cld-ring__label">{formatNumber(repeatRate, 0)}%</span>
          </div>
        </div>
        <div className="cld-kpi__foot">
          <span className="cld-kpi__foot-text">
            {t('clients.repeatOf')
              .replace('{count}', formatNumber(repeatCount, 0))
              .replace('{total}', formatNumber(profilesCount, 0))}
          </span>
          <span className="cld-caps cld-kpi__foot-text">{t(loyaltyKey)}</span>
        </div>
      </article>

      <article className="cld-kpi">
        <div className="cld-kpi__head">
          <div>
            <p className="cld-kpi__label">{t('clients.statLifetimeRevenue')}</p>
            <p className="cld-kpi__value" dir="ltr">
              {formatMoney(charged, base, currencies)}
            </p>
          </div>
          <span className="cld-kpi__flag cld-kpi__flag--primary">
            <Msi name="trending_up" />
            {t('clients.statCollectedShare').replace('{pct}', formatNumber(collectedShare, 1))}
          </span>
        </div>
        <div className="cld-kpi__foot">
          <span className="cld-kpi__foot-text">
            {t('clients.statSettled').replace('{count}', formatNumber(servicesCount, 0))}
          </span>
          <div className="cld-bars" aria-hidden="true">
            {barData.map((b) => (
              <span
                key={b.arrKey}
                className={`cld-bars__bar cld-bars__bar--${b.tone}`}
                style={{ height: `${b.h}px` }}
                title={`${t(b.labelKey)}: ${formatNumber(b.count, 0)}`}
              />
            ))}
          </div>
        </div>
      </article>
    </section>
  );
}
