import { Link } from 'react-router-dom';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';

interface TransfersHeaderProps {
  count: number;
  canExport: boolean;
  exporting: boolean;
  showManageCars: boolean;
  onExport: () => void;
  onAdd: () => void;
}

export function TransfersHeader({
  count,
  canExport,
  exporting,
  showManageCars,
  onExport,
  onAdd,
}: TransfersHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="trf-head">
      <div>
        <div className="trf-head__crumbs trf-label">
          <span>{t('transfers.ops.crumbOps')}</span>
          <span className="trf-crumb--sep">/</span>
          <span>{t('transfers.ops.crumbGround')}</span>
          <span className="trf-crumb--sep">/</span>
          <span className="trf-crumb--active">{t('transfers.title')}</span>
        </div>
        <div className="trf-head__mainrow">
          <h1 className="trf-head__title">{t('transfers.title')}</h1>
          <span className="trf-live">
            <span className="trf-live__dot" />
            <span className="trf-live__text">
              {t('transfers.ops.live').replace('{count}', formatNumber(count, 0))}
            </span>
          </span>
        </div>
      </div>
      <div className="trf-head__actions">
        <button
          type="button"
          className="trf-cta trf-cta--soft"
          onClick={onExport}
          disabled={!canExport || exporting}
        >
          <Msi name="download" size={17} cls="trf-mf__cellicon--t" />
          {t('transfers.exportTitle')}
        </button>
        {showManageCars && (
          <Link to="/cars" className="trf-cta trf-cta--soft">
            <Msi name="badge" size={17} cls="trf-mf__cellicon--s" />
            {t('transfers.manageCars')}
          </Link>
        )}
        <button type="button" className="trf-cta trf-cta--primary" onClick={onAdd}>
          <Msi name="add_circle" size={18} />
          {t('transfers.addNew')}
        </button>
      </div>
    </header>
  );
}
