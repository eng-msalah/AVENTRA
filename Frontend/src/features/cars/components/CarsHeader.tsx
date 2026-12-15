import { Link } from 'react-router-dom';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface CarsHeaderProps {
  onExport: () => void;
  onAdd: () => void;
}

export function CarsHeader({ onExport, onAdd }: CarsHeaderProps) {
  const { t } = useI18n();

  return (
    <div className="fleet-deck">
      <div className="fleet-deck__intro">
        <div className="fleet-eyebrow">
          <span className="fleet-eyebrow__dot" aria-hidden="true" />
          <span className="fleet-label fleet-eyebrow__text">{t('cars.console.eyebrowFleet')}</span>
        </div>
        <h1 className="fleet-h1">{t('cars.console.title')}</h1>
        <p className="fleet-deck__sub">{t('cars.console.subtitle')}</p>
      </div>

      <div className="fleet-deck__actions">
        <Link to="/transfers" className="fleet-pillbtn">
          <Msi name="route" size={18} cls="fleet-ic--tertiary" />
          <span className="fleet-code fleet-pillbtn__label">{t('cars.manageTransfers')}</span>
        </Link>
        <button type="button" className="fleet-pillbtn" onClick={onExport}>
          <Msi name="download" size={18} cls="fleet-ic--primary" />
          <span className="fleet-code fleet-pillbtn__label">{t('cars.console.exportLedger')}</span>
        </button>
        <button type="button" className="fleet-cta" onClick={onAdd}>
          <Msi name="add" size={20} />
          <span>{t('cars.addNew')}</span>
        </button>
      </div>
    </div>
  );
}
