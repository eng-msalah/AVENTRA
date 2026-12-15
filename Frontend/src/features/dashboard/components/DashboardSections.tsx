import { Link } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import {
  IconBed,
  IconBriefcase,
  IconBuilding,
  IconCar,
  IconCompass,
  IconDashboard,
  IconPlane,
  IconRevenue,
  IconTrendUp,
  IconUsers,
  IconWallet,
} from '@/shared/components/ui';
import '@/shared/components/layout/home.css';

/**
 * Shared presentational layout for SuperAdminDashboardPage, which feeds it
 * stats fetched from /api/superadmin/report (platform view, `linkable = false`,
 * rows are plain text).
 */

export interface DashboardEmployeeStat {
  name: string;
  count: number;
  revenue: number;
  id?: string;
}

export interface DashboardHotelStat {
  name: string;
  count: number;
  revenue: number;
  id?: string;
}

export interface DashboardClientStat {
  name: string;
  clientId?: string;
  key?: string;
  bookings: number;
}

export interface DashboardStats {
  bookingCount: number;
  transferCount: number;
  excursionCount: number;
  flightCount: number;
  employeeCount: number;
  hotelCount: number;
  clientCount: number;
  bookingRevenue: number;
  bookingCost: number;
  transferRevenue: number;
  excursionRevenue: number;
  excursionCost: number;
  flightRevenue: number;
  flightCost: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  profitMargin: number;
  totalPaid: number;
  totalRemaining: number;
  empList: DashboardEmployeeStat[];
  hotelList: DashboardHotelStat[];
  totalClients: number;
  repeatClients: number;
  newClients: number;
  topClients: DashboardClientStat[];
  fullyPaid: number;
  partiallyPaid: number;
  unpaid: number;
}

/* ------------------------------------------------------------------ */
/*  Section: Key stats row                                            */
/* ------------------------------------------------------------------ */

export function StatCard({
  icon,
  label,
  value,
  sub,
  tone = 'orange',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: 'orange' | 'navy' | 'green';
}) {
  return (
    <div className="admin-stat">
      <div className={`admin-stat__icon admin-stat__icon--${tone}`}>
        {icon}
      </div>
      <div className="admin-stat__body">
        <p className="admin-stat__label">{label}</p>
        <p className="admin-stat__value">{value}</p>
        {sub && <p className="admin-stat__sub">{sub}</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Section: Employee performance table                               */
/* ------------------------------------------------------------------ */

function EmployeeRow({
  rank,
  name,
  bookings,
  revenue,
  id,
  linkable,
}: {
  rank: number;
  name: string;
  bookings: number;
  revenue: string;
  id?: string;
  linkable: boolean;
}) {
  const content = (
    <>
      <span className="admin-table__cell admin-table__cell--rank">{rank}</span>
      <span className="admin-table__cell admin-table__cell--label">{name}</span>
      <span className="admin-table__cell admin-table__cell--num">{bookings}</span>
      <span className="admin-table__cell admin-table__cell--num">{revenue}</span>
    </>
  );
  if (!linkable) return <div className="admin-table__row">{content}</div>;
  return (
    <Link to={id ? `/employees/${id}` : '#'} className="admin-table__row">
      {content}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Section: Hotel performance table                                  */
/* ------------------------------------------------------------------ */

function HotelRow({
  rank,
  name,
  bookings,
  revenue,
  id,
  linkable,
}: {
  rank: number;
  name: string;
  bookings: number;
  revenue: string;
  id?: string;
  linkable: boolean;
}) {
  const content = (
    <>
      <span className="admin-table__cell admin-table__cell--rank">{rank}</span>
      <span className="admin-table__cell admin-table__cell--label">{name}</span>
      <span className="admin-table__cell admin-table__cell--num">{bookings}</span>
      <span className="admin-table__cell admin-table__cell--num">{revenue}</span>
    </>
  );
  if (!linkable) return <div className="admin-table__row">{content}</div>;
  const to = id ? `/hotels/${id}` : '/hotels';
  return (
    <Link to={to} className="admin-table__row">
      {content}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared dashboard                                                  */
/* ------------------------------------------------------------------ */

export function DashboardSections({
  stats,
  base,
  currencies,
  vars,
  linkable = true,
}: {
  stats: DashboardStats;
  base: string;
  currencies: Parameters<typeof formatMoney>[2];
  vars?: React.CSSProperties;
  linkable?: boolean;
}) {
  const { t } = useI18n();

  const Row = linkable
    ? ({ to, className, children }: { to: string; className: string; children: React.ReactNode }) => (
        <Link to={to} className={className}>
          {children}
        </Link>
      )
    : ({ className, children }: { to: string; className: string; children: React.ReactNode }) => (
        <div className={className}>{children}</div>
      );

  const totalBookingsCount =
    stats.bookingCount + stats.transferCount + stats.excursionCount + stats.flightCount;

  return (
    <div className="admin-dash" style={vars}>
      {/* ── Key stats ── */}
      <div className="admin-stats-grid">
        <StatCard
          icon={<IconDashboard className="icon--sm" />}
          label={t('admin.totalBookings')}
          value={formatNumber(totalBookingsCount)}
          sub={`${stats.bookingCount} ${t('admin.bookings').toLowerCase()}`}
          tone="orange"
        />
        <StatCard
          icon={<IconRevenue className="icon--sm" />}
          label={t('admin.totalRevenue')}
          value={formatMoney(stats.totalRevenue, base, currencies)}
          tone="orange"
        />
        <StatCard
          icon={<IconTrendUp className="icon--sm" />}
          label={t('admin.totalProfit')}
          value={formatMoney(stats.totalProfit, base, currencies)}
          sub={`${stats.profitMargin.toFixed(1)}%`}
          tone={stats.totalProfit >= 0 ? 'green' : 'orange'}
        />
        <StatCard
          icon={<IconBriefcase className="icon--sm" />}
          label={t('admin.activeEmployees')}
          value={String(stats.employeeCount)}
          sub={`${stats.bookingCount} ${t('admin.bookings').toLowerCase()}`}
          tone="navy"
        />
        <StatCard
          icon={<IconUsers className="icon--sm" />}
          label={t('admin.activeClients')}
          value={formatNumber(stats.clientCount)}
          sub={`${stats.repeatClients} ${t('admin.repeat').toLowerCase()}`}
          tone="navy"
        />
      </div>

      {/* ── Two-column layout ── */}
      <div className="admin-dash__grid">

        {/* ── Left column ── */}
        <div className="admin-dash__col">

          {/* Revenue by service */}
          <section className="home-card">
            <div className="home-card__head">
              <h3 className="home-card__title">
                <span className="home-card__icon">
                  <IconWallet className="icon--sm" />
                </span>
                {t('admin.revenueByService')}
              </h3>
            </div>
            <div className="admin-table">
              <div className="admin-table__head">
                <span className="admin-table__cell admin-table__cell--icon" />
                <span className="admin-table__cell admin-table__cell--label">{t('admin.service')}</span>
                <span className="admin-table__cell admin-table__cell--num">{t('admin.count')}</span>
                <span className="admin-table__cell admin-table__cell--num">{t('admin.revenue')}</span>
                <span className="admin-table__cell admin-table__cell--num">{t('admin.cost')}</span>
                <span className="admin-table__cell admin-table__cell--num">{t('admin.profit')}</span>
              </div>
              <Row to="/bookings" className="admin-table__row">
                <span className="admin-table__cell admin-table__cell--icon">
                  <IconBed className="icon--xs" />
                </span>
                <span className="admin-table__cell admin-table__cell--label">{t('nav.bookings')}</span>
                <span className="admin-table__cell admin-table__cell--num">{stats.bookingCount}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.bookingRevenue, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.bookingCost, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.bookingRevenue - stats.bookingCost, base, currencies)}</span>
              </Row>
              <Row to="/transfers" className="admin-table__row">
                <span className="admin-table__cell admin-table__cell--icon">
                  <IconCar className="icon--xs" />
                </span>
                <span className="admin-table__cell admin-table__cell--label">{t('nav.transfers')}</span>
                <span className="admin-table__cell admin-table__cell--num">{stats.transferCount}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.transferRevenue, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">—</span>
                <span className="admin-table__cell admin-table__cell--num">—</span>
              </Row>
              <Row to="/excursions" className="admin-table__row">
                <span className="admin-table__cell admin-table__cell--icon">
                  <IconCompass className="icon--xs" />
                </span>
                <span className="admin-table__cell admin-table__cell--label">{t('nav.excursions')}</span>
                <span className="admin-table__cell admin-table__cell--num">{stats.excursionCount}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.excursionRevenue, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.excursionCost, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.excursionRevenue - stats.excursionCost, base, currencies)}</span>
              </Row>
              <Row to="/flights" className="admin-table__row">
                <span className="admin-table__cell admin-table__cell--icon">
                  <IconPlane className="icon--xs" />
                </span>
                <span className="admin-table__cell admin-table__cell--label">{t('nav.flights')}</span>
                <span className="admin-table__cell admin-table__cell--num">{stats.flightCount}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.flightRevenue, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.flightCost, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.flightRevenue - stats.flightCost, base, currencies)}</span>
              </Row>
              <div className="admin-table__total">
                <span className="admin-table__cell admin-table__cell--icon" />
                <span className="admin-table__cell admin-table__cell--label">{t('admin.total')}</span>
                <span className="admin-table__cell admin-table__cell--num">{totalBookingsCount}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.totalRevenue, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.totalCost, base, currencies)}</span>
                <span className="admin-table__cell admin-table__cell--num">{formatMoney(stats.totalProfit, base, currencies)}</span>
              </div>
            </div>
          </section>

          {/* Employee performance */}
          <section className="home-card">
            <div className="home-card__head">
              <h3 className="home-card__title">
                <span className="home-card__icon">
                  <IconBriefcase className="icon--sm" />
                </span>
                {t('admin.employeePerformance')}
              </h3>
              {linkable && (
                <Link to="/employees" className="home-details">{t('admin.viewAll')}</Link>
              )}
            </div>
            {stats.empList.length === 0 ? (
              <p className="home-faint">{t('admin.noData')}</p>
            ) : (
              <div className="admin-table admin-table--list">
                <div className="admin-table__head">
                  <span className="admin-table__cell admin-table__cell--rank">#</span>
                  <span className="admin-table__cell admin-table__cell--label">{t('admin.employee')}</span>
                  <span className="admin-table__cell admin-table__cell--num">{t('admin.bookings')}</span>
                  <span className="admin-table__cell admin-table__cell--num">{t('admin.revenue')}</span>
                </div>
                {stats.empList.map((emp, i) => (
                  <EmployeeRow
                    key={emp.id || emp.name}
                    rank={i + 1}
                    name={emp.name}
                    bookings={emp.count}
                    revenue={formatMoney(emp.revenue, base, currencies)}
                    id={emp.id}
                    linkable={linkable}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* ── Right column ── */}
        <div className="admin-dash__col">

          {/* Payment status */}
          <section className="home-card">
            <div className="home-card__head">
              <h3 className="home-card__title">
                <span className="home-card__icon">
                  <IconWallet className="icon--sm" />
                </span>
                {t('admin.paymentStatus')}
              </h3>
            </div>
            <div className="admin-payment-grid">
              <div className="admin-payment-tile admin-payment-tile--green">
                <p className="admin-payment-tile__value">{stats.fullyPaid}</p>
                <p className="admin-payment-tile__label">{t('admin.fullyPaid')}</p>
              </div>
              <div className="admin-payment-tile admin-payment-tile--orange">
                <p className="admin-payment-tile__value">{stats.partiallyPaid}</p>
                <p className="admin-payment-tile__label">{t('admin.partiallyPaid')}</p>
              </div>
              <div className="admin-payment-tile admin-payment-tile--red">
                <p className="admin-payment-tile__value">{stats.unpaid}</p>
                <p className="admin-payment-tile__label">{t('admin.unpaid')}</p>
              </div>
            </div>
            <div className="admin-payment-bar">
              <div
                className="admin-payment-bar__seg admin-payment-bar__seg--green"
                style={{ flex: stats.fullyPaid }}
              />
              <div
                className="admin-payment-bar__seg admin-payment-bar__seg--orange"
                style={{ flex: stats.partiallyPaid }}
              />
              <div
                className="admin-payment-bar__seg admin-payment-bar__seg--red"
                style={{ flex: stats.unpaid }}
              />
            </div>
            <div className="admin-payment-money">
              <span>{t('admin.paid')}: {formatMoney(stats.totalPaid, base, currencies)}</span>
              <span>{t('admin.remaining')}: {formatMoney(stats.totalRemaining, base, currencies)}</span>
            </div>
          </section>

          {/* Client analytics */}
          <section className="home-card">
            <div className="home-card__head">
              <h3 className="home-card__title">
                <span className="home-card__icon">
                  <IconUsers className="icon--sm" />
                </span>
                {t('admin.clientAnalytics')}
              </h3>
              {linkable && (
                <Link to="/clients" className="home-details">{t('admin.viewAll')}</Link>
              )}
            </div>
            <div className="admin-client-stats">
              <div className="admin-client-stat">
                <p className="admin-client-stat__value">{formatNumber(stats.totalClients)}</p>
                <p className="admin-client-stat__label">{t('admin.totalClients')}</p>
              </div>
              <div className="admin-client-stat">
                <p className="admin-client-stat__value">{stats.newClients}</p>
                <p className="admin-client-stat__label">{t('admin.newClients')}</p>
              </div>
              <div className="admin-client-stat">
                <p className="admin-client-stat__value">{stats.repeatClients}</p>
                <p className="admin-client-stat__label">{t('admin.repeatClients')}</p>
              </div>
            </div>
            {stats.topClients.length > 0 && (
              <>
                <p className="admin-sub-title">{t('admin.topClients')}</p>
                <div className="admin-table admin-table--list">
                  <div className="admin-table__head">
                    <span className="admin-table__cell admin-table__cell--rank">#</span>
                    <span className="admin-table__cell admin-table__cell--label">{t('admin.client')}</span>
                    <span className="admin-table__cell admin-table__cell--num">{t('admin.bookings')}</span>
                    <span className="admin-table__cell admin-table__cell--num" />
                  </div>
                  {stats.topClients.map((c, i) => (
                    <Row
                      key={c.clientId || c.key || c.name}
                      to={c.clientId ? `/clients/${c.clientId}` : '#'}
                      className="admin-table__row"
                    >
                      <span className="admin-table__cell admin-table__cell--rank">{i + 1}</span>
                      <span className="admin-table__cell admin-table__cell--label">{c.name}</span>
                      <span className="admin-table__cell admin-table__cell--num">{c.bookings}</span>
                      <span className="admin-table__cell admin-table__cell--num" />
                    </Row>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Hotel performance */}
          <section className="home-card">
            <div className="home-card__head">
              <h3 className="home-card__title">
                <span className="home-card__icon">
                  <IconBuilding className="icon--sm" />
                </span>
                {t('admin.hotelPerformance')}
              </h3>
              {linkable && (
                <Link to="/hotels" className="home-details">{t('admin.viewAll')}</Link>
              )}
            </div>
            {stats.hotelList.length === 0 ? (
              <p className="home-faint">{t('admin.noData')}</p>
            ) : (
              <div className="admin-table admin-table--list">
                <div className="admin-table__head">
                  <span className="admin-table__cell admin-table__cell--rank">#</span>
                  <span className="admin-table__cell admin-table__cell--label">{t('admin.hotel')}</span>
                  <span className="admin-table__cell admin-table__cell--num">{t('admin.bookings')}</span>
                  <span className="admin-table__cell admin-table__cell--num">{t('admin.revenue')}</span>
                </div>
                {stats.hotelList.map((h, i) => (
                  <HotelRow
                    key={h.id || h.name}
                    rank={i + 1}
                    name={h.name}
                    bookings={h.count}
                    revenue={formatMoney(h.revenue, base, currencies)}
                    id={h.id}
                    linkable={linkable}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}