import type { Hotel, TouristCity } from '@/shared/types';
import { LoadMore, Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { PAGE_SIZE } from '../hotelsView';
import { HotelsCard } from './HotelsCard';

interface HotelsResultsProps {
  shown: Hotel[];
  total: number;
  shownCount: number;
  canManage: boolean;
  cities: TouristCity[];
  bookingCountByHotel: Map<string, number>;
  onAdd: () => void;
  onEdit: (hotel: Hotel) => void;
  onToggleArchive: (hotel: Hotel) => void;
  onDelete: (hotel: Hotel) => void;
  onLoadMore: () => void;
}

export function HotelsResults({
  shown,
  total,
  shownCount,
  canManage,
  cities,
  bookingCountByHotel,
  onAdd,
  onEdit,
  onToggleArchive,
  onDelete,
  onLoadMore,
}: HotelsResultsProps) {
  const { t } = useI18n();

  if (shown.length === 0) {
    return (
      <div className="htl-empty">
        <Msi name="hotel" size={24} cls="htl-empty__ic" />
        <h3 className="htl-empty__title">{t('hotels.empty.title')}</h3>
        <p className="htl-empty__text">{t('hotels.empty.subtitle')}</p>
        {canManage && (
          <button type="button" className="htl-cta htl-cta--primary htl-empty__btn" onClick={onAdd}>
            <Msi name="add" size={18} />
            {t('hotels.empty.action')}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="htl-list">
        {shown.map((h, i) => (
          <HotelsCard
            key={h._id}
            hotel={h}
            index={i}
            bookingCount={bookingCountByHotel.get(h._id) ?? 0}
            canManage={canManage}
            cities={cities}
            onEdit={onEdit}
            onToggleArchive={onToggleArchive}
            onDelete={onDelete}
          />
        ))}
      </div>

      <LoadMore
        shown={shownCount}
        total={total}
        step={PAGE_SIZE}
        onLoadMore={onLoadMore}
        showingLabel={t('hotel.showingOf')}
        loadMoreLabel={t('hotel.loadMoreCount')}
      />
    </>
  );
}
