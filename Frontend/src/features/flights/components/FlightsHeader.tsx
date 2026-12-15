import { Link } from 'react-router-dom';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui';

interface FlightsHeaderProps {
  activeCount: number;
  onExport: () => void;
  onAdd: () => void;
}

export function FlightsHeader({ activeCount, onExport, onAdd }: FlightsHeaderProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);

  return (
    <header className="flc-head">
      <div>
        <div className="flc-head__crumbs flc-label">
          <span>{t('flights.ops.crumb1')}</span>
          <span className="flc-crumb--sep">/</span>
          <span>{t('flights.ops.crumb2')}</span>
          <span className="flc-crumb--sep">/</span>
          <span className="flc-crumb--active">{t('flights.ops.crumb3')}</span>
        </div>
        <div className="flc-head__main">
          <h1 className="flc-head__title">{t('flights.ops.title')}</h1>
          <span className="flc-head__badge flc-label">
            <span className="flc-head__badge-dot" aria-hidden="true" />
            {formatNumber(activeCount, 0)} {t('flights.ops.badgeActive')}
          </span>
        </div>
      </div>
      <div className="flc-head__ctas">
        <button type="button" className="flc-cta flc-cta--soft" onClick={onExport}>
          <Msi name="cloud_download" size={18} />
          {t('flights.ops.export')}
        </button>
        {isAdmin(user) && (
          <Link to="/airlines" className="flc-cta flc-cta--soft2">
            <Msi name="connecting_airports" size={18} />
            {t('flights.ops.airlines')}
          </Link>
        )}
        <button type="button" className="flc-cta flc-cta--primary" onClick={onAdd}>
          <Msi name="flight_takeoff" size={18} />
          {t('flights.ops.newFlight')}
        </button>
      </div>
    </header>
  );
}
