import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

export interface AirlinesAlertData {
  tone: 'warn' | 'info';
  icon: string;
  title: string;
  tag: string;
  text: string;
  actionLabel: string;
  onAction: () => void;
}

interface AirlinesAlertProps {
  alert: AirlinesAlertData;
  onDismiss: () => void;
}

export function AirlinesAlert({ alert, onDismiss }: AirlinesAlertProps) {
  const { t } = useI18n();

  return (
    <div className={`alc-alert${alert.tone === 'info' ? ' alc-alert--info' : ''}`}>
      <div className="alc-alert__lead">
        <span className="alc-alert__icon">
          <Msi name={alert.icon} size={22} />
        </span>
        <div className="alc-alert__body">
          <div className="alc-alert__titlerow">
            <span className="alc-alert__title">{alert.title}</span>
            <span className="alc-alert__tag">{alert.tag}</span>
          </div>
          <p className="alc-alert__text">{alert.text}</p>
        </div>
      </div>
      <div className="alc-alert__actions">
        <button type="button" className="alc-alert__dismiss" onClick={onDismiss}>
          {t('airlines.ops.alert.dismiss')}
        </button>
        <button type="button" className="alc-alert__action" onClick={alert.onAction}>
          <span>{alert.actionLabel}</span>
          <Msi name="arrow_forward" size={16} />
        </button>
      </div>
    </div>
  );
}
