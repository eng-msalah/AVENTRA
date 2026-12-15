import type { Booking, CurrencyCode, Flight } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { LoadMore, Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { PAGE_SIZE } from '../flightsView';
import { FlightCard } from './FlightCard';

interface FlightsResultsProps {
  shown: Flight[];
  filteredCount: number;
  base: CurrencyCode;
  rates: RateMap;
  unpaidIds: Set<string>;
  today: string;
  airlineName: Map<string, string>;
  bookings: Booking[];
  onEdit: (flight: Flight) => void;
  onToggleArchive: (flight: Flight) => void;
  onDelete: (flight: Flight) => void;
  onWhatsApp: (flight: Flight) => void;
  onPrintInvoice: (flight: Flight) => void;
  onAdd: () => void;
  onLoadMore: () => void;
}

export function FlightsResults({
  shown,
  filteredCount,
  base,
  rates,
  unpaidIds,
  today,
  airlineName,
  bookings,
  onEdit,
  onToggleArchive,
  onDelete,
  onWhatsApp,
  onPrintInvoice,
  onAdd,
  onLoadMore,
}: FlightsResultsProps) {
  const { t } = useI18n();

  if (shown.length === 0) {
    return (
      <div className="flc-empty">
        <Msi name="flight" size={24} cls="flc-empty__ic" />
        <h3 className="flc-empty__title">{t('flights.ops.empty.title')}</h3>
        <p className="flc-empty__text">{t('flights.ops.empty.subtitle')}</p>
        <button type="button" className="flc-cta flc-cta--primary flc-empty__btn" onClick={onAdd}>
          <Msi name="add" size={18} />
          {t('flights.ops.empty.action')}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="flc-list">
        {shown.map((f) => (
          <FlightCard
            key={f._id}
            flight={f}
            base={base}
            rates={rates}
            unpaidIds={unpaidIds}
            today={today}
            airlineName={airlineName}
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
        total={filteredCount}
        step={PAGE_SIZE}
        onLoadMore={onLoadMore}
        showingLabel={t('flights.showingOf')}
        loadMoreLabel={t('flights.loadMoreCount')}
      />
    </>
  );
}
