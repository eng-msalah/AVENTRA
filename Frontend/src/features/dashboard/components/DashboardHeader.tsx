import { useI18n } from '@/shared/hooks/useI18n';
import { Msi } from '@/shared/components/ui';

interface DashboardHeaderProps {
  syncStatus: string;
  filterOpen: boolean;
  onToggleFilter: () => void;
  channelFilter: string;
  onChannelFilterChange: (value: string) => void;
  propertyFilter: string;
  onPropertyFilterChange: (value: string) => void;
  channelOptions: string[];
  propertyOptions: string[];
}

export function DashboardHeader({
  syncStatus,
  filterOpen,
  onToggleFilter,
  channelFilter,
  onChannelFilterChange,
  propertyFilter,
  onPropertyFilterChange,
  channelOptions,
  propertyOptions,
}: DashboardHeaderProps) {
  const { t } = useI18n();
  const displayName = (name: string) =>
    name === 'Unspecified' ? t('dashboard.console.unspecified') : name;

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md mb-space-lg">
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-3">
          <h1 className="font-headline-md text-headline-md font-bold tracking-tight text-white">
            {t('nav.dashboard')}
          </h1>
          <span className="px-2.5 py-0.5 rounded-full bg-secondary/20 text-secondary font-code-telemetry text-xs font-semibold">
            {syncStatus.toUpperCase()}
          </span>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant">
          {t('dashboard.console.subtitle')}
        </p>
      </div>

      <div className="relative">
        <button
          type="button"
          data-dash-filter-trigger
          aria-expanded={filterOpen}
          onClick={onToggleFilter}
          className="h-9 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-high text-on-surface hover:text-white font-code-telemetry text-xs transition-colors"
        >
          <Msi name="tune" cls="text-[16px] text-tertiary" />
          <span>{t('chrome.filterView')}</span>
        </button>
        {filterOpen && (
          <div className="dash-filter">
            <div className="dash-filter__row">
              <span className="dash-filter__label">{t('chrome.channel')}</span>
              <select
                value={channelFilter}
                onChange={(event) => onChannelFilterChange(event.target.value)}
              >
                <option value="all">{t('chrome.allChannels')}</option>
                {channelOptions.map((channel) => (
                  <option key={channel} value={channel}>
                    {displayName(channel)}
                  </option>
                ))}
              </select>
            </div>
            <div className="dash-filter__row">
              <span className="dash-filter__label">{t('chrome.property')}</span>
              <select
                value={propertyFilter}
                onChange={(event) => onPropertyFilterChange(event.target.value)}
              >
                <option value="all">{t('chrome.allProperties')}</option>
                {propertyOptions.map((property) => (
                  <option key={property} value={property}>
                    {displayName(property)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
