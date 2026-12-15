import { useMemo } from 'react';
import type { Currency, CurrencyCode, Excursion, ExcursionProvider } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { formatMoney, formatNumber, monthLabel, round2 } from '@/shared/utils/format';
import { useI18n } from '@/shared/hooks/useI18n';
import { useHomeTheme } from '@/shared/hooks/useHomeTheme';
import {
  DualMoney,
  IconCompass,
  IconTrendDown,
  IconTrendUp,
  IconWallet,
  StatHero,
} from '@/shared/components/ui';
import { Sparkline, DonutChartCard } from '@/shared/components/ui/Charts';
import './excursions.css';

interface ExcursionsStatsSectionProps {
  excursions: Excursion[];
  providers: ExcursionProvider[];
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
}

function useExcursionAnalytics(excursions: Excursion[], providers: ExcursionProvider[], base: CurrencyCode, rates: RateMap) {
  const { t, lang } = useI18n();

  const totals = useMemo(() => {
    let revenue = 0;
    let costs = 0;
    for (const e of excursions) {
      const tt = excursionTotals(e, base, rates);
      revenue += tt.priceBase;
      costs += tt.costBase;
    }
    return { revenue: round2(revenue), costs: round2(costs) };
  }, [excursions, base, rates]);

  const profit = round2(totals.revenue - totals.costs);
  const margin = totals.revenue > 0.001 ? (profit / totals.revenue) * 100 : null;
  const costsShare = totals.revenue > 0.001 ? (totals.costs / totals.revenue) * 100 : null;

  const monthly = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; total: number }[] = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({ key, label: monthLabel(key, lang), total: 0 });
    }
    for (const e of excursions) {
      if (!e.createdAt) continue;
      const cell = buckets.find((b) => b.key === e.createdAt.slice(0, 7));
      if (!cell) continue;
      cell.total = round2(cell.total + excursionTotals(e, base, rates).priceBase);
    }
    return buckets;
  }, [excursions, base, rates, lang]);

  const trend = useMemo(() => {
    if (monthly.length < 2) return null;
    const prev = monthly[monthly.length - 2].total;
    const last = monthly[monthly.length - 1].total;
    if (prev <= 0) return null;
    const pct = ((last - prev) / prev) * 100;
    return { up: pct >= 0, pct: Math.abs(pct) };
  }, [monthly]);

  const byProvider = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of excursions) {
      const tt = excursionTotals(e, base, rates);
      map.set(e.providerId, (map.get(e.providerId) ?? 0) + tt.priceBase);
    }
    const rows = [...map.entries()]
      .map(([id, value]) => ({
        id,
        name: providers.find((p) => p._id === id)?.providerName ?? '—',
        value: round2(value),
      }))
      .sort((a, b) => b.value - a.value);
    const top = rows.slice(0, 6);
    const other = round2(rows.slice(6).reduce((s, r) => s + r.value, 0));
    const out = top.map((r) => ({ name: r.name, value: r.value }));
    if (other > 0) out.push({ name: t('excursions.stats.other'), value: other });
    return out;
  }, [excursions, base, rates, providers, t]);

  const byTrip = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of excursions) {
      const trips = getExcursionTrips(e);
      for (const tr of trips) {
        map.set(tr.tripType, (map.get(tr.tripType) ?? 0) + 1);
      }
    }
    const rows = [...map.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    const top = rows.slice(0, 6);
    const other = rows.slice(6).reduce((s, r) => s + r.value, 0);
    const out = top.map((r) => ({ name: r.name, value: r.value }));
    if (other > 0) out.push({ name: t('excursions.stats.other'), value: other });
    return out;
  }, [excursions, t]);

  const paidFullCount = excursions.filter(
    (e) => excursionTotals(e, base, rates).remaining <= 0.001,
  ).length;
  const paidPct =
    excursions.length > 0 ? (paidFullCount / excursions.length) * 100 : null;

  const noData = excursions.length === 0;

  return {
    totals,
    profit,
    margin,
    costsShare,
    monthly,
    trend,
    byProvider,
    byTrip,
    paidPct,
    noData,
  };
}

/** Revenue hero card — merged into the excursions page banner. */
export function ExcursionsRevenueHero({ excursions, providers, base, rates, currencies }: ExcursionsStatsSectionProps) {
  const { t } = useI18n();
  const { colors } = useHomeTheme();
  const a = useExcursionAnalytics(excursions, providers, base, rates);

  return (
    <StatHero
      label={t('excursions.stats.revenueTitle')}
      value={formatMoney(a.totals.revenue, base, currencies)}
      dual={
        <DualMoney
          baseAmount={a.totals.revenue}
          base={base}
          rates={rates}
          currencies={currencies}
        />
      }
      trend={a.trend}
      trendCaption={t('excursions.stats.vsPrev')}
      noTrendLabel={t('excursions.stats.noTrend')}
      chart={
        <Sparkline
          data={a.monthly}
          dataKey="total"
          color={colors.orange}
          id="ex-hero-spark"
          tooltipFormatter={(value) => [
            formatMoney(value, base, currencies),
            t('excursions.stats.revenueTitle'),
          ]}
        />
      }
    />
  );
}

/** Analytics charts — rendered after the excursions list. */
export function ExcursionsStatsSection({
  excursions,
  providers,
  base,
  rates,
  currencies,
}: ExcursionsStatsSectionProps) {
  const { t } = useI18n();
  const { colors, vars } = useHomeTheme();
  const a = useExcursionAnalytics(excursions, providers, base, rates);

  const palette = [colors.orange, colors.navy, '#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b'];
  const tripColors = [colors.orange, colors.navy];

  return (
    <section className="ex-stats" style={vars}>
      <div className="ex-stats__row ex-stats__row--3">
        <article className="ex-stat">
          <span className="ex-stat__icon">
            <IconWallet className="icon--md" />
          </span>
          <div className="ex-stat__body">
            <p className="ex-stat__label">{t('excursions.stats.costsTitle')}</p>
            <p className="ex-stat__value" dir="ltr">
              {formatMoney(a.totals.costs, base, currencies)}
            </p>
            <p className="ex-stat__sub">
              {a.costsShare !== null
                ? t('excursions.stats.costsShare').replace('{pct}', formatNumber(a.costsShare, 1))
                : t('excursions.stats.noData')}
            </p>
          </div>
        </article>

        <article className="ex-stat">
          <span className="ex-stat__icon ex-stat__icon--profit">
            {a.profit >= 0 ? (
              <IconTrendUp className="icon--md" />
            ) : (
              <IconTrendDown className="icon--md" />
            )}
          </span>
          <div className="ex-stat__body">
            <p className="ex-stat__label">{t('excursions.netProfit')}</p>
            <p className="ex-stat__value" dir="ltr">
              {formatMoney(a.profit, base, currencies)}
            </p>
            <p className="ex-stat__sub">
              {a.margin !== null
                ? t('excursions.stats.profitMargin').replace('{pct}', formatNumber(a.margin, 1))
                : t('excursions.stats.noData')}
            </p>
          </div>
        </article>

        <article className="ex-stat">
          <span className="ex-stat__icon ex-stat__icon--count">
            <IconCompass className="icon--md" />
          </span>
          <div className="ex-stat__body">
            <p className="ex-stat__label">{t('excursions.stats.countTitle')}</p>
            <p className="ex-stat__value">{formatNumber(excursions.length, 0)}</p>
            <p className="ex-stat__sub">
              {a.paidPct !== null
                ? t('excursions.stats.countSub')
                    .replace('{paid}', formatNumber(a.paidPct, 0))
                    .replace('{unpaid}', formatNumber(100 - a.paidPct, 0))
                : t('excursions.stats.noData')}
            </p>
          </div>
        </article>
      </div>

      <div className="ex-stats__row ex-stats__row--2">
        <DonutChartCard
          title={t('excursions.stats.byProvider')}
          data={a.byProvider}
          colors={palette}
          empty={a.noData}
          emptyLabel={t('excursions.stats.noData')}
          tooltipFormatter={(value) => [
            formatMoney(value, base, currencies),
            t('excursions.stats.revenueTitle'),
          ]}
          valueFormatter={(value) => formatMoney(value, base, currencies)}
        />

        <DonutChartCard
          title={t('excursions.stats.byTrip')}
          data={a.byTrip}
          colors={tripColors}
          empty={a.noData}
          emptyLabel={t('excursions.stats.noData')}
          tooltipFormatter={(value) => [
            formatNumber(value, 0),
            t('excursions.stats.countTitle'),
          ]}
          valueFormatter={(value) => formatNumber(value, 0)}
        />
      </div>
    </section>
  );
}
