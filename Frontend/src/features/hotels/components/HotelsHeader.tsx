import { Link } from 'react-router-dom';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';

interface HotelsHeaderProps {
  activeCount: number;
  canManage: boolean;
  canExport: boolean;
  exporting: boolean;
  onExport: () => void;
  onAdd: () => void;
}

export function HotelsHeader({
  activeCount,
  canManage,
  canExport,
  exporting,
  onExport,
  onAdd,
}: HotelsHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="htl-head">
      <div>
        <div className="htl-head__crumbs htl-label">
          <span className="htl-live">
            <span className="htl-head__badge-dot" aria-hidden="true" />
            {t('hotels.ops.crumb1')}
          </span>
          <span className="htl-crumb--sep">//</span>
          <span>{t('hotels.ops.crumb2')}</span>
          <span className="htl-crumb--sep">//</span>
          <span className="htl-crumb--active">{t('hotels.ops.crumb3')}</span>
        </div>
        <div className="htl-head__main">
          <h1 className="htl-head__title">{t('hotels.ops.title')}</h1>
          <span className="htl-head__badge htl-label">
            <span className="htl-head__badge-dot" aria-hidden="true" />
            {formatNumber(activeCount, 0)} {t('hotels.ops.badgeActive')}
          </span>
        </div>
        <p className="htl-head__lead">{t('hotels.ops.subtitle')}</p>
      </div>
      <div className="htl-head__ctas">
        <Link to="/bookings" className="htl-cta htl-cta--soft2">
          <Msi name="confirmation_number" size={18} />
          {t('bookings.title')}
        </Link>
        <button
          type="button"
          className="htl-cta htl-cta--soft"
          onClick={onExport}
          disabled={exporting || !canExport}
        >
          <Msi name="download" size={18} />
          {t('hotels.ops.export')}
        </button>
        {canManage && (
          <button type="button" className="htl-cta htl-cta--primary" onClick={onAdd}>
            <Msi name="add_circle" size={18} />
            {t('hotels.ops.newHotel')}
          </button>
        )}
      </div>
    </header>
  );
}
