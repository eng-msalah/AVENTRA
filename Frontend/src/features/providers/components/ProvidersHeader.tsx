import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui';

interface ProvidersHeaderProps {
  activeCount: number;
  onExport: () => void;
  onAdd: () => void;
}

export function ProvidersHeader({ activeCount, onExport, onAdd }: ProvidersHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="prv-head">
      <div>
        <div className="prv-head__crumbs prv-label">
          <span>{t('providers.ops.crumb1')}</span>
          <span className="prv-crumb--sep">/</span>
          <span>{t('providers.ops.crumb2')}</span>
          <span className="prv-crumb--sep">/</span>
          <span className="prv-crumb--active">{t('providers.ops.crumb3')}</span>
        </div>
        <div className="prv-head__main">
          <h1 className="prv-head__title">{t('providers.ops.title')}</h1>
          <span className="prv-head__badge prv-label">
            <span className="prv-head__badge-dot" aria-hidden="true" />
            {formatNumber(activeCount, 0)} {t('providers.ops.badgeActive')}
          </span>
        </div>
      </div>
      <div className="prv-head__ctas">
        <button type="button" className="prv-cta prv-cta--soft" onClick={onExport}>
          <Msi name="file_download" size={18} />
          {t('providers.ops.export')}
        </button>
        <button type="button" className="prv-cta prv-cta--primary" onClick={onAdd}>
          <Msi name="add_circle" size={18} />
          {t('providers.ops.newProvider')}
        </button>
      </div>
    </header>
  );
}
