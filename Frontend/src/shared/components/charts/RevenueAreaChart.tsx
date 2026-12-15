import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Customized,
  type XAxisTickContentProps,
  type YAxisTickContentProps,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { isCurrentPeriodBucket, niceYAxisTicks, trimLeadingEmptyBuckets } from '@/features/dashboard/dashboardChart';
import type { DashboardBucket, DashboardPeriod } from '@/features/dashboard/dashboardData';
import './RevenueAreaChart.css';

type Translate = (key: string) => string;
type FormatMoney = (amount: number | null, currency: string) => string;
type DotProps = { cx?: number; cy?: number; index?: number };
type PlotOffset = { left: number; top: number; width: number; height: number };

function normalizeCoordinate(value: number | string): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (!value.trim()) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function XAxisTick({ x, y, payload, compact }: XAxisTickContentProps & { compact: boolean }) {
  const xCoordinate = normalizeCoordinate(x);
  const yCoordinate = normalizeCoordinate(y);
  if (xCoordinate === null || yCoordinate === null) return null;

  return (
    <text
      className="dash-chart__x-tick"
      x={xCoordinate}
      y={yCoordinate}
      dy={10}
      textAnchor="middle"
      fill="var(--c-on-surface-variant)"
      fontSize={compact ? 10 : 11}
    >
      {payload?.value}
    </text>
  );
}

function PlotBounds({ offset }: { offset?: PlotOffset }) {
  if (!offset) return null;
  return (
    <rect
      className="dash-chart__plot"
      data-chart-plot
      x={offset.left}
      y={offset.top}
      width={offset.width}
      height={offset.height}
      fill="none"
      pointerEvents="none"
      aria-hidden="true"
    />
  );
}

export interface RevenueAreaChartDataPoint {
  key: string;
  label: string;
  value: number | null;
  secondaryValue?: number | null;
  bookings?: number;
  raw?: unknown;
}

export interface RevenueAreaChartProps {
  data: RevenueAreaChartDataPoint[];
  period?: DashboardPeriod;
  rtl?: boolean;
  compact?: boolean;
  currency?: string;
  t: Translate;
  fmt?: FormatMoney;
  emptyLabel?: string;
  showBookings?: boolean;
  gradientId?: string;
  strokeColor?: string;
  fillColor?: string;
  currentColor?: string;
  showCurrentPeriod?: boolean;
  tooltipContent?: (
    payload: ReadonlyArray<{ payload?: RevenueAreaChartDataPoint }> | undefined,
    active: boolean,
  ) => React.ReactNode;
  yAxisFormatter?: (value: number) => string;
  showPeakMarker?: boolean;
  peakMarkerRender?: (point: RevenueAreaChartDataPoint, index: number) => React.ReactNode;
}

function defaultFormatCurrency(amount: number | null, currency: string) {
  if (amount === null || amount === undefined) return '—';
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export default function RevenueAreaChart({
  data,
  period,
  rtl = false,
  compact = false,
  currency = 'USD',
  t,
  fmt,
  emptyLabel,
  showBookings = true,
  gradientId = 'revenueAreaGradient',
  strokeColor = 'var(--c-secondary)',
  fillColor = 'var(--c-secondary)',
  currentColor = 'var(--c-secondary-fixed)',
  showCurrentPeriod = true,
  tooltipContent,
  yAxisFormatter,
  showPeakMarker = false,
  peakMarkerRender,
}: RevenueAreaChartProps) {
  const visibleData = data;
  const bucketsForTrim = useMemo<DashboardBucket[]>(
    () =>
      visibleData.map((d) => ({
        key: d.key,
        label: d.label,
        bookings: d.bookings ?? (d.value && d.value > 0 ? 1 : 0),
        revenue: d.value,
      })),
    [visibleData],
  );

  const trimmedBuckets = useMemo(() => {
    if (!period) return visibleData;
    const trimmed = trimLeadingEmptyBuckets(bucketsForTrim);
    const trimmedKeys = new Set(trimmed.map((b) => b.key));
    return visibleData.filter((d) => trimmedKeys.has(d.key));
  }, [bucketsForTrim, period, visibleData]);

  const buckets = period ? trimmedBuckets : visibleData;
  const currentBucketKey = buckets.at(-1)?.key;
  const showCurrent = showCurrentPeriod && period ? isCurrentPeriodBucket(period, currentBucketKey) : false;
  const [chartWidth, setChartWidth] = useState(0);
  const yAxisWidth = compact ? 36 : 40;

  const hasActivity = buckets.some((bucket) => (bucket.value ?? 0) > 0 || (bucket.bookings ?? 0) > 0);
  const revenueValues = buckets
    .map((bucket) => bucket.value)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const scale = niceYAxisTicks(revenueValues.length ? Math.max(...revenueValues) : 0);
  const lastIndex = buckets.length - 1;

  const chartData = useMemo(
    () =>
      buckets.map((bucket, index) => ({
        ...bucket,
        completedRevenue: showCurrent && index === lastIndex ? null : bucket.value,
        currentRevenue: showCurrent && index >= lastIndex - 1 ? bucket.value : null,
        revenue: bucket.value,
      })),
    [buckets, showCurrent, lastIndex],
  );

  const peakIndex = useMemo(() => {
    if (!showPeakMarker || buckets.length === 0) return -1;
    let idx = 0;
    for (let i = 1; i < buckets.length; i += 1) {
      const v = buckets[i].value ?? 0;
      const pv = buckets[idx].value ?? 0;
      if (v > pv) idx = i;
    }
    const peakVal = buckets[idx]?.value ?? 0;
    if (peakVal <= 0) return -1;
    return idx;
  }, [buckets, showPeakMarker]);

  const formatTick = (value: number) => {
    if (yAxisFormatter) return yAxisFormatter(value);
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(value);
    } catch {
      return `${value} ${currency}`;
    }
  };

  const formatAmount = fmt || ((amount: number | null) => defaultFormatCurrency(amount, currency));

  if (!hasActivity) {
    return (
      <div className="dash-chart__empty" data-chart-empty>
        {emptyLabel || t('dashboard.console.noBookingsPeriod')}
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%" onResize={(width) => setChartWidth(width)}>
      <AreaChart
        data={chartData}
        margin={{ top: 12, right: rtl ? 0 : yAxisWidth, bottom: 2, left: rtl ? yAxisWidth : 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillColor} stopOpacity={0.32} />
            <stop offset="100%" stopColor={fillColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid
          vertical={false}
          stroke="var(--c-outline-variant)"
          strokeOpacity={0.55}
          strokeDasharray="3 5"
        />
        <XAxis
          dataKey="label"
          reversed={rtl}
          padding={{ left: 16, right: 16 }}
          interval="preserveStartEnd"
          tick={(props: XAxisTickContentProps) => <XAxisTick {...props} compact={compact} />}
          tickLine={false}
          axisLine={{ stroke: 'var(--c-outline)', strokeOpacity: 0.55 }}
          tickMargin={8}
          minTickGap={compact ? 18 : 24}
        />
        <YAxis
          orientation={rtl ? 'right' : 'left'}
          width={yAxisWidth}
          domain={[0, scale.max || 1]}
          ticks={scale.ticks}
          interval={0}
          allowDecimals={false}
          tickSize={0}
          tickMargin={0}
          tickLine={false}
          axisLine={false}
          tick={(props: YAxisTickContentProps) => {
            const y = normalizeCoordinate(props.y);
            if (y === null) return null;
            const value = typeof props.payload?.value === 'number' ? props.payload.value : 0;
            return (
              <text
                className="dash-chart__y-tick"
                x={rtl ? chartWidth : 0}
                y={y}
                dy={4}
                direction="ltr"
                textAnchor={rtl ? 'end' : 'start'}
                fill="var(--c-outline)"
                fontSize={10}
              >
                {formatTick(value)}
              </text>
            );
          }}
        />
        <Tooltip
          cursor={{ stroke: strokeColor, strokeDasharray: '4 4' }}
          content={({ active, payload }) => {
            if (tooltipContent) {
              return <>{tooltipContent(payload, !!active)}</>;
            }
            const point = payload?.[0]?.payload as RevenueAreaChartDataPoint | undefined;
            if (!active || !point) return null;
            const inProgress = showCurrent && point.key === currentBucketKey;
            return (
              <div className="dash-chart__tooltip" data-chart-tooltip>
                <strong>{point.label}</strong>
                <span>{t('dashboard.console.revenueTooltip').replace('{amount}', formatAmount(point.value, currency))}</span>
                {showBookings && point.bookings !== undefined && (
                  <span>
                    {point.bookings} {point.bookings === 1 ? t('dashboard.console.bookingOne') : t('dashboard.console.bookingMany')}
                  </span>
                )}
                {inProgress && (
                  <span className="dash-chart__tooltip-progress">{t('dashboard.console.inProgress')}</span>
                )}
              </div>
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke="none"
          fill={`url(#${gradientId})`}
          connectNulls={false}
          dot={(props: DotProps) => {
            const { cx, cy, index } = props;
            if (typeof cx !== 'number' || typeof cy !== 'number') return <g />;
            const isPeak = showPeakMarker && index === peakIndex;
            if (isPeak) {
              const stemTop = Math.max(cy - 76, 8);
              const labelWidth = Math.min(220, Math.max(chartWidth, 0));
              const labelX = Math.min(
                Math.max(cx - labelWidth / 2, 2),
                Math.max(chartWidth - labelWidth - 2, 2),
              );
              return (
                <g data-chart-peak>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx}
                    y2={stemTop}
                    stroke="rgb(79 219 200 / 0.8)"
                    strokeWidth={2}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={currentColor}
                    stroke="var(--c-surface-container-low)"
                    strokeWidth={1}
                  />
                  <circle
                    cx={cx}
                    cy={stemTop}
                    r={6}
                    fill="var(--c-secondary-container)"
                    stroke="rgb(79 219 200 / 0.3)"
                    strokeWidth={4}
                  />
                  <foreignObject
                    x={labelX}
                    y={stemTop - 36}
                    width={labelWidth || 220}
                    height={32}
                    style={{ overflow: 'visible' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      {peakMarkerRender ? (
                        peakMarkerRender(chartData[index], index)
                      ) : (
                        <span className="cp-chart__peak-label cp-mono">
                          {formatAmount(chartData[index].value, currency)} · {chartData[index].label}
                        </span>
                      )}
                    </div>
                  </foreignObject>
                </g>
              );
            }
            const isLastCurrent = showCurrent && index === lastIndex;
            return (
              <circle
                className={`dash-chart__dot${isLastCurrent ? ' dash-chart__dot--current' : ''}`}
                data-chart-index={index}
                cx={cx}
                cy={cy}
                r={isLastCurrent ? 3 : 2.5}
                fill={isLastCurrent ? currentColor : strokeColor}
                stroke="var(--c-surface-container-low)"
                strokeWidth={1}
              />
            );
          }}
          activeDot={{ r: 5, fill: currentColor, stroke: 'var(--c-surface-container-low)', strokeWidth: 2 }}
          isAnimationActive
          animationDuration={850}
          animationEasing="ease-out"
        />
        <Area
          type="monotone"
          dataKey="completedRevenue"
          stroke={strokeColor}
          strokeWidth={2.5}
          fill="transparent"
          connectNulls={false}
          dot={false}
          activeDot={false}
          tooltipType="none"
          isAnimationActive
          animationDuration={850}
          animationEasing="ease-out"
        />
        {showCurrent && (
          <Area
            type="monotone"
            dataKey="currentRevenue"
            className="dash-chart__current-line"
            stroke={currentColor}
            strokeWidth={2.5}
            strokeDasharray="4 5"
            strokeOpacity={0.76}
            fill="transparent"
            connectNulls={false}
            dot={false}
            activeDot={false}
            tooltipType="none"
            isAnimationActive={false}
          />
        )}
        <Customized component={PlotBounds} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
