import type { Car, Currency, CurrencyCode, Transfer, TransferSortKey } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { PAGE_SIZE, SORT_OPTIONS } from '../transfersView';
import { ManifestCard } from './ManifestCard';

interface TransfersManifestProps {
  sorted: Transfer[];
  shown: Transfer[];
  cars: Car[];
  base: CurrencyCode;
  rates: Record<string, number>;
  currencies: Currency[];
  sortKey: TransferSortKey;
  onEdit: (transfer: Transfer) => void;
  onDelete: (transfer: Transfer) => void;
  onToggleArchive: (transfer: Transfer) => void;
  onInvoice: (transfer: Transfer) => void;
  onWhatsApp: (transfer: Transfer) => void;
  onAdd: () => void;
  onLoadMore: () => void;
}

export function TransfersManifest({
  sorted,
  shown,
  cars,
  base,
  rates,
  currencies,
  sortKey,
  onEdit,
  onDelete,
  onToggleArchive,
  onInvoice,
  onWhatsApp,
  onAdd,
  onLoadMore,
}: TransfersManifestProps) {
  const { t } = useI18n();

  return (
    <div className="trf-main">
      <div className="trf-sec">
        <div className="trf-sec__left">
          <span className="trf-sec__title">{t('transfers.ops.manifestTitle')}</span>
          <span className="trf-sec__count">
            {formatNumber(sorted.length, 0)} {t('transfers.ops.dispatched')}
          </span>
        </div>
        <div className="trf-sec__sort">
          <span>
            {t('filters.sortBy')}:{' '}
            {t(SORT_OPTIONS.find((o) => o.value === sortKey)?.labelKey ?? '')}
          </span>
          <Msi name="swap_vert" size={16} />
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="trf-empty">
          <span className="trf-empty__icon">
            <Msi name="route" size={26} />
          </span>
          <span className="trf-empty__title">{t('transfers.empty.title')}</span>
          <span className="trf-empty__sub">{t('transfers.empty.subtitle')}</span>
          <button type="button" className="trf-cta trf-cta--primary" onClick={onAdd}>
            <Msi name="add_circle" size={18} />
            {t('transfers.empty.action')}
          </button>
        </div>
      ) : (
        <>
          {shown.map((tr, i) => (
            <ManifestCard
              key={tr._id}
              transfer={tr}
              cars={cars}
              base={base}
              rates={rates}
              currencies={currencies}
              index={i}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggleArchive={onToggleArchive}
              onInvoice={onInvoice}
              onWhatsApp={onWhatsApp}
            />
          ))}
          {shown.length < sorted.length && (
            <div className="trf-foot">
              <span>
                {t('transfers.showingOf')
                  .replace('{shown}', String(shown.length))
                  .replace('{total}', String(sorted.length))}
              </span>
              <button type="button" className="trf-cta trf-cta--soft" onClick={onLoadMore}>
                <Msi name="expand_more" size={17} />
                {t('transfers.loadMoreCount').replace('{count}', String(PAGE_SIZE))}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
