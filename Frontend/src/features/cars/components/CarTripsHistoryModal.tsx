import { Link } from 'react-router-dom';
import type { Car, Currency, Transfer } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { Modal, Msi } from '@/shared/components/ui';
import { formatDate, formatMoney } from '@/shared/utils/format';

/* ── Ledger modals (reuse the cars module row styles) ───────────── */
export function CarTripsHistoryModal({
  open,
  car,
  trips,
  currencies,
  onClose,
}: {
  open: boolean;
  car: Car;
  trips: Transfer[];
  currencies: Currency[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal open={open} onClose={onClose} size="lg" title={t('cars.tripsHistory')}>
      <div className="cr-trips-modal">
        <p className="cr-trips-modal__subtitle">
          <span className="cr-trips-modal__car">{car.carType}</span>
          {car.plateNumber && (
            <span className="badge badge--muted" dir="ltr">{car.plateNumber}</span>
          )}
          <span className="badge badge--accent">
            {t('transfer.driverName')}: {car.driverName || '—'}
          </span>
        </p>
        <div className="cr-list cr-trips-modal__list">
          {trips.length === 0 ? (
            <p className="cr-empty">{t('cars.tripsHistoryEmpty')}</p>
          ) : (
            <ul className="cr-list">
              {trips.map((tr) => (
                <li key={tr._id} className="cr-row">
                  <span className="cr-row__body">
                    <span className="badge badge--muted">{formatDate(tr.date)}</span>
                    <span className="cr-row__route">{tr.from} → {tr.to}</span>
                    <span className="cr-row__client">{tr.clientName}</span>
                  </span>
                  <span className="cr-row__actions">
                    {tr.origin === 'complimentary_pickup' ? (
                      <span className="cr-row__free">
                        <span className="badge badge--success">{t('transfer.free')}</span>
                        <span className="cr-amount">
                          {formatMoney(tr.internalRevenue ?? 0, tr.currency, currencies)}
                        </span>
                      </span>
                    ) : (
                      <span className="cr-amount">{formatMoney(tr.price, tr.currency, currencies)}</span>
                    )}
                    <Link
                      to={`/transfers?transfer=${encodeURIComponent(tr._id)}`}
                      onClick={onClose}
                      className="cr-link"
                      title={t('common.edit')}
                    >
                      <Msi name="edit_document" size={14} />
                      {t('common.edit')}
                    </Link>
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
