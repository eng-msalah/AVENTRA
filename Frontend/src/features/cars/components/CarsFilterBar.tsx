import { useMemo } from 'react';
import type { CurrencyCode } from '@/shared/types';
import { ModernDateRangePicker, Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate, formatNumber, todayISO } from '@/shared/utils/format';
import { dstr } from '@/features/cars/carsView';

interface CarsFilterBarProps {
  dateFrom: string;
  dateTo: string;
  onRangeChange: (from: string, to: string) => void;
  refCurrency: CurrencyCode;
  base: CurrencyCode;
  peg: number | null;
}

export function CarsFilterBar({
  dateFrom,
  dateTo,
  onRangeChange,
  refCurrency,
  base,
  peg,
}: CarsFilterBarProps) {
  const { t } = useI18n();
  const today = todayISO();

  const periodLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return dateFrom === dateTo
        ? formatDate(dateFrom)
        : `${formatDate(dateFrom)} – ${formatDate(dateTo)}`;
    }
    if (dateFrom) return formatDate(dateFrom);
    if (dateTo) return formatDate(dateTo);
    return formatDate(today);
  }, [dateFrom, dateTo, today]);

  const presets = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return [
      { key: 'today', label: t('cars.console.today'), from: today, to: today },
      { key: '7d', label: t('cars.console.range7d'), from: dstr(weekAgo), to: today },
      { key: 'mtd', label: t('cars.console.rangeMtd'), from: dstr(monthStart), to: today },
    ];
  }, [t, today]);

  const calloutParts = t('cars.console.callout').split('{date}');

  return (
    <div className="fleet-filter">
      <div className="fleet-filter__presets">
        <span className="fleet-label fleet-filter__label">{t('cars.console.auditWindow')}</span>
        {presets.map((p) => (
          <button
            key={p.key}
            type="button"
            className={`fleet-preset${
              dateFrom === p.from && dateTo === p.to ? ' fleet-preset--active' : ''
            }`}
            onClick={() => onRangeChange(p.from, p.to)}
          >
            {p.label}
          </button>
        ))}
        <span className="fleet-preset fleet-preset--primary" aria-current="true">
          {periodLabel}
        </span>
        <ModernDateRangePicker
          value={{ from: dateFrom, to: dateTo }}
          onChange={(r) => onRangeChange(r.from, r.to)}
          className="fleet-filter__picktrigger"
          wrapClassName="fleet-filter__pick"
          aria-label={t('cars.console.customPeriod')}
          title={t('cars.console.customPeriod')}
        />
      </div>

      <div className="fleet-filter__ticker">
        <Msi name="info" size={16} cls="fleet-ic--secondary" />
        <p className="fleet-code fleet-filter__tickertext">
          {calloutParts[0]}
          <strong className="fleet-filter__tickerval">{periodLabel}</strong>
          {calloutParts[1]}
          {peg !== null && (
            <>
              {' • '}
              <span className="fleet-filter__peg">
                {t('cars.console.fxPeg')}: 1 {refCurrency} = {formatNumber(peg)} {base}
              </span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
