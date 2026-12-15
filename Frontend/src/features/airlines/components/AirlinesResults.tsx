import type { Airline, CurrencyCode } from '@/shared/types';
import { LoadMore, Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { AirlineStat } from '../airlinesView';
import { AirlineCard } from './AirlineCard';

interface AirlinesResultsProps {
  shown: Airline[];
  filteredCount: number;
  perAirline: Map<string, AirlineStat>;
  base: CurrencyCode;
  pageSize: number;
  onEdit: (airline: Airline) => void;
  onToggleArchive: (airline: Airline) => void;
  onDelete: (airline: Airline) => void;
  onAdd: () => void;
  onLoadMore: () => void;
}

export function AirlinesResults({
  shown,
  filteredCount,
  perAirline,
  base,
  pageSize,
  onEdit,
  onToggleArchive,
  onDelete,
  onAdd,
  onLoadMore,
}: AirlinesResultsProps) {
  const { t } = useI18n();

  if (shown.length === 0) {
    return (
      <div className="alc-empty">
        <Msi name="flight" size={24} cls="alc-empty__ic" />
        <h3 className="alc-empty__title">{t('airlines.ops.empty.title')}</h3>
        <p className="alc-empty__text">{t('airlines.ops.empty.subtitle')}</p>
        <button type="button" className="alc-cta alc-cta--primary alc-empty__btn" onClick={onAdd}>
          <Msi name="add" size={18} />
          {t('airlines.ops.empty.action')}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="alc-ledger">
        {shown.map((a, i) => (
          <AirlineCard
            key={a._id}
            airline={a}
            stat={perAirline.get(a._id)}
            index={i}
            base={base}
            onEdit={onEdit}
            onToggleArchive={onToggleArchive}
            onDelete={onDelete}
          />
        ))}
      </div>

      <LoadMore
        shown={shown.length}
        total={filteredCount}
        step={pageSize}
        onLoadMore={onLoadMore}
        showingLabel={t('airlines.showingOf')}
        loadMoreLabel={t('airlines.loadMoreCount')}
      />
    </>
  );
}
