import type { StayStatus } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';

const LABEL_KEYS: Record<StayStatus, string> = {
  Scheduled: 'stayStatus.scheduled',
  'Checked In': 'stayStatus.checkedIn',
  Cancelled: 'stayStatus.cancelled',
  'No Show': 'stayStatus.noShow',
};

const BADGE_CLASSES: Record<StayStatus, string> = {
  Scheduled: 'badge--stay-scheduled',
  'Checked In': 'badge--stay-checkedin',
  Cancelled: 'badge--stay-cancelled',
  'No Show': 'badge--stay-noshow',
};

/**
 * Stay-status badge (Scheduled / Checked In / Cancelled / No Show). Tracks the
 * actual lifecycle of the reservation — deliberately distinct from the
 * payment-status badge (dot indicator + outlined `.badge--stay-*` variants)
 * so staff never confuse the two independent statuses.
 */
export function StayBadge({ status, className = '' }: { status?: StayStatus; className?: string }) {
  const { t } = useI18n();
  const id = status ?? 'Scheduled';
  return (
    <span className={`badge ${BADGE_CLASSES[id]} ${className}`}>
      <span className="badge__dot" aria-hidden="true" />
      {t(LABEL_KEYS[id])}
    </span>
  );
}