import type { ReactNode } from 'react';

type Tone = 'accent' | 'success' | 'danger' | 'warning' | 'info' | 'sky' | 'violet';

const TONES: Record<Tone, string> = {
  accent: 'stat-card__icon--accent',
  success: 'stat-card__icon--success',
  danger: 'stat-card__icon--danger',
  warning: 'stat-card__icon--warning',
  info: 'stat-card__icon--info',
  sky: 'stat-card__icon--sky',
  violet: 'stat-card__icon--violet',
};

interface StatCardProps {
  label: string;
  value: string;
  sub?: ReactNode;
  icon: ReactNode;
  tone: Tone;
  /** Direction for the value text (numbers usually need "ltr"). */
  valueDir?: string;
}

export function StatCard({ label, value, sub, icon, tone, valueDir }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className={`stat-card__icon ${TONES[tone]}`}>{icon}</div>
      <div className="stat-card__body">
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value" dir={valueDir} title={value}>
          {value}
        </p>
        {sub && <div className="stat-card__sub">{sub}</div>}
      </div>
    </div>
  );
}
