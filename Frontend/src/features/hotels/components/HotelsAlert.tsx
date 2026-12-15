import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface HotelsAlertProps {
  text: string;
  onDismiss: () => void;
  onAction: () => void;
}

export function HotelsAlert({ text, onDismiss, onAction }: HotelsAlertProps) {
  const { t } = useI18n();

  return (
    <div className="htl-alert">
      <div className="htl-alert__lead">
        <span className="htl-alert__icon">
          <Msi name="warning" size={22} />
        </span>
        <div className="htl-alert__body">
          <div className="htl-alert__titlerow">
            <span className="htl-alert__title">{t('hotels.ops.alert.title')}</span>
            <span className="htl-alert__tag">{t('hotels.ops.alert.tag')}</span>
          </div>
          <p className="htl-alert__text">{text}</p>
        </div>
      </div>
      <div className="htl-alert__actions">
        <button type="button" className="htl-alert__dismiss" onClick={onDismiss}>
          {t('hotels.ops.alert.dismiss')}
        </button>
        <button type="button" className="htl-alert__action" onClick={onAction}>
          <span>{t('hotels.ops.alert.action')}</span>
          <Msi name="arrow_forward" size={16} />
        </button>
      </div>
    </div>
  );
}
