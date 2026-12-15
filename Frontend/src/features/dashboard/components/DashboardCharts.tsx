import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RTooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useI18n } from '@/shared/hooks/useI18n';
import { useChartTheme } from '@/shared/hooks/useChartTheme';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import {
  IconBed,
  IconBuilding,
  IconCar,
  IconCompass,
  IconPlane,
  IconRevenue,
  IconTrendUp,
  IconWallet,
} from '@/shared/components/ui';
import { StatCard, type DashboardStats } from './DashboardSections';
import '@/shared/components/layout/home.css';
import './dashboard.css';

/** Per-service icons + accent tones for the "Revenue by service" rows. */
const SERVICE_ICONS = [
  <IconBed key="bed" className="icon--xs" />,
  <IconCar key="car" className="icon--xs" />,
  <IconCompass key="compass" className="icon--xs" />,
  <IconPlane key="plane" className="icon--xs" />,
];
const SERVICE_TONES = ['orange', 'navy', 'green', 'orange'];

interface DashboardChartsProps {
  stats: DashboardStats;
  base: string;
  currencies: Parameters<typeof formatMoney>[2];
  vars?: React.CSSProperties;
  trend?: { key: string; revenue: number }[];
  perAgency?: {
    companyId?: string;
    name: string;
    bookingCount: number;
    transferCount: number;
    excursionCount: number;
    flightCount: number;
    clientCount?: number;
    paid?: number;
    totalRevenue: number;
    totalCost: number;
    totalProfit: number;
    margin: number;
  }[];
}

export function DashboardCharts({
  stats,
  base,
  currencies,
  vars,
  trend,
  perAgency,
}: DashboardChartsProps) {
  const { t } = useI18n();
  const chart = useChartTheme();
  const COLORS = chart.series;

  const totalBookings =
    stats.bookingCount + stats.transferCount + stats.excursionCount + stats.flightCount;
  const avgBookingValue =
    stats.bookingCount > 0 ? stats.bookingRevenue / stats.bookingCount : 0;
  const paidShare =
    stats.totalRevenue > 0 ? (stats.totalPaid / stats.totalRevenue) * 100 : 0;

  /* ---- Service split data ---- */
  const serviceData = [
    { name: t('nav.bookings'), value: stats.bookingRevenue },
    { name: t('nav.transfers'), value: stats.transferRevenue },
    { name: t('nav.excursions'), value: stats.excursionRevenue },
    { name: t('nav.flights'), value: stats.flightRevenue },
  ].filter((d) => d.value > 0);

  /* ---- Payment split data ---- */
  const paidRows = [
    { name: t('admin.fullyPaid'), value: stats.fullyPaid, tone: 'green' },
    { name: t('admin.partiallyPaid'), value: stats.partiallyPaid, tone: 'orange' },
    { name: t('admin.unpaid'), value: stats.unpaid, tone: 'red' },
  ].filter((d) => d.value > 0);
  const paidTotal = stats.fullyPaid + stats.partiallyPaid + stats.unpaid;

  /* ---- Trend data ---- */
  const trendData =
    trend && trend.length > 0
      ? trend.map((pt) => ({ name: pt.key, revenue: pt.revenue }))
      : [];

  const hasAgencies = Array.isArray(perAgency) && perAgency.length > 0;
  const tooltipStyle = {
    borderRadius: 12,
    border: `1px solid ${chart.tooltipBorder}`,
    background: chart.tooltipBg,
    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
    fontSize: 13,
  };
  const legendFmt = (value: string) => (
    <span style={{ fontSize: 12, color: chart.legend }}>{value}</span>
  );

  return (
    <section className="admin-dash" style={vars}>
      {/* ── Insight metrics ── */}
      <div className="admin-stats-grid">
        <StatCard
          icon={<IconWallet className="icon--sm" />}
          label={t('admin.avgBookingValue')}
          value={formatMoney(avgBookingValue, base, currencies)}
          tone="green"
        />
        <StatCard
          icon={<IconTrendUp className="icon--sm" />}
          label={t('admin.profitMargin')}
          value={`${stats.profitMargin.toFixed(1)}%`}
          tone={stats.profitMargin >= 0 ? 'green' : 'orange'}
        />
        <StatCard
          icon={<IconRevenue className="icon--sm" />}
          label={t('admin.paidShare')}
          value={`${paidShare.toFixed(1)}%`}
          tone="orange"
        />
        <StatCard
          icon={<IconWallet className="icon--sm" />}
          label={t('admin.remainingBalance')}
          value={formatMoney(stats.totalRemaining, base, currencies)}
          tone={stats.totalRemaining > 0 ? 'orange' : 'green'}
        />
        <StatCard
          icon={<IconWallet className="icon--sm" />}
          label={t('admin.totalCost')}
          value={formatMoney(stats.totalCost, base, currencies)}
          tone="orange"
        />
        {hasAgencies && (
          <StatCard
            icon={<IconBuilding className="icon--sm" />}
            label={t('admin.agencies')}
            value={String(perAgency!.length)}
            tone="navy"
          />
        )}
      </div>

      {/* ── Charts grid ── */}
      {((trendData.length > 0 && totalBookings > 0) || serviceData.length > 0 || paidRows.length > 0) && (
        <div className="admin-dash__grid">
          {/* Revenue trend — spans full width above donuts (superadmin only) */}
          {trendData.length > 0 && totalBookings > 0 && (
            <section className="home-card" style={{ gridColumn: '1 / -1' }}>
              <div className="home-card__head">
                <h3 className="home-card__title">
                  <span className="home-card__icon">
                    <IconTrendUp className="icon--sm" />
                  </span>
                  {t('admin.revenueTrend')}
                </h3>
              </div>
              <div className="chart-holder">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.25} />
                        <stop offset="100%" stopColor={COLORS[0]} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: chart.axis }}
                      tickFormatter={(k: string) => {
                        const m = k.slice(5);
                        const y = k.slice(2, 4);
                        return `${m}/${y}`;
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chart.axis }}
                      tickFormatter={(v: number) =>
                        v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                      }
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <RTooltip
                      labelFormatter={(label: string) => {
                        const [y, m] = label.split('-');
                        return `${m}-${y}`;
                      }}
                      formatter={(value: number) => [
                        formatMoney(value, base, currencies),
                        t('admin.revenue'),
                      ]}
                      contentStyle={tooltipStyle}
                    />
                    <Legend formatter={legendFmt} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke={COLORS[0]}
                      strokeWidth={2}
                      fill="url(#trendFill)"
                      name={t('admin.revenueTrend')}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Revenue by service — rows + proportional bars */}
          {serviceData.length > 0 && (
            <section className="home-card">
              <div className="home-card__head">
                <h3 className="home-card__title">
                  <span className="home-card__icon">
                    <IconRevenue className="icon--sm" />
                  </span>
                  {t('admin.serviceSplit')}
                </h3>
              </div>
              <div className="admin-split">
                {serviceData.map((d, i) => {
                  const pct =
                    stats.totalRevenue > 0 ? Math.round((d.value / stats.totalRevenue) * 100) : 0;
                  return (
                    <div className="admin-split__row" key={d.name}>
                      <span
                        className={`admin-split__row-icon admin-split__row-icon--${
                          SERVICE_TONES[i % SERVICE_TONES.length]
                        }`}
                      >
                        {SERVICE_ICONS[i % SERVICE_ICONS.length]}
                      </span>
                      <div className="admin-split__row-body">
                        <div className="admin-split__row-top">
                          <span className="admin-split__row-name">{d.name}</span>
                          <div className="admin-split__row-stats">
                            <span className="admin-split__row-pct">{pct}%</span>
                            <span className="admin-split__row-value">
                              {formatMoney(d.value, base, currencies)}
                            </span>
                          </div>
                        </div>
                        <div className="admin-split__row-bar">
                          <div
                            className="admin-split__row-fill"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: COLORS[i % COLORS.length],
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="admin-split__total">
                  <span className="admin-split__total-label">{t('admin.total')}</span>
                  <span className="admin-split__total-value">
                    {formatMoney(stats.totalRevenue, base, currencies)}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Payment split — status rows + proportional bar */}
          {paidRows.length > 0 && (
            <section className="home-card">
              <div className="home-card__head">
                <h3 className="home-card__title">
                  <span className="home-card__icon">
                    <IconWallet className="icon--sm" />
                  </span>
                  {t('admin.paymentSplit')}
                </h3>
              </div>
              <div className="admin-split">
                {paidRows.map((row) => {
                  const pct = paidTotal > 0 ? Math.round((row.value / paidTotal) * 100) : 0;
                  return (
                    <div className="admin-split__row" key={row.name}>
                      <span className={`admin-split__row-dot admin-split__row-dot--${row.tone}`} />
                      <div className="admin-split__row-body">
                        <div className="admin-split__row-top">
                          <span className="admin-split__row-name">{row.name}</span>
                          <div className="admin-split__row-stats">
                            <span className="admin-split__row-pct">{pct}%</span>
                            <span className="admin-split__row-value">{formatNumber(row.value)}</span>
                          </div>
                        </div>
                        <div className="admin-split__row-bar">
                          <div
                            className={`admin-split__row-fill admin-split__row-fill--${row.tone}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="admin-split__total">
                  <span className="admin-split__total-label">{t('admin.total')}</span>
                  <span className="admin-split__total-value">{formatNumber(paidTotal)}</span>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ── Per-agency table (superadmin platform scope) ── */}
      {hasAgencies && (
        <section className="home-card">
          <div className="home-card__head">
            <h3 className="home-card__title">
              <span className="home-card__icon">
                <IconBuilding className="icon--sm" />
              </span>
              {t('admin.topAgencies')}
            </h3>
          </div>
          <div className="admin-table admin-table--agency">
            <div className="admin-table__head">
              <span className="admin-table__cell admin-table__cell--rank">#</span>
              <span className="admin-table__cell admin-table__cell--label">{t('admin.agency')}</span>
              <span className="admin-table__cell admin-table__cell--num">{t('admin.count')}</span>
              <span className="admin-table__cell admin-table__cell--num">{t('admin.clients')}</span>
              <span className="admin-table__cell admin-table__cell--num">{t('admin.revenue')}</span>
              <span className="admin-table__cell admin-table__cell--num">{t('admin.cost')}</span>
              <span className="admin-table__cell admin-table__cell--num">{t('admin.profit')}</span>
              <span className="admin-table__cell admin-table__cell--num">{t('admin.margin')}</span>
            </div>
            {perAgency!.map((a, i) => (
              <div className="admin-table__row" key={a.companyId || a.name}>
                <span className="admin-table__cell admin-table__cell--rank">{i + 1}</span>
                <span className="admin-table__cell admin-table__cell--label">{a.name}</span>
                <span className="admin-table__cell admin-table__cell--num">
                  {a.bookingCount + a.transferCount + a.excursionCount + a.flightCount}
                </span>
                <span className="admin-table__cell admin-table__cell--num">
                  {a.clientCount ?? '—'}
                </span>
                <span className="admin-table__cell admin-table__cell--num">
                  {formatMoney(a.totalRevenue, base, currencies)}
                </span>
                <span className="admin-table__cell admin-table__cell--num">
                  {formatMoney(a.totalCost, base, currencies)}
                </span>
                <span className="admin-table__cell admin-table__cell--num">
                  {formatMoney(a.totalProfit, base, currencies)}
                </span>
                <span className="admin-table__cell admin-table__cell--num">
                  {a.margin.toFixed(1)}%
                </span>
              </div>
            ))}
            <div className="admin-table__total">
              <span className="admin-table__cell admin-table__cell--rank" />
              <span className="admin-table__cell admin-table__cell--label">{t('admin.total')}</span>
              <span className="admin-table__cell admin-table__cell--num">{totalBookings}</span>
              <span className="admin-table__cell admin-table__cell--num">{stats.totalClients}</span>
              <span className="admin-table__cell admin-table__cell--num">
                {formatMoney(stats.totalRevenue, base, currencies)}
              </span>
              <span className="admin-table__cell admin-table__cell--num">
                {formatMoney(stats.totalCost, base, currencies)}
              </span>
              <span className="admin-table__cell admin-table__cell--num">
                {formatMoney(stats.totalProfit, base, currencies)}
              </span>
              <span className="admin-table__cell admin-table__cell--num">
                {stats.profitMargin.toFixed(1)}%
              </span>
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
