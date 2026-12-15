import type { Car } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';

interface CarsRosterProps {
  cars: Car[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function CarsRoster({ cars, selectedId, onSelect }: CarsRosterProps) {
  const { t } = useI18n();

  return (
    <div className="fleet-roster">
      <span className="fleet-label fleet-roster__label">{t('cars.console.roster')}</span>
      <div className="fleet-roster__chips">
        {cars.map((car) => (
          <button
            key={car._id}
            type="button"
            className={`fleet-chip${selectedId === car._id ? ' fleet-chip--active' : ''}`}
            onClick={() => onSelect(car._id)}
            title={car.carType}
          >
            <span
              className={`fleet-chip__dot${car.archived ? ' fleet-chip__dot--archived' : ''}`}
            />
            {car.carType}
            {car.plateNumber && (
              <span className="fleet-code fleet-chip__plate" dir="ltr">
                {car.plateNumber}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
