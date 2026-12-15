import type { Currency, CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import type { ClientProfile } from '@/shared/utils/clientProfile';
import { useI18n } from '@/shared/hooks/useI18n';
import { ClientCard } from './ClientCard';
import { Msi } from '@/shared/components/ui';

interface ClientsResultsProps {
  pageItemsSlice: { c: ClientProfile; archived: boolean }[];
  first: number;
  profilesCount: number;
  base: CurrencyCode;
  rates: RateMap;
  currencies: Currency[];
  clientOwnerById: Map<string, string | null | undefined>;
  onToggleArchive: (c: ClientProfile) => void;
  onDelete: (c: ClientProfile) => void;
}

export function ClientsResults({
  pageItemsSlice,
  first,
  profilesCount,
  base,
  rates,
  currencies,
  clientOwnerById,
  onToggleArchive,
  onDelete,
}: ClientsResultsProps) {
  const { t } = useI18n();

  if (pageItemsSlice.length === 0) {
    return (
      <div className="cld-empty">
        <Msi name="person_search" />
        <strong>{profilesCount === 0 ? t('clients.empty.title') : t('common.noData')}</strong>
        {profilesCount === 0 && <p>{t('clients.empty.subtitle')}</p>}
      </div>
    );
  }

  return (
    <div className="cld-grid">
      {pageItemsSlice.map(({ c, archived }, i) => (
        <ClientCard
          key={c.key}
          client={c}
          index={first + i}
          base={base}
          rates={rates}
          currencies={currencies}
          archived={archived}
          createdById={c.clientId ? clientOwnerById.get(c.clientId) : undefined}
          onToggleArchive={onToggleArchive}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
