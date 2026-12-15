import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';

interface CarsEmptyProps {
  onAdd: () => void;
}

export function CarsEmpty({ onAdd }: CarsEmptyProps) {
  const { t } = useI18n();

  return (
    <div className="fleet-empty fleet-empty--page">
      <Msi name="directions_car" size={32} cls="fleet-ic--primary" />
      <p className="fleet-h3">{t('cars.empty.title')}</p>
      <p className="fleet-empty__sub">{t('cars.empty.subtitle')}</p>
      <button type="button" className="fleet-cta" onClick={onAdd}>
        <Msi name="add" size={20} />
        <span>{t('cars.empty.action')}</span>
      </button>
    </div>
  );
}
