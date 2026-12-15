import type { Booking, CurrencyCode, Excursion, ExcursionProvider } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { LoadMore, Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { PAGE_SIZE } from '../excursionsView';
import { ExcursionCard } from './ExcursionCard';

interface ExcursionsResultsProps {
  shown: Excursion[];
  sortedCount: number;
  base: CurrencyCode;
  rates: RateMap;
  unpaidIds: Set<string>;
  firstTripDate: Map<string, string>;
  today: string;
  providers: ExcursionProvider[];
  bookings: Booking[];
  onEdit: (excursion: Excursion) => void;
  onToggleArchive: (excursion: Excursion) => void;
  onDelete: (excursion: Excursion) => void;
  onWhatsApp: (excursion: Excursion) => void;
  onPrintInvoice: (excursion: Excursion) => void;
  onAdd: () => void;
  onLoadMore: () => void;
}

export function ExcursionsResults({
  shown,
  sortedCount,
  base,
  rates,
  unpaidIds,
  firstTripDate,
  today,
  providers,
  bookings,
  onEdit,
  onToggleArchive,
  onDelete,
  onWhatsApp,
  onPrintInvoice,
  onAdd,
  onLoadMore,
}: ExcursionsResultsProps) {
  const { t } = useI18n();

  if (shown.length === 0) {
    return (
      <div className="exo-empty">
        <Msi name="explore" size={24} cls="exo-empty__ic" />
        <h3 className="exo-empty__title">{t('excursions.empty.title')}</h3>
        <p className="exo-empty__text">{t('excursions.empty.subtitle')}</p>
        <button type="button" className="exo-cta exo-cta--primary exo-empty__btn" onClick={onAdd}>
          <Msi name="add" size={18} />
          {t('excursions.empty.action')}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="exo-list">
        {shown.map((e, i) => (
          <ExcursionCard
            key={e._id}
            excursion={e}
            index={i}
            base={base}
            rates={rates}
            unpaidIds={unpaidIds}
            firstTripDate={firstTripDate}
            today={today}
            providers={providers}
            bookings={bookings}
            onEdit={onEdit}
            onToggleArchive={onToggleArchive}
            onDelete={onDelete}
            onWhatsApp={onWhatsApp}
            onPrintInvoice={onPrintInvoice}
          />
        ))}
      </div>

      <LoadMore
        shown={shown.length}
        total={sortedCount}
        step={PAGE_SIZE}
        onLoadMore={onLoadMore}
        showingLabel={t('excursions.showingOf')}
        loadMoreLabel={t('excursions.loadMoreCount')}
      />
    </>
  );
}
