import { Link } from 'react-router-dom';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui';

interface ExcursionsHeaderProps {
  activeCount: number;
  exporting: boolean;
  onExport: () => void;
  onAdd: () => void;
}

export function ExcursionsHeader({
  activeCount,
  exporting,
  onExport,
  onAdd,
}: ExcursionsHeaderProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);

  return (
    <header className="exo-head">
      <div>
        <div className="exo-head__crumbs exo-label">
          <span className="exo-live">
            <span className="exo-head__badge-dot" aria-hidden="true" />
            {t('excursions.ops.crumb1')}
          </span>
          <span className="exo-crumb--sep">//</span>
          <span>{t('excursions.ops.crumb2')}</span>
          <span className="exo-crumb--sep">//</span>
          <span className="exo-crumb--active">{t('excursions.ops.crumb3')}</span>
        </div>
        <div className="exo-head__main">
          <h1 className="exo-head__title">{t('excursions.ops.title')}</h1>
          <span className="exo-head__badge exo-label">
            <span className="exo-head__badge-dot" aria-hidden="true" />
            {formatNumber(activeCount, 0)} {t('excursions.ops.badgeActive')}
          </span>
        </div>
        <p className="exo-head__lead">{t('excursions.ops.subtitle')}</p>
      </div>
      <div className="exo-head__ctas">
        {isAdmin(user) && (
          <Link to="/providers" className="exo-cta exo-cta--soft2">
            <Msi name="storefront" size={18} />
            {t('excursions.manageProviders')}
          </Link>
        )}
        <button
          type="button"
          className="exo-cta exo-cta--soft"
          onClick={onExport}
          disabled={exporting}
        >
          <Msi name="download" size={18} />
          {t('excursions.ops.export')}
        </button>
        <button type="button" className="exo-cta exo-cta--primary" onClick={onAdd}>
          <Msi name="add_circle" size={18} />
          {t('excursions.ops.newExcursion')}
        </button>
      </div>
    </header>
  );
}
