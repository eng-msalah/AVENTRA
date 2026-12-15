import type { CSSProperties, ReactNode } from 'react';
import { Msi } from '@/shared/components/ui';

/* ── KPI card ───────────────────────────────────────────────────── */
export function CarKpiCard({
  label,
  value,
  unit,
  valueColor,
  icon,
  iconColor,
  sub,
  pill,
  pillStyle,
  footLabel,
  footValue,
}: {
  label: string;
  value: string;
  unit?: string;
  valueColor?: string;
  icon: string;
  iconColor: string;
  sub: ReactNode;
  pill: ReactNode;
  pillStyle?: CSSProperties;
  footLabel: string;
  footValue: string;
}) {
  return (
    <article className="fleet-kpi">
      <div className="fleet-kpi__glow" aria-hidden="true" />
      <div className="fleet-kpi__top">
        <span className="fleet-label fleet-kpi__label">{label}</span>
        <span className="fleet-kpi__icon" style={{ color: iconColor }}>
          <Msi name={icon} size={18} />
        </span>
      </div>
      <div className="fleet-kpi__body">
        <div className="fleet-kpi__valuerow">
          <span className="fleet-kpi__value" style={valueColor ? { color: valueColor } : undefined}>
            {value}
          </span>
          {unit && <span className="fleet-code fleet-kpi__unit">{unit}</span>}
        </div>
        <div className="fleet-code fleet-kpi__sub">{sub}</div>
      </div>
      <div className="fleet-kpi__foot">
        <span className="fleet-code fleet-kpi__pill" style={pillStyle}>
          {pill}
        </span>
        <span className="fleet-code fleet-kpi__foottext" title={footLabel}>
          {footValue}
        </span>
      </div>
    </article>
  );
}
