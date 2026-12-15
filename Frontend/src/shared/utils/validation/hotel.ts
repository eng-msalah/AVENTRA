import type { Hotel } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { emailError, phoneError, toNumber } from './primitives';

/* ------------------------------ Hotels ------------------------------ */

/** Editable draft of one hotel room type (costs are quoted per night). */
export interface RoomPricePeriodFormValues {
  id: string;
  startDate: string;
  endDate: string;
  cost: string;
  costCurrency: string;
}

export interface HotelRoomTypeFormValues {
  id: string;
  name: string;
  cost: string;
  costCurrency: string;
  pricingBasis: 'night' | 'person';
  mealPlan: string;
  maxOccupancy: string;
  notes: string;
  expiresAt: string;
  pricePeriods: RoomPricePeriodFormValues[];
}

export function emptyHotelRoomTypeFormValues(): HotelRoomTypeFormValues {
  return {
    id: generateObjectId(),
    name: '',
    cost: '',
    costCurrency: 'EGP',
    pricingBasis: 'night',
    mealPlan: '',
    maxOccupancy: '',
    notes: '',
    expiresAt: '',
    pricePeriods: [],
  };
}

export interface HotelFormValues {
  hotelName: string;
  city: string;
  phone: string;
  defaultCountryCode: string;
  contactPerson: string;
  roomTypes: HotelRoomTypeFormValues[];
  emails: { label: string; address: string }[];
  /** True when this hotel overrides the global default markup. */
  markupEnabled: boolean;
  markupMode: 'percentage' | 'fixed';
  markupValue: string;
  /** Already-uploaded photos (urls) with optional captions. */
  photos: { id: string; url: string; caption: string }[];
  notes: string;
  /** Contracted rates validity end (`YYYY-MM-DD`, inclusive). */
  expiresAt: string;
}

export type HotelFormErrors = Partial<
  Record<keyof HotelFormValues | `roomType_${number}` | `email_${number}`, string>
>;

export function emptyHotelFormValues(): HotelFormValues {
  return {
    hotelName: '',
    city: '',
    phone: '',
    defaultCountryCode: '',
    contactPerson: '',
    roomTypes: [emptyHotelRoomTypeFormValues()],
    emails: [],
    markupEnabled: false,
    markupMode: 'percentage',
    markupValue: '',
    photos: [],
    notes: '',
    expiresAt: '',
  };
}

export function hotelToFormValues(h: Hotel): HotelFormValues {
  return {
    hotelName: h.hotelName,
    city: h.city ?? '',
    phone: h.phone ?? '',
    defaultCountryCode: h.defaultCountryCode ?? '',
    contactPerson: h.contactPerson ?? '',
    roomTypes:
      (h.roomTypes ?? []).length > 0
        ? h.roomTypes.map((rt) => ({
            id: rt.id,
            name: rt.name,
            cost: String(rt.cost ?? 0),
            costCurrency: rt.costCurrency,
            pricingBasis: rt.pricingBasis ?? 'night',
            mealPlan: rt.mealPlan ?? '',
            maxOccupancy:
              typeof rt.maxOccupancy === 'number' ? String(rt.maxOccupancy) : '',
            notes: rt.notes ?? '',
            expiresAt: rt.expiresAt ?? '',
            pricePeriods: (rt.pricePeriods ?? []).map((p) => ({
              id: p.id,
              startDate: p.startDate ?? '',
              endDate: p.endDate ?? '',
              cost: String(p.cost ?? 0),
              costCurrency: p.costCurrency ?? '',
            })),
          }))
        : [emptyHotelRoomTypeFormValues()],
    emails: (h.emails ?? []).map((e) => ({
      label: e.label ?? '',
      address: e.address ?? '',
    })),
    markupEnabled: Boolean(h.markupOverride),
    markupMode: h.markupOverride?.mode ?? 'percentage',
    markupValue: h.markupOverride ? String(h.markupOverride.value) : '',
    photos: (h.photos ?? []).map((p) => ({
      id: p.id,
      url: p.url,
      caption: p.caption ?? '',
    })),
    notes: h.notes ?? '',
    expiresAt: h.expiresAt ?? '',
  };
}

export function validateHotelForm(values: HotelFormValues): HotelFormErrors {
  const errors: HotelFormErrors = {};
  if (!values.hotelName.trim()) errors.hotelName = 'validation.required';

  const phone = phoneError(values.phone);
  if (phone) errors.phone = phone;

  values.roomTypes.forEach((rt, idx) => {
    if (rt.name.trim() && !rt.cost.trim()) {
      errors[`roomType_${idx}`] = 'validation.costRequired';
    }
    rt.pricePeriods.forEach((p) => {
      if (p.startDate.trim() && p.endDate.trim() && p.startDate > p.endDate) {
        errors[`roomType_${idx}`] = 'validation.dateRangeInvalid';
      }
    });
  });

  values.emails.forEach((e, idx) => {
    const email = emailError(e.address);
    if (email) {
      errors[`email_${idx}` as keyof HotelFormErrors] = email;
    }
  });

  if (values.markupEnabled) {
    const v = toNumber(values.markupValue);
    if (v === null || isNaN(v) || v < 0) {
      errors.markupValue = 'validation.positiveNumber';
    }
  }

  return errors;
}

export function formValuesToHotel(
  values: HotelFormValues,
  existing: Hotel | undefined,
): Hotel {
  const now = new Date().toISOString();
  const roomTypes = values.roomTypes
    .filter((rt) => rt.name.trim() !== '')
    .map((rt) => ({
      id: rt.id || generateObjectId(),
      name: rt.name.trim(),
      cost: Number(rt.cost) || 0,
      costCurrency: rt.costCurrency || 'EGP',
      pricingBasis: rt.pricingBasis === 'person' ? ('person' as const) : ('night' as const),
      mealPlan: rt.mealPlan.trim() || undefined,
      maxOccupancy: Number(rt.maxOccupancy) > 0 ? Math.floor(Number(rt.maxOccupancy)) : undefined,
      notes: rt.notes.trim() || undefined,
      expiresAt: rt.expiresAt.trim() || undefined,
      pricePeriods: rt.pricePeriods
        .filter((p) => p.startDate.trim() !== '' && p.endDate.trim() !== '')
        .map((p) => ({
          id: p.id || generateObjectId(),
          startDate: p.startDate.trim(),
          endDate: p.endDate.trim(),
          cost: Number(p.cost) || 0,
          costCurrency: p.costCurrency.trim() || undefined,
        })),
    }));

  const markupEnabled = values.markupEnabled;
  const markupValue = Number(values.markupValue);
  const markupOverride =
    markupEnabled && Number.isFinite(markupValue) && markupValue >= 0
      ? { mode: values.markupMode, value: markupValue }
      : undefined;

  const base: Hotel = {
    _id: existing?._id ?? generateObjectId(),
    hotelName: values.hotelName.trim(),
    city: values.city.trim() || undefined,
    phone: values.phone.trim() || undefined,
    defaultCountryCode: values.defaultCountryCode || undefined,
    contactPerson: values.contactPerson.trim() || undefined,
    roomTypes,
    emails: values.emails
      .filter((e) => e.address.trim() !== '')
      .map((e) => ({
        label: e.label.trim(),
        address: e.address.trim(),
      })),
    markupOverride,
    photos: values.photos
      .filter((p) => p.url.trim() !== '')
      .map((p) => ({
        id: p.id || generateObjectId(),
        url: p.url.trim(),
        caption: p.caption.trim() || undefined,
      })),
    // Rate sheets are managed on the profile page; keep them untouched here.
    rateSheets: existing?.rateSheets ?? [],
    notes: values.notes.trim() || undefined,
    archived: existing?.archived,
    expiresAt: values.expiresAt.trim() || undefined,
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;
  return base;
}
