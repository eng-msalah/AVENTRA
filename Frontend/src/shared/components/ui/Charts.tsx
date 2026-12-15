import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useChartTheme } from '@/shared/hooks/useChartTheme';
import { EmptyState } from './Misc';

export interface DonutDatum {
  name: string;
  value: number;
}

function tooltipStyle(theme: { tooltipBg: string; tooltipBorder: string }) {
  return {
    borderRadius: 12,
    border: `1px solid ${theme.tooltipBorder}`,
    background: theme.tooltipBg,
    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
    fontSize: 13,
  } as const;
}

/**
 * Small gradient AreaChart used as an inline mini-sparkline inside
 * stat/hero cards. Colors are passed as props because Recharts renders
 * SVG inline (CSS tokens don't apply).
 */
export function Sparkline({
  data,
  dataKey,
  color,
  id,
  tooltipFormatter,
}: {
  data: Record<string, number | string>[];
  dataKey: string;
  color: string;
  /** Unique gradient id (must be unique per rendered chart on the page). */
  id: string;
  tooltipFormatter?: (value: number) => [string, string];
}) {
  const chart = useChartTheme();
  const style = tooltipStyle(chart);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.55} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {tooltipFormatter && (
          <Tooltip
            formatter={(value) => tooltipFormatter(Number(value))}
            contentStyle={style}
          />
        )}
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={2.5}
          fill={`url(#${id})`}
          baseValue="dataMin"
          dot={false}
          activeDot={{ r: 4, fill: color, stroke: chart.pieStroke, strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/**
 * Donut chart with a clean custom legend, sharing one visual language
 * across modules. `valueFormatter` / `pctFormatter` customize how the
 * legend renders (money vs counts).
 */
export function DonutBreakdown({
  data,
  colors,
  tooltipFormatter,
  valueFormatter,
  pctFormatter,
}: {
  data: DonutDatum[];
  colors: string[];
  tooltipFormatter: (value: number) => [string, string];
  valueFormatter: (value: number) => string;
  pctFormatter?: (value: number, total: number) => string;
}) {
  const chart = useChartTheme();
  const style = tooltipStyle(chart);
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="chart-donut">
      <div className="chart-donut__chart">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={2}
              stroke={chart.pieStroke}
              strokeWidth={2}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={colors[i % colors.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => tooltipFormatter(Number(value))}
              contentStyle={style}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="chart-legend">
        {data.map((d, i) => (
          <li key={d.name} className="chart-legend__item">
            <span
              className="chart-legend__dot"
              style={{ backgroundColor: colors[i % colors.length] }}
            />
            <span className="chart-legend__name">{d.name}</span>
            <span className="chart-legend__value" dir="ltr">
              {valueFormatter(d.value)}
            </span>
            <span className="chart-legend__pct" dir="ltr">
              {pctFormatter
                ? pctFormatter(d.value, total)
                : `${total > 0 ? Math.round((d.value / total) * 1000) / 10 : 0}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Card wrapper for a donut breakdown: title, empty state and the chart.
 */
export function DonutChartCard({
  title,
  data,
  colors,
  empty,
  emptyLabel,
  tooltipFormatter,
  valueFormatter,
  pctFormatter,
}: {
  title: string;
  data: DonutDatum[];
  colors: string[];
  empty: boolean;
  emptyLabel: string;
  tooltipFormatter: (value: number) => [string, string];
  valueFormatter: (value: number) => string;
  pctFormatter?: (value: number, total: number) => string;
}) {
  return (
    <article className="card chart-card">
      <h3 className="chart-card__title">{title}</h3>
      {empty || data.length === 0 ? (
        <div className="chart-card__empty">
          <EmptyState title={emptyLabel} />
        </div>
      ) : (
        <DonutBreakdown
          data={data}
          colors={colors}
          tooltipFormatter={tooltipFormatter}
          valueFormatter={valueFormatter}
          pctFormatter={pctFormatter}
        />
      )}
    </article>
  );
}
