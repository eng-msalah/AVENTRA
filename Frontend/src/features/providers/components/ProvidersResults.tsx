import type { CurrencyCode, ExcursionProvider } from '@/shared/types';
import { LoadMore, Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { PAGE_SIZE, type ProviderAgg } from '../providersView';
import { ProviderCard } from './ProviderCard';

interface ProvidersResultsProps {
  shown: ProviderAgg[];
  sortedCount: number;
  topRevenueId: string | null;
  base: CurrencyCode;
  onEdit: (provider: ExcursionProvider) => void;
  onToggleArchive: (provider: ExcursionProvider) => void;
  onDelete: (provider: ExcursionProvider) => void;
  onAdd: () => void;
  onLoadMore: () => void;
}

export function ProvidersResults({
  shown,
  sortedCount,
  topRevenueId,
  base,
  onEdit,
  onToggleArchive,
  onDelete,
  onAdd,
  onLoadMore,
}: ProvidersResultsProps) {
  const { t } = useI18n();

  if (shown.length === 0) {
    return (
      <div className="prv-empty">
        <Msi name="storefront" size={24} cls="prv-empty__ic" />
        <h3 className="prv-empty__title">{t('providers.ops.empty.title')}</h3>
        <p className="prv-empty__text">{t('providers.ops.empty.subtitle')}</p>
        <button type="button" className="prv-cta prv-cta--primary prv-empty__btn" onClick={onAdd}>
          <Msi name="add" size={18} />
          {t('providers.ops.empty.action')}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="prv-list">
        {shown.map((r) => (
          <ProviderCard
            key={r.provider._id}
            row={r}
            topRevenueId={topRevenueId}
            base={base}
            onEdit={onEdit}
            onToggleArchive={onToggleArchive}
            onDelete={onDelete}
          />
        ))}
      </div>

      <LoadMore
        shown={shown.length}
        total={sortedCount}
        step={PAGE_SIZE}
        onLoadMore={onLoadMore}
        showingLabel={t('providers.showingOf')}
        loadMoreLabel={t('providers.loadMoreCount')}
      />
    </>
  );
}
