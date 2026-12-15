import { Link } from 'react-router-dom';
import type { Hotel, TouristCity } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { resolveUploadUrl } from '@/shared/config';
import { cityLabel } from '@/shared/utils/geo/egyptCities';
import { formatNumber } from '@/shared/utils/format';
import {
  TONES,
  hotelLowestRate,
  hotelStatus,
  propertyCode,
  type StatusKind,
} from '../hotelsView';

interface HotelsCardProps {
  hotel: Hotel;
  index: number;
  bookingCount: number;
  canManage: boolean;
  cities: TouristCity[];
  onEdit: (hotel: Hotel) => void;
  onToggleArchive: (hotel: Hotel) => void;
  onDelete: (hotel: Hotel) => void;
}

export function HotelsCard({
  hotel: h,
  index,
  bookingCount,
  canManage,
  cities,
  onEdit,
  onToggleArchive,
  onDelete,
}: HotelsCardProps) {
  const { t, lang } = useI18n();

  const kind = hotelStatus(h);
  const statusMeta: Record<StatusKind, { ic: string; label: string }> = {
    active: { ic: 'verified', label: t('hotels.ops.status.active') },
    expired: { ic: 'event_busy', label: t('hotels.ops.status.expired') },
    archived: { ic: 'inventory_2', label: t('hotels.ops.status.archived') },
  };
  const meta = statusMeta[kind];
  const tone = TONES[index % TONES.length];
  const roomTypes = h.roomTypes ?? [];
  const photos = h.photos ?? [];
  const rateSheets = h.rateSheets ?? [];
  const lowest = hotelLowestRate(h);
  const cover = photos.find((p) => p.url);

  return (
    <article
      className={`htl-card${kind === 'archived' ? ' htl-card--archived' : ''}`}
    >
      <span className={`htl-card__strip htl-card__strip--${tone}`} aria-hidden="true" />
      <div className="htl-card__grid">
        <div className="htl-thumb">
          {cover ? (
            <img
              className="htl-thumb__img"
              src={resolveUploadUrl(cover.url)}
              alt={cover.caption || h.hotelName}
              width={320}
              height={180}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="htl-thumb__ph">
              <Msi name="apartment" size={40} />
            </div>
          )}
          <span className="htl-thumb__code htl-label" dir="ltr">
            {propertyCode(h)}
          </span>
        </div>

        <div className="htl-card__body">
          <div className="htl-card__head">
            <div className="htl-card__badges">
              <span className="htl-badge">
                {formatNumber(roomTypes.length, 0)} {t('hotels.stats.roomTypes')}
              </span>
              <span className={`htl-status htl-status--${kind}`}>
                <span
                  className={`htl-status__dot${
                    kind === 'active' ? ' htl-status__dot--ping' : ''
                  }`}
                />
                {meta.label}
              </span>
            </div>
            <span className="htl-card__sync">
              <Msi name={meta.ic} size={13} /> {t('hotels.ops.card.sync')}
            </span>
          </div>

          <div>
            <h2 className="htl-card__title">{h.hotelName}</h2>
            <p className="htl-card__loc">
              <Msi name="location_on" size={16} />
              {h.city ? cityLabel(h.city, lang, cities) : t('hotels.ops.card.noCity')}
              {h.contactPerson ? (
                <>
                  <span className="htl-card__loc-dot">•</span>
                  {h.contactPerson}
                </>
              ) : null}
            </p>
          </div>

          <div className="htl-matrix">
            <div className="htl-matrix__cell">
              <span className="htl-matrix__label htl-label">
                {t('hotels.ops.card.roomTypes')}
              </span>
              <span className="htl-matrix__val">{formatNumber(roomTypes.length, 0)}</span>
              <span className="htl-matrix__sub">
                {formatNumber(photos.length, 0)} {t('hotels.ops.card.photos')}
              </span>
            </div>
            <div className="htl-matrix__cell">
              <span className="htl-matrix__label htl-label">
                {t('hotels.ops.card.lowestRate')}
              </span>
              {lowest ? (
                <>
                  <span className="htl-matrix__val" dir="ltr">
                    {formatNumber(lowest.cost, 0)}{' '}
                    <span className="htl-matrix__val-unit">{lowest.costCurrency}</span>
                  </span>
                  <span className="htl-matrix__sub htl-matrix__sub--muted">
                    {t('hotels.ops.card.perNight')}
                  </span>
                </>
              ) : (
                <>
                  <span className="htl-matrix__val">—</span>
                  <span className="htl-matrix__sub htl-matrix__sub--muted">
                    {t('hotels.ops.card.onRequest')}
                  </span>
                </>
              )}
            </div>
            <div className="htl-matrix__cell htl-matrix__cell--wide">
              <span className="htl-matrix__label htl-label">
                {t('hotels.ops.card.contact')}
              </span>
              <span className="htl-matrix__name">{h.contactPerson || '—'}</span>
              <span
                className="htl-matrix__sub htl-matrix__sub--muted"
                dir={h.phone ? 'ltr' : undefined}
              >
                {h.phone || t('hotels.ops.card.noContact')}
              </span>
            </div>
          </div>

          <div className="htl-highlights">
            <div className="htl-highlights__info">
              <Msi name="meeting_room" size={18} />
              <span>
                {t('hotels.ops.card.bookings').replace(
                  '{count}',
                  formatNumber(bookingCount, 0),
                )}
                <span className="htl-card__loc-dot"> • </span>
                {t('hotels.ops.card.rateSheets').replace(
                  '{count}',
                  formatNumber(rateSheets.length, 0),
                )}
              </span>
            </div>
            <div className="htl-acts">
              <Link
                to={`/hotels/${encodeURIComponent(h._id)}`}
                className="htl-act htl-act--view"
                title={t('hotelProfile.viewProfile')}
              >
                <Msi name="visibility" size={16} />
                {t('hotels.ops.card.view')}
              </Link>
              {canManage && (
                <>
                  <button
                    type="button"
                    className="htl-act htl-act--edit"
                    title={t('common.edit')}
                    onClick={() => onEdit(h)}
                  >
                    <Msi name="edit" size={16} />
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    className={`htl-act htl-act--icon ${
                      h.archived ? 'htl-act--restore' : 'htl-act--archive'
                    }`}
                    title={t(h.archived ? 'hotel.restore' : 'hotel.archive')}
                    aria-label={t(h.archived ? 'hotel.restore' : 'hotel.archive')}
                    onClick={() => onToggleArchive(h)}
                  >
                    <Msi name={h.archived ? 'unarchive' : 'archive'} size={16} />
                  </button>
                  <button
                    type="button"
                    className="htl-act htl-act--icon htl-act--delete"
                    title={t('common.delete')}
                    aria-label={`${t('common.delete')} ${h.hotelName}`}
                    onClick={() => onDelete(h)}
                  >
                    <Msi name="delete" size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
