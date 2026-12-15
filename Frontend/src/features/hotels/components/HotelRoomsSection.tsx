import { useMemo, useState } from 'react';
import type { CurrencyCode, Hotel, HotelRoomType } from '@/shared/types';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppSelector } from '@/shared/store/hooks';
import {
  emptyHotelRoomTypeFormValues,
  type HotelRoomTypeFormValues,
} from '@/shared/utils/validation';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import { isExpired } from '@/shared/utils/auth/expiry';
import { currentRoomPrice, isRoomPriceExpired } from '@/shared/utils/finance/roomPricing';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import {
  ConfirmDialog,
  DateField,
  Modal,
  NumberField,
  SelectField,
  TextField,
  MsiWithoutDataIcon as Msi,
} from '@/shared/components/ui';

interface HotelRoomsSectionProps {
  hotel: Hotel;
  onSave: (hotel: Hotel) => void;
  /** When true (salespersons) the add/edit/delete controls are hidden; the
      room types stay visible. Defaults to false. */
  readOnly?: boolean;
}

export function HotelRoomsSection({ hotel, onSave, readOnly = false }: HotelRoomsSectionProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();
  const bookings = useAppSelector((s) => s.bookings.bookings);

  const [draft, setDraft] = useState<HotelRoomTypeFormValues | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; cost?: string; periods?: string }>({});
  const [deleting, setDeleting] = useState<HotelRoomType | null>(null);

  const bookedByRoom = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of bookings) {
      if (b.hotelId !== hotel._id && b.hotelName !== hotel.hotelName) continue;
      if (b.stayStatus === 'Cancelled') continue;
      if (!b.roomTypeId) continue;
      map[b.roomTypeId] = (map[b.roomTypeId] ?? 0) + (b.rooms || 0);
    }
    return map;
  }, [bookings, hotel._id, hotel.hotelName]);

  const openAdd = () => {
    setDraft(emptyHotelRoomTypeFormValues());
    setEditingId(null);
    setErrors({});
  };

  const openEdit = (rt: HotelRoomType) => {
    setDraft({
      id: rt.id,
      name: rt.name,
      cost: String(rt.cost ?? 0),
      costCurrency: rt.costCurrency,
      pricingBasis: rt.pricingBasis ?? 'night',
      mealPlan: rt.mealPlan ?? '',
      maxOccupancy: typeof rt.maxOccupancy === 'number' ? String(rt.maxOccupancy) : '',
      notes: rt.notes ?? '',
      expiresAt: rt.expiresAt ?? '',
      pricePeriods: (rt.pricePeriods ?? []).map((p) => ({
        id: p.id,
        startDate: p.startDate ?? '',
        endDate: p.endDate ?? '',
        cost: String(p.cost ?? 0),
        costCurrency: p.costCurrency ?? '',
      })),
    });
    setEditingId(rt.id);
    setErrors({});
  };

  const submit = () => {
    if (!draft) return;
    const nextErrors: { name?: string; cost?: string; periods?: string } = {};
    if (!draft.name.trim()) nextErrors.name = 'validation.required';
    if (draft.name.trim() && !draft.cost.trim()) nextErrors.cost = 'validation.required';
    const badPeriod = draft.pricePeriods.find(
      (p) => p.startDate.trim() && p.endDate.trim() && p.startDate > p.endDate,
    );
    if (badPeriod) nextErrors.periods = 'validation.dateRangeInvalid';
    if (
      draft.pricePeriods.some(
        (p) => (p.startDate.trim() || p.endDate.trim()) && !p.cost.trim(),
      )
    ) {
      nextErrors.periods = 'validation.costRequired';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const roomType: HotelRoomType = {
      id: draft.id,
      name: draft.name.trim(),
      cost: Number(draft.cost) || 0,
      costCurrency: (draft.costCurrency || 'EGP') as CurrencyCode,
      pricingBasis: draft.pricingBasis === 'person' ? 'person' : 'night',
      mealPlan: draft.mealPlan.trim() || undefined,
      maxOccupancy: Number(draft.maxOccupancy) > 0 ? Math.floor(Number(draft.maxOccupancy)) : undefined,
      notes: draft.notes.trim() || undefined,
      expiresAt: draft.expiresAt.trim() || undefined,
      pricePeriods: draft.pricePeriods
        .filter((p) => p.startDate.trim() !== '' && p.endDate.trim() !== '')
        .map((p) => ({
          id: p.id || generateObjectId(),
          startDate: p.startDate.trim(),
          endDate: p.endDate.trim(),
          cost: Number(p.cost) || 0,
          costCurrency: p.costCurrency.trim() || undefined,
        })),
    };

    const exists = hotel.roomTypes.some((rt) => rt.id === roomType.id);
    const roomTypes = exists
      ? hotel.roomTypes.map((rt) => (rt.id === roomType.id ? roomType : rt))
      : [...hotel.roomTypes, roomType];

    onSave({ ...hotel, roomTypes, updatedAt: new Date().toISOString() });
    setDraft(null);
  };

  const confirmDelete = () => {
    if (!deleting) return;
    onSave({
      ...hotel,
      roomTypes: hotel.roomTypes.filter((rt) => rt.id !== deleting.id),
      updatedAt: new Date().toISOString(),
    });
    setDeleting(null);
  };

  const setPeriod = (
    index: number,
    key: 'startDate' | 'endDate' | 'cost' | 'costCurrency',
    value: string,
  ) => {
    setDraft((d) =>
      d
        ? {
            ...d,
            pricePeriods: d.pricePeriods.map((p, pi) =>
              pi === index ? { ...p, [key]: value } : p,
            ),
          }
        : d,
    );
    setErrors((prev) => (prev.periods ? { ...prev, periods: undefined } : prev));
  };

  const addPeriod = () => {
    setDraft((d) =>
      d
        ? {
            ...d,
            pricePeriods: [
              ...d.pricePeriods,
              { id: generateObjectId(), startDate: '', endDate: '', cost: '', costCurrency: '' },
            ],
          }
        : d,
    );
  };

  const removePeriod = (index: number) => {
    setDraft((d) => (d ? { ...d, pricePeriods: d.pricePeriods.filter((_, pi) => pi !== index) } : d));
  };

  const currencyOptions = currencies.map((c) => (
    <option key={c.code} value={c.code}>
      {c.code} — {c.name}
    </option>
  ));

  return (
    <section className="htp-panel">
      <div className="htp-panel__head">
        <h3 className="htp-panel__title">
          <Msi name="grid_view" size={18} />
          {t('hotelProfile.roomsTitle')}
          <span className="htp-count">{formatNumber(hotel.roomTypes.length, 0)}</span>
        </h3>
        {!readOnly && (
          <div className="htp-panel__actions">
            <button type="button" className="htp-btn htp-btn--primary" onClick={openAdd}>
              <Msi name="add" size={16} />
              {t('hotel.addRoomType')}
            </button>
          </div>
        )}
      </div>

      {hotel.roomTypes.length === 0 ? (
        <div className="htp-empty">
          <Msi name="bed" size={24} />
          <p className="htp-empty__title">{t('hotelProfile.noRoomsTitle')}</p>
          <p className="htp-empty__sub">{t('hotelProfile.noRoomsSubtitle')}</p>
        </div>
      ) : (
        <div className="htp-matrix">
          {hotel.roomTypes.map((rt, i) => {
            const effective = currentRoomPrice(rt);
            const priceCost = effective?.cost ?? rt.cost;
            const priceCurrency = effective?.costCurrency ?? rt.costCurrency;
            const expired = isRoomPriceExpired(rt);
            const booked = bookedByRoom[rt.id] ?? 0;
            const icMod = i % 3 === 1 ? ' htp-room__ic--secondary' : i % 3 === 2 ? ' htp-room__ic--tertiary' : '';
            return (
              <article key={rt.id} className={`htp-room${expired ? ' htp-room--expired' : ''}`}>
                <div className="htp-room__lead">
                  <span className={`htp-room__ic${icMod}`}>
                    <Msi name="bed" size={22} />
                  </span>
                  <div className="htp-room__body">
                    <div className="htp-room__top">
                      <h4 className="htp-room__name">{rt.name}</h4>
                      <span className="htp-room__cat">
                        {t(rt.pricingBasis === 'person' ? 'hotelProfile.perPerson' : 'hotelProfile.perRoom')}
                      </span>
                      {expired && (
                        <span className="htp-room__cat htp-room__cat--danger">{t('hotel.expired')}</span>
                      )}
                    </div>
                    {rt.notes && <p className="htp-room__desc">{rt.notes}</p>}
                    <div className="htp-room__meta">
                      {typeof rt.maxOccupancy === 'number' && (
                        <span>
                          {t('hotel.maxOccupancy')}: <strong>{formatNumber(rt.maxOccupancy, 0)}</strong>
                        </span>
                      )}
                      <span>
                        {t('hotelProfile.roomsBooked').replace('{count}', formatNumber(booked, 0))}
                      </span>
                      {rt.expiresAt && !expired && (
                        <span>
                          {t('hotel.validUntil').replace('{date}', formatDate(rt.expiresAt))}
                        </span>
                      )}
                    </div>
                    {(rt.mealPlan || typeof rt.maxOccupancy === 'number') && (
                      <div className="htp-room__chips">
                        {rt.mealPlan && (
                          <span className="htp-room__chip">
                            <Msi name="restaurant" size={14} />
                            {rt.mealPlan}
                          </span>
                        )}
                        {typeof rt.maxOccupancy === 'number' && (
                          <span className="htp-room__chip">
                            <Msi name="groups" size={14} />
                            {formatNumber(rt.maxOccupancy, 0)}
                          </span>
                        )}
                      </div>
                    )}
                    {(rt.pricePeriods ?? []).length > 0 && (
                      <ul className="htp-room__periods">
                        {(rt.pricePeriods ?? []).map((p) => (
                          <li
                            key={p.id}
                            className={`htp-room__period${isExpired(p.endDate) ? ' htp-room__period--expired' : ''}`}
                          >
                            <span dir="ltr">
                              {formatDate(p.startDate)} – {formatDate(p.endDate)}
                            </span>
                            <span className="htp-room__period-cost" dir="ltr">
                              {formatMoney(p.cost, p.costCurrency || rt.costCurrency, currencies)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="htp-room__trail">
                  <div className="htp-room__price">
                    <strong dir="ltr">{formatMoney(priceCost, priceCurrency, currencies)}</strong>
                    <span className="htp-room__per">
                      {t(rt.pricingBasis === 'person' ? 'hotelProfile.perPerson' : 'hotelProfile.perRoom')}
                    </span>
                  </div>
                  {!readOnly && (
                    <div className="htp-room__actions">
                      <button
                        type="button"
                        className="htp-iconbtn"
                        onClick={() => openEdit(rt)}
                        aria-label={t('hotelProfile.editRoomTitle')}
                      >
                        <Msi name="edit" size={18} />
                      </button>
                      <button
                        type="button"
                        className="htp-iconbtn htp-iconbtn--danger"
                        onClick={() => setDeleting(rt)}
                        aria-label={t('common.delete')}
                      >
                        <Msi name="delete" size={18} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={!!draft}
        title={t(editingId ? 'hotelProfile.editRoomTitle' : 'hotelProfile.addRoomTitle')}
        onClose={() => setDraft(null)}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
          className="hp-room-form"
        >
          <div className="hp-room-form__grid">
            <div className="hp-room-form__full">
              <TextField
                label={t('hotel.roomTypeName')}
                required
                value={draft?.name ?? ''}
                onChange={(e) => setDraft((d) => (d ? { ...d, name: e.target.value } : d))}
                placeholder={t('hotel.roomTypeNamePlaceholder')}
                error={errors.name ? t(errors.name) : undefined}
              />
            </div>
            <div className="hp-room-form__price">
              <NumberField
                label={t(draft?.pricingBasis === 'person' ? 'hotel.roomCostPerPerson' : 'hotel.roomCostPerRoom')}
                min={0}
                step="0.01"
                value={draft?.cost ?? ''}
                onChange={(e) => setDraft((d) => (d ? { ...d, cost: e.target.value } : d))}
                hint={t('hotel.roomCostHint')}
                error={errors.cost ? t(errors.cost) : undefined}
              />
              <SelectField
                label={t('hotel.pricingBasis')}
                value={draft?.pricingBasis ?? 'night'}
                onChange={(e) =>
                  setDraft((d) =>
                    d ? { ...d, pricingBasis: e.target.value === 'person' ? 'person' : 'night' } : d,
                  )
                }
              >
                <option value="night">{t('hotel.perRoom')}</option>
                <option value="person">{t('hotel.perPerson')}</option>
              </SelectField>
              <SelectField
                label={t('hotel.roomCostCurrency')}
                value={draft?.costCurrency ?? ''}
                onChange={(e) => setDraft((d) => (d ? { ...d, costCurrency: e.target.value } : d))}
              >
                {currencyOptions}
              </SelectField>
            </div>
            <TextField
              label={t('hotel.mealPlan')}
              value={draft?.mealPlan ?? ''}
              onChange={(e) => setDraft((d) => (d ? { ...d, mealPlan: e.target.value } : d))}
              placeholder={t('hotel.mealPlanPlaceholder')}
              hint={t('common.optional')}
            />
            <NumberField
              label={t('hotel.maxOccupancy')}
              min={1}
              value={draft?.maxOccupancy ?? ''}
              onChange={(e) => setDraft((d) => (d ? { ...d, maxOccupancy: e.target.value } : d))}
              hint={t('common.optional')}
            />
            <div className="hp-room-form__full">
              <DateField
                label={t('hotel.expiryDate')}
                value={draft?.expiresAt ?? ''}
                onChange={(e) => setDraft((d) => (d ? { ...d, expiresAt: e.target.value } : d))}
                hint={t('hotel.expiryDateHint')}
              />
            </div>
            <div className="hp-room-form__full">
              <p className="hp-room-form__label">{t('hotel.pricePeriods')}</p>
              <p className="hp-room-form__hint">{t('hotel.pricePeriodsHint')}</p>
              {errors.periods && <p className="field__error">{t(errors.periods)}</p>}
              {(draft?.pricePeriods ?? []).map((p, pi) => (
                <div key={p.id} className="hp-room-form__period">
                  <div className="hp-room-form__period-head">
                    <span className="hp-room-form__period-title">
                      {t('hotel.pricePeriod')} {pi + 1}
                    </span>
                    <button
                      type="button"
                      className="hp-room-form__period-remove"
                      onClick={() => removePeriod(pi)}
                    >
                      <Msi name="delete" size={16} />
                      {t('hotel.removePricePeriod')}
                    </button>
                  </div>
                  <div className="hp-room-form__period-fields">
                    <DateField
                      label={t('hotel.pricePeriodStart')}
                      value={p.startDate}
                      onChange={(e) => setPeriod(pi, 'startDate', e.target.value)}
                    />
                    <DateField
                      label={t('hotel.pricePeriodEnd')}
                      value={p.endDate}
                      onChange={(e) => setPeriod(pi, 'endDate', e.target.value)}
                    />
                    <NumberField
                      label={t('hotel.pricePeriodCost')}
                      min={0}
                      step="0.01"
                      value={p.cost}
                      onChange={(e) => setPeriod(pi, 'cost', e.target.value)}
                      hint={t('hotel.pricePeriodCostHint')}
                    />
                    <SelectField
                      label={t('hotel.roomCostCurrency')}
                      value={p.costCurrency}
                      onChange={(e) => setPeriod(pi, 'costCurrency', e.target.value)}
                    >
                      {currencyOptions}
                    </SelectField>
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn--secondary" onClick={addPeriod}>
                <Msi name="add" size={16} />
                {t('hotel.addPricePeriod')}
              </button>
            </div>
            <div className="hp-room-form__full">
              <TextField
                label={t('hotel.roomTypeNotes')}
                value={draft?.notes ?? ''}
                onChange={(e) => setDraft((d) => (d ? { ...d, notes: e.target.value } : d))}
                placeholder={t('hotel.roomTypeNotesPlaceholder')}
                hint={t('common.optional')}
              />
            </div>
          </div>
          <div className="hp-room-form__footer">
            <button type="button" className="btn btn--secondary" onClick={() => setDraft(null)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn--primary">
              {t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title={t('hotelProfile.deleteRoomTitle')}
        message={t('hotelProfile.deleteRoomMessage')}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
