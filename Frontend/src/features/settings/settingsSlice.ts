import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AgencyInfo, Currency, CurrencyCode, HotelMarkup } from '@/shared/types';
import { DEFAULT_LANGUAGE, type Language } from '@/shared/i18n';
import { normalizeCustomCurrencies } from '@/shared/utils/finance/currency';

/** Minimum enforced wait between bulk WhatsApp messages. */
export const MIN_WHATSAPP_DELAY = 5;

export const DEFAULT_HOTEL_MARKUP: HotelMarkup = {
  mode: 'percentage',
  value: 20,
};

export interface SettingsState {
  baseCurrency: CurrencyCode;
  lang: Language;
  customCurrencies: Currency[];
  agency: AgencyInfo;
  /** Default country calling code used when a client phone lacks one. */
  defaultCountryCode: string;
  /** Seconds to wait between messages in the bulk WhatsApp step-through sender. */
  whatsappDelaySeconds: number;
  /** Editable Terms & Conditions printed at the bottom of the booking invoice. */
  termsAndConditions: { ar: string; en: string };
  /** Global default hotel markup applied when a hotel has no override. */
  hotelMarkup: HotelMarkup;
  /** One-time marker: legacy 'EGP' base (old shipped default) was flipped to 'USD'. */
  usdBaseMigrated?: boolean;
}

const DEFAULT_TERMS_AR = [
  '1. تعتبر هذه الفاتورة وثيقة تعاقدية ملزمة بين العميل والوكالة.',
  '2. يرجى الاحتفاظ برقم الحجز (Booking Number) للاستعلام والمتابعة.',
  '3. يتم تأكيد الحجز بعد سداد المبلغ المطلوب أو جزء منه وفق الاتفاق.',
  '4. تُطبق رسوم الإلغاء وفق سياسة الفندق السارية وقت الحجز.',
  '5. يجب إبلاغ الوكالة بأي إلغاء أو تعديل كتابياً أو هاتفياً قبل موعد الوصول.',
  '6. في حالة عدم الحضور (No Show) قد تُحتسب تكلفة الليلة الأولى كاملة.',
  '7. الوصول المبكر أو المغادرة المتأخرة يخضعان لتوافر الغرف ورسوم إضافية.',
  '8. جميع الأسعار بالعملة الموضحة في هذه الفاتورة وقد تتغير وفق سعر الصرف اليومي عند الدفع.',
  '9. الوكالة غير مسؤولة عن التأخير الناتج عن شركات الطيران أو إجراءات المطار أو الظروف الجوية.',
  '10. تُحل أي نزاعات وفقاً للقوانين السارية، وتُعد هذه الفاتورة إقراراً من العميل بقبوله لهذه الشروط.',
].join('\n');

const DEFAULT_TERMS_EN = [
  '1. This invoice is a binding contractual document between the client and the agency.',
  '2. Please keep the Booking Number for any inquiries or follow-ups.',
  '3. The booking is confirmed once the required amount, or an agreed part of it, is paid.',
  '4. Cancellation fees apply according to the hotel policy in effect at the time of booking.',
  '5. Any cancellation or modification must be communicated to the agency in writing or by phone before arrival.',
  '6. In case of no-show, the first night may be charged in full.',
  '7. Early check-in or late check-out is subject to room availability and extra charges.',
  '8. All prices are in the currency shown on this invoice and may vary according to the daily exchange rate at the time of payment.',
  '9. The agency is not liable for delays caused by airlines, airport procedures, or weather conditions.',
  '10. Any disputes shall be resolved in accordance with applicable laws, and this invoice serves as the client\'s acceptance of these terms.',
].join('\n');

const DEFAULT_SETTINGS: SettingsState = {
  // Main (base) currency of the agency — amounts are aggregated in it.
  baseCurrency: 'USD',
  lang: DEFAULT_LANGUAGE,
  customCurrencies: [],
  agency: {
    name: 'Silver Tours',
    logoText: 'ST',
  },
  defaultCountryCode: '+20',
  whatsappDelaySeconds: 10,
  termsAndConditions: { ar: DEFAULT_TERMS_AR, en: DEFAULT_TERMS_EN },
  hotelMarkup: { ...DEFAULT_HOTEL_MARKUP },
  /**
   * One-time migration marker. Installs created while the shipped default was
   * 'EGP' still carry that value in localStorage and in the cloud snapshot;
   * `mergeSettings` flips it to the new 'USD' default exactly once, then
   * respects any explicit base-currency choice forever after.
   */
  usdBaseMigrated: true,
};

function sanitizeHotelMarkup(persisted: HotelMarkup | undefined): HotelMarkup {
  if (
    !persisted ||
    typeof persisted !== 'object' ||
    (persisted.mode !== 'percentage' && persisted.mode !== 'fixed')
  ) {
    return { ...DEFAULT_HOTEL_MARKUP };
  }
  return {
    mode: persisted.mode,
    value:
      typeof persisted.value === 'number' && Number.isFinite(persisted.value)
        ? persisted.value
        : DEFAULT_HOTEL_MARKUP.value,
  };
}

function clampDelay(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_SETTINGS.whatsappDelaySeconds;
  return Math.max(MIN_WHATSAPP_DELAY, Math.round(seconds));
}

function sanitizeTerms(
  persisted: { ar?: unknown; en?: unknown } | undefined,
): { ar: string; en: string } {
  const ar = typeof persisted?.ar === 'string' ? persisted.ar : '';
  const en = typeof persisted?.en === 'string' ? persisted.en : '';
  // Blobs without a single Latin/Arabic letter lost their text to legacy
  // encoding damage ('??? ???'); restore the shipped defaults instead.
  const readable = (value: string) => /[A-Za-z\u0600-\u06FF]/.test(value);
  return {
    ar: readable(ar) ? ar : DEFAULT_TERMS_AR,
    en: readable(en) ? en : DEFAULT_TERMS_EN,
  };
}

function mergeSettings(persisted: SettingsState | null): SettingsState {
  if (!persisted) return DEFAULT_SETTINGS;
  let baseCurrency = persisted.baseCurrency || DEFAULT_SETTINGS.baseCurrency;
  // One-time flip of the legacy shipped default ('EGP') to the new main
  // currency ('USD'). Runs only while `usdBaseMigrated` is unset — afterwards
  // an explicit EGP choice made in Settings is always respected.
  if (baseCurrency === 'EGP' && persisted.usdBaseMigrated !== true) {
    baseCurrency = 'USD';
  }
  // Prefer agency.defaultCountryCode (written by SettingsAgencyPage) over
  // root defaultCountryCode so both WhatsApp and the agency page agree.
  const mergedAgency = {
    ...DEFAULT_SETTINGS.agency,
    ...(persisted.agency ?? {}),
  };
  const defaultCountryCode =
    mergedAgency.defaultCountryCode ||
    persisted.defaultCountryCode ||
    DEFAULT_SETTINGS.defaultCountryCode;
  return {
    baseCurrency,
    lang: persisted.lang === 'en' ? 'en' : 'ar',
    customCurrencies: normalizeCustomCurrencies(persisted.customCurrencies),
    agency: mergedAgency,
    defaultCountryCode,
    whatsappDelaySeconds: clampDelay(
      persisted.whatsappDelaySeconds ?? DEFAULT_SETTINGS.whatsappDelaySeconds,
    ),
    termsAndConditions: sanitizeTerms(persisted.termsAndConditions),
    hotelMarkup: sanitizeHotelMarkup(persisted.hotelMarkup),
    // Mark migrated so this only ever runs once per install/cloud snapshot.
    usdBaseMigrated: true,
  };
}

export const settingsSlice = createSlice({
  name: 'settings',
  // ARCH-004: initialState is pure (`mergeSettings(null)` → DEFAULT_SETTINGS).
  // Persisted settings are hydrated at boot via `hydrateSettings`.
  initialState: mergeSettings(null),
  reducers: {
    setBaseCurrency(state, action: PayloadAction<CurrencyCode>) {
      state.baseCurrency = action.payload;
    },
    setLanguage(state, action: PayloadAction<Language>) {
      state.lang = action.payload;
    },
    setAgencyInfo(state, action: PayloadAction<Partial<AgencyInfo>>) {
      state.agency = { ...state.agency, ...action.payload };
      // Keep root-level defaultCountryCode in sync so WhatsApp settings
      // (which reads from state.defaultCountryCode) sees the same value.
      if (action.payload.defaultCountryCode !== undefined) {
        state.defaultCountryCode = action.payload.defaultCountryCode;
      }
    },
    addCustomCurrency(state, action: PayloadAction<Currency>) {
      const [currency] = normalizeCustomCurrencies([action.payload]);
      if (!currency) return;
      const exists = state.customCurrencies.some((c) => c.code === currency.code);
      if (exists) return;
      state.customCurrencies.push(currency);
    },
    removeCustomCurrency(state, action: PayloadAction<CurrencyCode>) {
      state.customCurrencies = state.customCurrencies.filter(
        (c) => c.code !== action.payload,
      );
    },
    setDefaultCountryCode(state, action: PayloadAction<string>) {
      state.defaultCountryCode = action.payload;
    },
    setWhatsAppDelaySeconds(state, action: PayloadAction<number>) {
      state.whatsappDelaySeconds = clampDelay(action.payload);
    },
    setTermsAndConditions(
      state,
      action: PayloadAction<{ ar: string; en: string }>,
    ) {
      const merged = sanitizeTerms(action.payload);
      state.termsAndConditions = {
        ar: merged.ar || state.termsAndConditions.ar,
        en: merged.en || state.termsAndConditions.en,
      };
    },
    setHotelMarkup(state, action: PayloadAction<HotelMarkup>) {
      state.hotelMarkup = sanitizeHotelMarkup(action.payload);
    },
    hydrateSettings(state, action: PayloadAction<SettingsState>) {
      const merged = mergeSettings(action.payload);
      state.baseCurrency = merged.baseCurrency;
      state.lang = merged.lang;
      state.customCurrencies = merged.customCurrencies;
      state.agency = merged.agency;
      state.defaultCountryCode = merged.defaultCountryCode;
      state.whatsappDelaySeconds = merged.whatsappDelaySeconds;
      state.termsAndConditions = merged.termsAndConditions;
      state.hotelMarkup = merged.hotelMarkup;
      state.usdBaseMigrated = true;
    },
    /**
     * Reconciles the local agency brand with the company identity attached to
     * the session (server Company doc, shipped in the login response). Without
     * this, signing into a different agency on the same device keeps showing
     * the previous tenant's name/logo from the persisted local snapshot until
     * the cloud hydration (or never, if the snapshot is absent). Only the brand
     * fields are touched — other local agency extras (phone, address, terms)
     * are kept.
     */
    applySessionCompany(
      state,
      action: PayloadAction<{ name?: string; logoText?: string; logoUrl?: string }>,
    ) {
      const company = action.payload;
      if (company.name?.trim()) state.agency.name = company.name.trim();
      if (company.logoText?.trim()) state.agency.logoText = company.logoText.trim();
      if (company.logoUrl !== undefined) state.agency.logoUrl = String(company.logoUrl).trim();
    },
  },
});

export const {
  setBaseCurrency,
  setLanguage,
  setAgencyInfo,
  addCustomCurrency,
  removeCustomCurrency,
  setDefaultCountryCode,
  setWhatsAppDelaySeconds,
  setTermsAndConditions,
  setHotelMarkup,
  hydrateSettings,
  applySessionCompany,
} = settingsSlice.actions;

export default settingsSlice.reducer;
