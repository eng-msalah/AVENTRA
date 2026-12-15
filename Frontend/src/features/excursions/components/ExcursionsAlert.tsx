import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface ExcursionsAlertProps {
  text: string;
  onDismiss: () => void;
  onAction: () => void;
}

export function ExcursionsAlert({ text, onDismiss, onAction }: ExcursionsAlertProps) {
  const { t } = useI18n();

  return (
    <div className="exo-alert">
      <div className="exo-alert__lead">
        <span className="exo-alert__icon">
          <Msi name="warning" size={22} />
        </span>
        <div className="exo-alert__body">
          <div className="exo-alert__titlerow">
            <span className="exo-alert__title">{t('excursions.ops.alert.title')}</span>
            <span className="exo-alert__tag">{t('excursions.ops.alert.tag')}</span>
          </div>
          <p className="exo-alert__text">{text}</p>
        </div>
      </div>
      <div className="exo-alert__actions">
        <button type="button" className="exo-alert__dismiss" onClick={onDismiss}>
          {t('excursions.ops.alert.dismiss')}
        </button>
        <button type="button" className="exo-alert__action" onClick={onAction}>
          <span>{t('excursions.ops.alert.action')}</span>
          <Msi name="arrow_forward" size={16} />
        </button>
      </div>
    </div>
  );
}
