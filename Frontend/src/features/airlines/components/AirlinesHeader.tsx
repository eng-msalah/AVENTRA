import { Link } from 'react-router-dom';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';

interface AirlinesHeaderProps {
  activeCount: number;
  onExport: () => void;
  onAdd: () => void;
}

export function AirlinesHeader({ activeCount, onExport, onAdd }: AirlinesHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="alc-head">
      <div>
        <div className="alc-head__crumbs alc-label">
          <span>{t('airlines.ops.crumb1')}</span>
          <span className="alc-crumb--sep">/</span>
          <span>{t('airlines.ops.crumb2')}</span>
          <span className="alc-crumb--sep">/</span>
          <span className="alc-crumb--active">{t('airlines.ops.crumb3')}</span>
        </div>
        <div className="alc-head__main">
          <h1 className="alc-head__title">{t('airlines.ops.title')}</h1>
          <span className="alc-head__badge alc-label">
            <span className="alc-head__badge-dot" aria-hidden="true" />
            {formatNumber(activeCount, 0)} {t('airlines.ops.badgeActive')}
          </span>
        </div>
      </div>
      <div className="alc-head__ctas">
        <button type="button" className="alc-cta alc-cta--soft" onClick={onExport}>
          <Msi name="download" size={18} />
          {t('airlines.ops.export')}
        </button>
        <Link to="/flights" className="alc-cta alc-cta--soft2">
          <Msi name="receipt_long" size={18} />
          {t('airlines.ops.contracts')}
        </Link>
        <button type="button" className="alc-cta alc-cta--primary" onClick={onAdd}>
          <Msi name="add" size={18} />
          {t('airlines.ops.register')}
        </button>
      </div>
    </header>
  );
}
