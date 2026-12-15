import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate } from '@/shared/utils/format';
import { IconPlane } from '@/shared/components/ui';

interface FlightRouteVisualProps {
  from: string;
  to: string;
  fromLabel?: string;
  toLabel?: string;
  fromTime?: string;
  toTime?: string;
  date?: string;
  size?: 'md' | 'sm';
}

/**
 * Shared "FROM —✈— TO" route visual used by both the FlightForm summary
 * card (md) and the Flights list page rows/cards (sm). RTL-safe (logical
 * grid flow), dark-safe, purely presentational.
 */
export function FlightRouteVisual({
  from,
  to,
  fromLabel,
  toLabel,
  fromTime,
  toTime,
  date,
  size = 'md',
}: FlightRouteVisualProps) {
  const { t } = useI18n();

  if (size === 'sm') {
    return (
      <span className="ff-route ff-route--sm">
        <span className="ff-route__stop-city">{from || '—'}</span>
        <span className="ff-route__mid" aria-hidden="true">
          <span className="ff-route__line" />
          <span className="ff-route__plane">
            <IconPlane className="icon--sm" />
          </span>
          <span className="ff-route__line" />
        </span>
        <span className="ff-route__stop-city">{to || '—'}</span>
      </span>
    );
  }

  return (
    <div className="ff-route">
      <div className="ff-route__stop">
        <span className="ff-route__stop-label">{fromLabel ?? t('flight.departureShort')}</span>
        <span className="ff-route__stop-city">{from || '—'}</span>
        <span className="ff-route__stop-time" dir="ltr">
          {fromTime || '--:--'}
        </span>
      </div>
      <div className="ff-route__mid">
        <span className="ff-route__line" aria-hidden="true" />
        <span className="ff-route__plane">
          <IconPlane className="icon--sm" />
        </span>
        <span className="ff-route__line" aria-hidden="true" />
        {date && <span className="ff-route__date">{formatDate(date)}</span>}
      </div>
      <div className="ff-route__stop">
        <span className="ff-route__stop-label">{toLabel ?? t('flight.arrivalTime')}</span>
        <span className="ff-route__stop-city">{to || '—'}</span>
        <span className="ff-route__stop-time" dir="ltr">
          {toTime || '--:--'}
        </span>
      </div>
    </div>
  );
}
