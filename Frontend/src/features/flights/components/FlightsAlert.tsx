import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface FlightsAlertProps {
  text: string;
  onDismiss: () => void;
  onAction: () => void;
}

export function FlightsAlert({ text, onDismiss, onAction }: FlightsAlertProps) {
  const { t } = useI18n();

  return (
    <div className="flc-alert">
      <div className="flc-alert__lead">
        <span className="flc-alert__icon">
          <Msi name="warning" size={22} />
        </span>
        <div className="flc-alert__body">
          <div className="flc-alert__titlerow">
            <span className="flc-alert__title">{t('flights.ops.alert.title')}</span>
            <span className="flc-alert__tag">{t('flights.ops.alert.tag')}</span>
          </div>
          <p className="flc-alert__text">{text}</p>
        </div>
      </div>
      <div className="flc-alert__actions">
        <button type="button" className="flc-alert__dismiss" onClick={onDismiss}>
          {t('flights.ops.alert.dismiss')}
        </button>
        <button type="button" className="flc-alert__action" onClick={onAction}>
          <span>{t('flights.ops.alert.action')}</span>
          <Msi name="arrow_forward" size={16} />
        </button>
      </div>
    </div>
  );
}
