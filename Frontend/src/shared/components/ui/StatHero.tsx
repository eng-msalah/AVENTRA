import type { ReactNode } from 'react';
import { formatNumber } from '@/shared/utils/format';
import { IconTrendDown, IconTrendUp } from './Icons';

/**
 * Premium navy "hero" stat card used at the top of list pages: big label,
 * oversized value, optional dual-money block, trend badge vs the previous
 * period, and an optional inline chart (sparkline) on the right.
 */
export function StatHero({
  label,
  value,
  dual,
  trend,
  trendCaption,
  noTrendLabel,
  chart,
}: {
  label: string;
  value: string;
  dual?: ReactNode;
  /** null → flat badge (no prior data). undefined → no trend block at all. */
  trend?: { up: boolean; pct: number } | null;
  trendCaption?: string;
  noTrendLabel?: string;
  chart?: ReactNode;
}) {
  return (
    <div className="stat-hero">
      <div className="stat-hero__main">
        <p className="stat-hero__label">{label}</p>
        <p className="stat-hero__value" dir="ltr">
          {value}
        </p>
        {dual && <div className="stat-hero__dual">{dual}</div>}
        {trend !== undefined && (
          <div className="stat-hero__trend">
            {trend ? (
              <span
                className={`stat-hero__trend-badge ${
                  trend.up ? 'stat-hero__trend-badge--up' : 'stat-hero__trend-badge--down'
                }`}
              >
                {trend.up ? (
                  <IconTrendUp className="stat-hero__trend-icon" />
                ) : (
                  <IconTrendDown className="stat-hero__trend-icon" />
                )}
                {trend.up ? '+' : '−'}
                {formatNumber(trend.pct, 1)}%
              </span>
            ) : (
              noTrendLabel && (
                <span className="stat-hero__trend-badge stat-hero__trend-badge--flat">
                  {noTrendLabel}
                </span>
              )
            )}
            {trendCaption && (
              <span className="stat-hero__trend-caption">{trendCaption}</span>
            )}
          </div>
        )}
      </div>
      {chart && (
        <div className="stat-hero__chart" aria-hidden="true">
          {chart}
        </div>
      )}
    </div>
  );
}
