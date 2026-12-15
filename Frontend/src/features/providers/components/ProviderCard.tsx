import type { CurrencyCode, ExcursionProvider } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import {
  ICONS,
  TONES,
  hashString,
  providerRef,
  truncate,
  type ProviderAgg,
} from '../providersView';

interface ProviderCardProps {
  row: ProviderAgg;
  topRevenueId: string | null;
  base: CurrencyCode;
  onEdit: (provider: ExcursionProvider) => void;
  onToggleArchive: (provider: ExcursionProvider) => void;
  onDelete: (provider: ExcursionProvider) => void;
}

export function ProviderCard({
  row: r,
  topRevenueId,
  base,
  onEdit,
  onToggleArchive,
  onDelete,
}: ProviderCardProps) {
  const { t } = useI18n();
  const { admin } = useRecordPermissions();
  const currencies = useCurrencies();

  const p = r.provider;
  const archived = !!p.archived;
  const preferred = !archived && p._id === topRevenueId;
  const icon = ICONS[hashString(p._id) % ICONS.length];
  const tone = TONES[hashString(p._id) % TONES.length];
  const descr =
    (p.notes ? truncate(p.notes) : p.contactPerson) || t('providers.ops.card.noManifests');

  return (
    <article className={`prv-card${archived ? ' prv-card--archived' : ''}`}>
      <div className="prv-card__head">
        <div className="prv-card__id">
          <span className={`prv-card__ic prv-card__ic--${tone}`}>
            <Msi name={icon} size={24} />
          </span>
          <div className="prv-card__idbody">
            <div className="prv-card__idrow">
              <h3 className="prv-card__name">{p.providerName}</h3>
              <span className="prv-card__ref" dir="ltr">
                {providerRef(p._id)}
              </span>
              <span
                className={`prv-card__status prv-card__status--${
                  archived ? 'archived' : preferred ? 'preferred' : 'active'
                }`}
              >
                {t(
                  archived
                    ? 'providers.ops.status.archived'
                    : preferred
                      ? 'providers.ops.status.preferred'
                      : 'providers.ops.status.active',
                )}
              </span>
            </div>
            <p className="prv-card__descr">{descr}</p>
          </div>
        </div>
        <div className="prv-card__figures">
          <div className="prv-figure">
            <span className="prv-figure__label">{t('providers.ops.card.gross')}</span>
            <p className="prv-figure__value" dir="ltr">
              {formatMoney(r.revenue, base, currencies)}{' '}
              <span className="prv-figure__unit">{base}</span>
            </p>
          </div>
          <div className="prv-figure">
            <span className="prv-figure__label">{t('providers.ops.card.margin')}</span>
            <p className="prv-figure__value prv-figure__value--s">
              {r.margin !== null ? `${formatNumber(r.margin, 0)}%` : '—'}
            </p>
          </div>
        </div>
      </div>

      <div className="prv-manifests">
        <span className="prv-manifests__label prv-label">
          {t('providers.ops.card.manifests')}
        </span>
        {r.manifests.length === 0 ? (
          <span className="prv-manifests__empty">{t('providers.ops.card.noManifests')}</span>
        ) : (
          r.manifests.map((m) => (
            <span key={m.name} className="prv-chip">
              {m.name} · {formatNumber(m.count, 0)}
            </span>
          ))
        )}
      </div>

      <div className="prv-card__foot">
        <div className="prv-metrics">
          <div className="prv-metric">
            <span className="prv-metric__label">{t('providers.ops.card.excursions')}</span>
            <p className="prv-metric__value">{formatNumber(r.count, 0)}</p>
          </div>
          <div className="prv-metric">
            <span className="prv-metric__label">{t('providers.ops.card.guests')}</span>
            <p className="prv-metric__value prv-metric__value--s">
              {formatNumber(r.guests, 0)}
            </p>
          </div>
          <div className="prv-metric">
            <span className="prv-metric__label">{t('providers.ops.card.profit')}</span>
            <p className="prv-metric__value prv-metric__value--p" dir="ltr">
              {formatMoney(r.profit, base, currencies)}
            </p>
          </div>
        </div>
        {admin && (
          <div className="prv-acts">
            <button
              type="button"
              className={`prv-act ${archived ? 'prv-act--restore' : 'prv-act--archive'}`}
              title={t(archived ? 'provider.restore' : 'provider.archive')}
              aria-label={t(archived ? 'provider.restore' : 'provider.archive')}
              onClick={() => onToggleArchive(p)}
            >
              <Msi name={archived ? 'unarchive' : 'archive'} size={16} />
              {t(archived ? 'provider.restore' : 'provider.archive')}
            </button>
            <button
              type="button"
              className="prv-act prv-act--edit"
              title={t('common.edit')}
              aria-label={`${t('common.edit')} ${p.providerName}`}
              onClick={() => onEdit(p)}
            >
              <Msi name="edit" size={16} />
              {t('common.edit')}
            </button>
            <button
              type="button"
              className="prv-act prv-act--delete"
              title={t('common.delete')}
              aria-label={`${t('common.delete')} ${p.providerName}`}
              onClick={() => onDelete(p)}
            >
              <Msi name="delete" size={16} />
              {t('common.delete')}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
