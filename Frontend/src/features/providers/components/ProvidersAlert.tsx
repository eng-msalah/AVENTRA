import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface ProvidersAlertProps {
  text: string;
  onDismiss: () => void;
  onAction: () => void;
}

export function ProvidersAlert({ text, onDismiss, onAction }: ProvidersAlertProps) {
  const { t } = useI18n();

  return (
    <div className="prv-alert">
      <div className="prv-alert__lead">
        <span className="prv-alert__icon">
          <Msi name="warning" size={22} />
        </span>
        <div className="prv-alert__body">
          <div className="prv-alert__titlerow">
            <span className="prv-alert__title">{t('providers.ops.alert.title')}</span>
            <span className="prv-alert__tag">{t('providers.ops.alert.tag')}</span>
          </div>
          <p className="prv-alert__text">{text}</p>
        </div>
      </div>
      <div className="prv-alert__actions">
        <button type="button" className="prv-alert__dismiss" onClick={onDismiss}>
          {t('providers.ops.alert.dismiss')}
        </button>
        <button type="button" className="prv-alert__action" onClick={onAction}>
          <span>{t('providers.ops.alert.action')}</span>
          <Msi name="arrow_forward" size={16} />
        </button>
      </div>
    </div>
  );
}
