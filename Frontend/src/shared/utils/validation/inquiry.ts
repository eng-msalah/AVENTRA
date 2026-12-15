import type { Inquiry, InquiryStatus, InquiryType } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { toNumber } from './primitives';

/* ------------------------------ Inquiries ------------------------------ */

/** Editable draft of one inquiry used by the inquiry form. */
export interface InquiryFormValues {
  /** Reference to the canonical Client document ('' when none selected). */
  clientId: string;
  clientName: string;
  clientDefaultCountryCode: string;
  clientNationality: string;
  inquiryType: InquiryType;
  /** Reference to the linked Hotel document ('' when not relevant). */
  hotelId: string;
  /** Display name of the hotel — set for custom/manual picks. */
  hotelName: string;
  /** True when the hotel is typed freely instead of picked from the list. */
  manualHotel: boolean;
  /** Reference to the room type within the linked Hotel ('' for custom). */
  roomTypeId: string;
  /** Display name of the selected room type (kept in sync by the picker). */
  roomType: string;
  desiredCheckIn: string;
  desiredCheckOut: string;
  numberOfGuests: string;
  numberOfRooms: string;
  amountPaid: string;
  hotelPaymentDate: string;
  notes: string;
  status: InquiryStatus;
  lostReason: string;
  assignedTo: string;
  /** Reference to the linked Employee document ('' for free-text names). */
  assignedToId: string;
  /** True when the assigned-to name is typed freely instead of picked. */
  manualAssignedTo: boolean;
}

export type InquiryFormErrors = Partial<Record<keyof InquiryFormValues, string>>;

export const emptyInquiryFormValues: InquiryFormValues = {
  clientId: '',
  clientName: '',
  clientDefaultCountryCode: '',
  clientNationality: '',
  inquiryType: 'hotel',
  hotelId: '',
  hotelName: '',
  manualHotel: false,
  roomTypeId: '',
  roomType: '',
  desiredCheckIn: '',
  desiredCheckOut: '',
  numberOfGuests: '',
  numberOfRooms: '',
  amountPaid: '',
  hotelPaymentDate: '',
  notes: '',
  status: 'new',
  lostReason: '',
  assignedTo: '',
  assignedToId: '',
  manualAssignedTo: false,
};

function inquiryInt(raw: string): number | undefined {
  const n = raw.trim() === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.floor(n) : undefined;
}

function parseAmount(raw: string): number | undefined {
  const n = toNumber(raw);
  return n !== null && n !== undefined && Number.isFinite(n) ? n : undefined;
}

export function inquiryToFormValues(inquiry: Inquiry): InquiryFormValues {
  return {
    clientId: inquiry.clientId ?? '',
    clientName: inquiry.clientName,
    clientDefaultCountryCode: inquiry.clientDefaultCountryCode ?? '',
    clientNationality: inquiry.clientNationality ?? '',
    inquiryType: inquiry.inquiryType,
    hotelId: inquiry.hotelId ?? '',
    hotelName: inquiry.hotelName ?? '',
    manualHotel: !inquiry.hotelId && !!inquiry.hotelName,
    roomTypeId: inquiry.roomTypeId ?? '',
    roomType: inquiry.roomType ?? '',
    desiredCheckIn: inquiry.desiredCheckIn ?? '',
    desiredCheckOut: inquiry.desiredCheckOut ?? '',
    numberOfGuests:
      inquiry.numberOfGuests != null ? String(inquiry.numberOfGuests) : '',
    numberOfRooms:
      inquiry.numberOfRooms != null ? String(inquiry.numberOfRooms) : '',
    amountPaid:
      inquiry.amountPaid != null ? String(inquiry.amountPaid) : '',
    hotelPaymentDate: inquiry.hotelPaymentDate ?? '',
    notes: inquiry.notes ?? '',
    status: inquiry.status,
    lostReason: inquiry.lostReason ?? '',
    assignedTo: inquiry.assignedTo ?? '',
    assignedToId: inquiry.assignedToId ?? '',
    manualAssignedTo: !inquiry.assignedToId,
  };
}

export function formValuesToInquiry(
  values: InquiryFormValues,
  existing: Inquiry | undefined,
  clientPhone: string,
): Inquiry {
  const now = new Date().toISOString();
  return {
    _id: existing?._id ?? generateObjectId(),
    clientId: values.clientId || undefined,
    clientName: values.clientName.trim(),
    clientPhone: clientPhone || undefined,
    clientDefaultCountryCode: values.clientDefaultCountryCode || undefined,
    clientNationality: values.clientNationality.trim() || undefined,
    inquiryType: values.inquiryType,
    hotelId: values.hotelId || undefined,
    hotelName: values.hotelName.trim() || undefined,
    roomTypeId: values.roomTypeId || undefined,
    roomType: values.roomTypeId === 'custom' ? values.roomType.trim() || undefined : undefined,
    desiredCheckIn: values.desiredCheckIn || undefined,
    desiredCheckOut: values.desiredCheckOut || undefined,
    numberOfGuests: inquiryInt(values.numberOfGuests),
    numberOfRooms: inquiryInt(values.numberOfRooms),
    amountPaid: parseAmount(values.amountPaid),
    hotelPaymentDate: values.hotelPaymentDate || undefined,
    notes: values.notes,
    status: values.status,
    lostReason:
      values.status === 'lost' && values.lostReason.trim() !== ''
        ? values.lostReason.trim()
        : undefined,
    assignedTo: values.assignedTo.trim(),
    assignedToId: values.assignedToId || undefined,
    converted: existing?.converted,
    archived: existing?.archived,
    createdAt: existing?.createdAt ?? now,
    updatedAt: existing ? now : undefined,
  };
}

export function validateInquiryForm(values: InquiryFormValues): InquiryFormErrors {
  const errors: InquiryFormErrors = {};
  if (!values.clientName.trim()) errors.clientName = 'validation.required';

  if (values.inquiryType === 'hotel') {
    if (values.manualHotel && !values.hotelName.trim()) {
      errors.hotelName = 'validation.required';
    }
    if (values.roomTypeId === 'custom' && !values.roomType.trim()) {
      errors.roomType = 'validation.required';
    }
  }

  if (
    values.desiredCheckIn &&
    values.desiredCheckOut &&
    values.desiredCheckOut < values.desiredCheckIn
  ) {
    errors.desiredCheckOut = 'validation.dateRangeInvalid';
  }

  if (values.status === 'lost' && !values.lostReason.trim()) {
    errors.lostReason = 'validation.required';
  }

  const guests = inquiryInt(values.numberOfGuests);
  if (values.numberOfGuests.trim() !== '' && (guests === undefined || guests < 1)) {
    errors.numberOfGuests = 'validation.minOne';
  }

  const rooms = inquiryInt(values.numberOfRooms);
  if (values.numberOfRooms.trim() !== '' && (rooms === undefined || rooms < 1)) {
    errors.numberOfRooms = 'validation.minOne';
  }

  const paid = toNumber(values.amountPaid);
  if (values.amountPaid.trim() !== '' && (paid === null || paid < 0)) {
    errors.amountPaid = 'validation.positiveNumber';
  }
  return errors;
}
