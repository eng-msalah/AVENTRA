import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Booking, Hotel } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { cityLabel } from '@/shared/utils/geo/egyptCities';
import { isExpired } from '@/shared/utils/auth/expiry';
import { lowestRoomPrice } from '@/shared/utils/finance/roomPricing';
import { useAppSelector } from '@/shared/store/hooks';
import {
  IconArchive,
  IconBed,
  IconBuilding,
  IconDoor,
  IconEdit,
  IconEye,
  IconImage,
  IconMapPin,
  IconPercent,
  IconTrash,
  IconUndo,
  LoadMore,
} from '@/shared/components/ui';
import './hotels.css';

const PAGE_SIZE = 12;

interface HotelCardGridProps {
  hotels: Hotel[];
  bookings: Booking[];
  /** When false (salespersons) the edit/archive/delete actions are hidden;
      the view-profile link stays available. Defaults to true. */
  canManage?: boolean;
  onEdit: (hotel: Hotel) => void;
  onDelete: (hotel: Hotel) => void;
  onToggleArchive: (hotel: Hotel) => void;
}

function hotelBookingCount(hotel: Hotel, bookings: Booking[]): number {
  return bookings.filter(
    (b) => b.hotelId === hotel._id || b.hotelName === hotel.hotelName,
  ).length;
}

function HotelCard({
  hotel,
  bookings,
  canManage = true,
  onEdit,
  onDelete,
  onToggleArchive,
}: {
  hotel: Hotel;
  bookings: Booking[];
  canManage?: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleArchive: () => void;
}) {
  const { t, lang } = useI18n();
  const cities = useAppSelector((s) => s.cities.cities);
  const archived = !!hotel.archived;
  const count = hotelBookingCount(hotel, bookings);
  const roomTypes = hotel.roomTypes ?? [];
  const photos = hotel.photos ?? [];

  return (
    <article className={`data-card ht-card ${archived ? 'ht-card--archived' : ''}`}>
      <div className="data-card__head">
        <span className={`al-card__avatar ${archived ? 'al-card__avatar--archived' : ''}`}>
          <IconBuilding className="icon--sm" />
        </span>
        <div className="al-card__identity">
          <p className="al-card__name">{hotel.hotelName}</p>
          {hotel.city && (
            <p className="al-card__meta">
              <IconMapPin className="ht-card__meta-icon" />
              {cityLabel(hotel.city, lang, cities)}
            </p>
          )}
        </div>
        <div className="data-card__head-end">
          {archived && <span className="badge badge--muted">{t('hotel.archived')}</span>}
          {!archived && isExpired(hotel.expiresAt) && (
            <span className="badge badge--danger">{t('hotel.expired')}</span>
          )}
          <span className="badge badge--accent al-card__count">
            <IconBed className="al-card__count-icon" />
            {roomTypes.length} {t('hotel.roomTypesCountLabel')}
          </span>
        </div>
      </div>

      <div className="al-card__body">
        {hotel.contactPerson && (
          <p className="al-card__row">
            <span className="al-card__row-label">{t('hotel.contactPerson')}: </span>
            {hotel.contactPerson}
          </p>
        )}
        {hotel.phone && (
          <p className="al-card__row">
            <span className="al-card__row-label">{t('hotel.phone')}: </span>
            <span dir="ltr">{hotel.phone}</span>
          </p>
        )}
        {hotel.markupOverride && (
          <p className="al-card__row">
            <IconPercent className="ht-card__row-icon" />
            <span className="al-card__row-label">{t('hotel.markupOverrideLabel')}: </span>
            {hotel.markupOverride.mode === 'percentage'
              ? `${hotel.markupOverride.value}%`
              : `${hotel.markupOverride.value.toLocaleString()} ${t('hotel.markupFixed')}`}
          </p>
        )}
        {roomTypes.length > 0 && (
          <div className="ht-card__chips">
            {roomTypes.slice(0, 3).map((rt) => (
              <span key={rt.id} className="ht-chip" title={`${rt.cost} ${rt.costCurrency}`}>
                <IconDoor className="ht-chip__icon" />
                {rt.name}
                {rt.cost > 0 && (
                  <span className="ht-chip__price">
                    {rt.cost.toLocaleString()} {rt.costCurrency}
                  </span>
                )}
              </span>
            ))}
            {roomTypes.length > 3 && (
              <span className="ht-chip ht-chip--more">+{roomTypes.length - 3}</span>
            )}
          </div>
        )}
        {photos.length > 0 && (
          <p className="al-card__row">
            <IconImage className="ht-card__row-icon" />
            {photos.length} {t('hotel.photosCount')}
          </p>
        )}
        {hotel.notes && <p className="al-card__notes">{hotel.notes}</p>}
        {!hotel.contactPerson && !hotel.phone && roomTypes.length === 0 && !hotel.notes && (
          <p className="al-card__empty">{t('hotel.noDetails')}</p>
        )}
      </div>

      <div className="data-card__perf" aria-hidden="true" />

      <div className="data-card__foot">
        <div className="data-card__client">
          <p className="data-card__client-name">{hotel.hotelName}</p>
          <p className="data-card__client-meta">
            {count} {t('hotel.bookingsCount')}
          </p>
        </div>

        <div className="data-card__price">
          <span className="data-card__price-label">{t('hotel.lowestRate')}</span>
          {(() => {
            const lowest = lowestRoomPrice(roomTypes[0]);
            if (lowest) {
              return (
                <span dir="ltr">
                  {lowest.cost.toLocaleString()} {lowest.costCurrency}
                </span>
              );
            }
            return <span className="al-card__negative">{t('hotel.priceOnRequest')}</span>;
          })()}
        </div>

        <div className="data-card__actions">
          <Link
            to={`/hotels/${encodeURIComponent(hotel._id)}`}
            className="btn--icon al-action al-action--view"
            title={t('hotelProfile.viewProfile')}
            aria-label={`${t('hotelProfile.viewProfile')} ${hotel.hotelName}`}
          >
            <IconEye className="icon--sm" />
          </Link>
          {canManage && (
            <>
              <button
                onClick={onToggleArchive}
                className={`btn--icon al-action ${
                  archived ? 'al-action--restore' : 'al-action--archive'
                }`}
                title={t(archived ? 'hotel.restore' : 'hotel.archive')}
                aria-label={t(archived ? 'hotel.restore' : 'hotel.archive')}
              >
                {archived ? (
                  <IconUndo className="icon--sm" />
                ) : (
                  <IconArchive className="icon--sm" />
                )}
              </button>
              <button
                onClick={onEdit}
                className="btn--icon al-action al-action--edit"
                title={t('common.edit')}
                aria-label={`${t('common.edit')} ${hotel.hotelName}`}
              >
                <IconEdit className="icon--sm" />
              </button>
              <button
                onClick={onDelete}
                className="btn--icon al-action al-action--delete"
                title={t('common.delete')}
                aria-label={`${t('common.delete')} ${hotel.hotelName}`}
              >
                <IconTrash className="icon--sm" />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function HotelCardGrid({
  hotels,
  bookings,
  canManage = true,
  onEdit,
  onDelete,
  onToggleArchive,
}: HotelCardGridProps) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [hotels]);

  const shown = hotels.slice(0, visible);

  return (
    <>
      <div className="al-grid">
        {shown.map((h) => (
          <HotelCard
            key={h._id}
            hotel={h}
            bookings={bookings}
            canManage={canManage}
            onEdit={() => onEdit(h)}
            onDelete={() => onDelete(h)}
            onToggleArchive={() => onToggleArchive(h)}
          />
        ))}
      </div>

      <LoadMore
        shown={shown.length}
        total={hotels.length}
        step={PAGE_SIZE}
        onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
        showingLabel={t('hotel.showingOf')}
        loadMoreLabel={t('hotel.loadMoreCount')}
      />
    </>
  );
}
