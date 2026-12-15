import type { BookingFormValues } from '@/shared/utils/validation';

export type StringFieldOf<T> = {
  [K in keyof T]: T[K] extends string ? K : never;
}[keyof T];

/** Writes one string-valued field and clears its validation error. */
export type SetBookingFormValue = <K extends StringFieldOf<BookingFormValues>>(
  key: K,
  value: string,
) => void;
