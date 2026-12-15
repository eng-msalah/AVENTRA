import type { Car, Currency, OperationalCost } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { Modal, Msi } from '@/shared/components/ui';
import { formatDate, formatMoney } from '@/shared/utils/format';

export function CarCostEntriesModal({
  open,
  car,
  costs,
  currencies,
  onAddCost,
  onEditCost,
  onRemoveCost,
  onClose,
}: {
  open: boolean;
  car: Car;
  costs: OperationalCost[];
  currencies: Currency[];
  onAddCost: (car: Car) => void;
  onEditCost: (car: Car, cost: OperationalCost) => void;
  onRemoveCost: (carId: string, costId: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const handleAdd = () => {
    onClose();
    onAddCost(car);
  };
  const handleEdit = (cost: OperationalCost) => {
    onClose();
    onEditCost(car, cost);
  };
  return (
    <Modal open={open} onClose={onClose} size="lg" title={t('cars.operationalCosts')}>
      <div className="cr-trips-modal">
        <p className="cr-trips-modal__subtitle">
          <span className="cr-trips-modal__car">{car.carType}</span>
          {car.plateNumber && (
            <span className="badge badge--muted" dir="ltr">{car.plateNumber}</span>
          )}
        </p>
        <div className="cr-trips-modal__list">
          <button type="button" onClick={handleAdd} className="btn btn--secondary cr-add-cost">
            <Msi name="add" size={14} />
            {t('cars.addCost')}
          </button>
          {costs.length === 0 ? (
            <p className="cr-empty">{t('cars.noCosts')}</p>
          ) : (
            <ul className="cr-list">
              {costs.map((cost) => (
                <li key={cost.id} className="cr-row">
                  <span className="cr-row__body">
                    <span className="badge badge--muted">{t(`cost.type.${cost.type}`)}</span>
                    {cost.description && <span className="cr-row__desc">{cost.description}</span>}
                  </span>
                  <span className="cr-row__actions">
                    <span className="cr-amount">{formatMoney(cost.amount, cost.currency, currencies)}</span>
                    <span className="cr-row__date">{formatDate(cost.date)}</span>
                    <button type="button" onClick={() => handleEdit(cost)} className="cr-link" title={t('cars.editCost')}>
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCost(car._id, cost.id)}
                      className="cr-link cr-link--danger"
                      title={t('cars.removeCost')}
                    >
                      {t('common.delete')}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
