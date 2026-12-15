import type { CurrencyCode } from '@/shared/types';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { InquiryStats } from '../inquiriesView';

interface InquiriesStatsProps {
  stats: InquiryStats;
  base: CurrencyCode;
}

export function InquiriesStats({ stats, base }: InquiriesStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <section className="iq-statgrid" aria-label={t('inquiries.console.telemetry')}>
      <div className="iq-stat">
        <div className="iq-stat__head">
          <span className="iq-stat__label">{t('inquiries.console.active')}</span>
          <span className="iq-stat__badge iq-stat__badge--p">
            <span className="iq-live-dot" />
            {t('inquiries.console.pipeline')}
          </span>
        </div>
        <div className="iq-stat__value iq-stat__value--p">
          {formatNumber(stats.activeCount, 0)}
        </div>
        <div className="iq-stat__foot">
          <span className="iq-stat__foot-label">{t('inquiries.console.wonThisMonth')}</span>
          <span className="iq-stat__foot-val iq-stat__foot-val--s">
            {formatNumber(stats.wonThisMonth, 0)}
          </span>
        </div>
      </div>

      <div className="iq-stat">
        <div className="iq-stat__head">
          <span className="iq-stat__label">{t('inquiries.console.pipelineValue')}</span>
          <span className="iq-stat__badge iq-stat__badge--s">{base}</span>
        </div>
        <div className="iq-stat__value iq-stat__value--s">
          {formatMoney(stats.pipelineBase, base, currencies)}
        </div>
        <div className="iq-stat__foot">
          <span className="iq-stat__foot-label">{t('inquiries.console.converted')}</span>
          <span className="iq-stat__foot-val iq-stat__foot-val--p">
            {formatNumber(stats.convertedCount, 0)}
          </span>
        </div>
      </div>

      <div className="iq-stat">
        <div className="iq-stat__head">
          <span className="iq-stat__label">{t('inquiries.console.conversionRate')}</span>
          <span className="iq-stat__badge iq-stat__badge--t">
            {t('inquiries.console.winRate')}
          </span>
        </div>
        <div className="iq-stat__value iq-stat__value--p">
          {formatNumber(stats.conversion, 1)}
          <span className="iq-stat__unit">%</span>
        </div>
        <div className="iq-stat__foot">
          <span className="iq-stat__foot-label">{t('inquiries.console.closed')}</span>
          <span className="iq-stat__foot-val">{formatNumber(stats.closed, 0)}</span>
        </div>
      </div>

      <div className="iq-stat">
        <div className="iq-stat__head">
          <span className="iq-stat__label">{t('inquiries.console.inbound')}</span>
          <span className="iq-stat__badge iq-stat__badge--a">{t('inquiries.console.mtd')}</span>
        </div>
        <div className="iq-stat__value iq-stat__value--s">
          {formatNumber(stats.newThisMonth, 0)}
        </div>
        <div className="iq-stat__foot">
          <span className="iq-stat__foot-label">{t('inquiries.console.lastMonth')}</span>
          <span className="iq-stat__foot-val iq-stat__foot-val--s">
            {stats.mtdDelta == null
              ? '—'
              : `${stats.mtdDelta >= 0 ? '+' : ''}${formatNumber(stats.mtdDelta, 1)}%`}
          </span>
        </div>
      </div>
    </section>
  );
}
