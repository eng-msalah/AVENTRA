import type { Airline, CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import { initials, type AirlineStat } from '../airlinesView';

const AV_TONES = ['p', 's', 't', 'pf'] as const;

interface AirlineCardProps {
  airline: Airline;
  stat: AirlineStat | undefined;
  index: number;
  base: CurrencyCode;
  onEdit: (airline: Airline) => void;
  onToggleArchive: (airline: Airline) => void;
  onDelete: (airline: Airline) => void;
}

export function AirlineCard({
  airline: a,
  stat: s,
  index,
  base,
  onEdit,
  onToggleArchive,
  onDelete,
}: AirlineCardProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  const flightsN = s?.flights ?? 0;
  const unlinked = !a.archived && flightsN === 0;
  const statusKind = a.archived ? 'archived' : unlinked ? 'alert' : 'active';
  const statusLabel = a.archived
    ? t('airlines.ops.statusArchived')
    : unlinked
      ? t('airlines.ops.statusUnlinked')
      : t('airlines.ops.statusActive');

  return (
    <article className="alc-carrier">
      <div className="alc-carrier__head">
        <div className="alc-carrier__id">
          <span className={`alc-carrier__av alc-carrier__av--${AV_TONES[index % AV_TONES.length]}`}>
            {initials(a.airlineName)}
          </span>
          <div className="alc-carrier__info">
            <div className="alc-carrier__namerow">
              <h3 className="alc-carrier__name">{a.airlineName}</h3>
              {(a.contactPerson || a.contactPhone) && (
                <span className="alc-carrier__code">
                  {a.contactPerson || a.contactPhone}
                </span>
              )}
              <span className="alc-carrier__tag alc-carrier__tag--s">
                {formatNumber(flightsN, 0)} {t('airline.flightsCountLabel')}
              </span>
              {a.archived && <span className="alc-carrier__tag">{t('airline.archived')}</span>}
            </div>
            <div className="alc-carrier__meta">
              <Msi name="flight" size={16} cls="alc-carrier__meta-ic" />
              <span>
                {s?.topRoute
                  ? `${s.topRoute.from} → ${s.topRoute.to}`
                  : t('airlines.ops.noRoute')}
              </span>
              {a.contactPhone && (
                <>
                  <span className="alc-stat__sep">·</span>
                  <span dir="ltr" className="alc-carrier__meta-code">
                    {a.contactPhone}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <span className={`alc-carrier__status alc-carrier__status--${statusKind}`}>
          <span
            className={`alc-carrier__status-dot${
              statusKind === 'active' ? ' alc-carrier__status-dot--ping' : ''
            }`}
          />
          {statusLabel}
        </span>
      </div>

      <div className="alc-carrier__matrix">
        <div className="alc-matrix__cell">
          <span className="alc-matrix__label">{t('airlines.ops.matrix.flights')}</span>
          <span className="alc-matrix__value">{formatNumber(flightsN, 0)}</span>
          <span className="alc-matrix__sub">{t('airline.flightsCountLabel')}</span>
        </div>
        <div className="alc-matrix__cell">
          <span className="alc-matrix__label">{t('airlines.ops.matrix.pax')}</span>
          <span className="alc-matrix__value alc-matrix__value--s">
            {formatNumber(s?.pax ?? 0, 0)}
          </span>
          <span className="alc-matrix__sub">{t('airlines.ops.pax')}</span>
        </div>
        <div className="alc-matrix__cell">
          <span className="alc-matrix__label">{t('airlines.ops.matrix.revenue')}</span>
          <span className="alc-matrix__value" dir="ltr">
            {formatMoney(s?.revenue ?? 0, base, currencies)}
          </span>
          <span className="alc-matrix__sub">
            {t('airlines.netProfit')}: {formatMoney(s?.profit ?? 0, base, currencies)}
          </span>
        </div>
        <div className="alc-matrix__cell">
          <span className="alc-matrix__label">{t('airlines.ops.matrix.route')}</span>
          <span className="alc-matrix__value alc-matrix__value--p">
            {s?.topRoute ? `${s.topRoute.from} → ${s.topRoute.to}` : '—'}
          </span>
          <span className="alc-matrix__sub">
            {s?.topRoute
              ? `${formatNumber(s.topRoute.count, 0)} ${t('airline.flightsCountLabel')}`
              : t('airlines.ops.noRoute')}
          </span>
        </div>
      </div>

      <div className="alc-carrier__foot">
        <div className="alc-carrier__pnr">
          <Msi name="badge" size={16} cls="alc-carrier__pnric" />
          <span>
            {a.contactPerson ? `${t('airlines.ops.contact')}:` : `${t('airlines.ops.created')}:`}
          </span>
          <span className="alc-carrier__pnrval">
            {a.contactPerson || formatDate(a.createdAt)}
          </span>
        </div>
        <div className="alc-carrier__actions">
          <button type="button" className="alc-cbtn alc-cbtn--soft" onClick={() => onEdit(a)}>
            <Msi name="edit" size={16} />
            {t('common.edit')}
          </button>
          <button
            type="button"
            className="alc-cbtn alc-cbtn--plain"
            onClick={() => onToggleArchive(a)}
          >
            <Msi name={a.archived ? 'unarchive' : 'archive'} size={16} />
            {t(a.archived ? 'airline.restore' : 'airline.archive')}
          </button>
          <button
            type="button"
            className="alc-cbtn alc-cbtn--plain alc-cbtn--danger"
            onClick={() => onDelete(a)}
          >
            <Msi name="delete" size={16} />
            {t('common.delete')}
          </button>
        </div>
      </div>
    </article>
  );
}
