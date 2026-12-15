import type { FlightFormValues } from '@/shared/utils/validation';

export type SetField = <K extends keyof FlightFormValues>(key: K, value: string) => void;

export type AutoFillField =
  | 'clientName'
  | 'clientDefaultCountryCode'
  | 'clientId'
  | 'departureDate';

export type PreviewsReady = boolean | string;
