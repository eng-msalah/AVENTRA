import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '@/shared/utils/format';

export type HotelChartPoint = { label: string; count: number };

type Translate = (key: string) => string;

function CountTooltip({
  active,
  payload,
  label,
  t,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
  t: Translate;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="htp-tooltip">
      <span className="htp-tooltip__label">{label}</span>
      <span className="htp-tooltip__value">
        {t('hotelProfile.chartBookings')}: {formatNumber(payload[0]?.value ?? 0, 0)}
      </span>
    </div>
  );
}

/**
 * The hotel profile's bookings-over-time bar chart.
 *
 * Kept in its own module so `recharts` is pulled in through `import()` from
 * `HotelProfilePage` rather than being a static dependency of that route's
 * chunk. The chart's box (`.htp-chart`) is sized by the page, so the space
 * is already reserved when this module arrives.
 */
export default function HotelBookingsChart({
  data,
  lang,
  t,
}: {
  data: HotelChartPoint[];
  lang: 'ar' | 'en';
  t: Translate;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 6, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--c-outline-variant)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: 'var(--c-outline)' }}
          tickLine={false}
          axisLine={false}
          reversed={lang === 'ar'}
          minTickGap={18}
        />
        <YAxis hide allowDecimals={false} />
        <Tooltip
          content={<CountTooltip t={t} />}
          allowEscapeViewBox={{ x: false, y: false }}
          cursor={{ fill: 'var(--c-surface-container)' }}
        />
        <Bar dataKey="count" fill="var(--c-primary)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
