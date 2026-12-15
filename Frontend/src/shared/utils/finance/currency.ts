import type { Currency, CurrencyCode } from '@/shared/types';

/**
 * Internal currency all fetched rates are relative to.
 * The free API (open.er-api.com) returns rates for any base currency,
 * but using USD as the internal pivot lets us derive arbitrary cross-rates.
 */
export const RATES_PIVOT: CurrencyCode = 'USD';

export const DEFAULT_CURRENCIES: Currency[] = [
  { code: 'EGP', symbol: 'EGP', name: 'Egyptian Pound', nameAr: 'جنيه مصري' },
  { code: 'SAR', symbol: 'SR', name: 'Saudi Riyal', nameAr: 'ريال سعودي' },
  { code: 'USD', symbol: '$', name: 'US Dollar', nameAr: 'دولار أمريكي' },
  { code: 'EUR', symbol: '€', name: 'Euro', nameAr: 'يورو' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', nameAr: 'درهم إماراتي' },
  { code: 'KWD', symbol: 'KD', name: 'Kuwaiti Dinar', nameAr: 'دينار كويتي' },
  { code: 'GBP', symbol: '£', name: 'British Pound', nameAr: 'جنيه إسترليني' },
  { code: 'QAR', symbol: 'QR', name: 'Qatari Riyal', nameAr: 'ريال قطري' },
  { code: 'BHD', symbol: 'BD', name: 'Bahraini Dinar', nameAr: 'دينار بحريني' },
  { code: 'OMR', symbol: 'OMR', name: 'Omani Rial', nameAr: 'ريال عماني' },
  { code: 'JOD', symbol: 'JD', name: 'Jordanian Dinar', nameAr: 'دينار أردني' },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', nameAr: 'ليرة تركية' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', nameAr: 'دولار كندي' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', nameAr: 'دولار أسترالي' },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', nameAr: 'دولار نيوزيلندي' },
  { code: 'CHF', symbol: 'Fr', name: 'Swiss Franc', nameAr: 'فرنك سويسري' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', nameAr: 'يوان صيني' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', nameAr: 'ين ياباني' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', nameAr: 'روبية هندية' },
  { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', nameAr: 'روبية باكستانية' },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', nameAr: 'تاكا بنغلاديشي' },
  { code: 'RUB', symbol: '₽', name: 'Russian Ruble', nameAr: 'روبل روسي' },
  { code: 'ILS', symbol: '₪', name: 'Arab Shekel', nameAr: 'شيكل عربي' },
  { code: 'IQD', symbol: 'ع.د', name: 'Iraqi Dinar', nameAr: 'دينار عراقي' },
  { code: 'LBP', symbol: 'ل.ل', name: 'Lebanese Pound', nameAr: 'ليرة لبنانية' },
  { code: 'SYP', symbol: 'ل.س', name: 'Syrian Pound', nameAr: 'ليرة سورية' },
  { code: 'YER', symbol: 'ر.ي', name: 'Yemeni Rial', nameAr: 'ريال يمني' },
  { code: 'SDG', symbol: 'ج.س', name: 'Sudanese Pound', nameAr: 'جنيه سوداني' },
  { code: 'LYD', symbol: 'ل.د', name: 'Libyan Dinar', nameAr: 'دينار ليبي' },
  { code: 'MAD', symbol: 'د.م.', name: 'Moroccan Dirham', nameAr: 'درهم مغربي' },
  { code: 'DZD', symbol: 'دج', name: 'Algerian Dinar', nameAr: 'دينار جزائري' },
  { code: 'TND', symbol: 'د.ت', name: 'Tunisian Dinar', nameAr: 'دينار تونسي' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', nameAr: 'نيرة نيجيرية' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', nameAr: 'راند جنوب أفريقي' },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', nameAr: 'شلن كيني' },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi', nameAr: 'سيدي غاني' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', nameAr: 'ريال برازيلي' },
  { code: 'MXN', symbol: 'Mex$', name: 'Mexican Peso', nameAr: 'بيزو مكسيكي' },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', nameAr: 'كرونة سويدية' },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', nameAr: 'كرونة نرويجية' },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', nameAr: 'كرونة دنماركية' },
  { code: 'PLN', symbol: 'zł', name: 'Polish Złoty', nameAr: 'زلوتي بولندي' },
  { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna', nameAr: 'كرونة تشيكية' },
  { code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint', nameAr: 'فورنت مجري' },
  { code: 'RON', symbol: 'lei', name: 'Romanian Leu', nameAr: 'ليو روماني' },
  { code: 'UAH', symbol: '₴', name: 'Ukrainian Hryvnia', nameAr: 'هريفنيا أوكرانية' },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', nameAr: 'دولار هونغ كونغ' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', nameAr: 'دولار سنغافوري' },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', nameAr: 'وون كوري جنوبي' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', nameAr: 'بات تايلندي' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', nameAr: 'رينغيت ماليزي' },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', nameAr: 'روبية إندونيسية' },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', nameAr: 'بيزو فلبيني' },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', nameAr: 'دونغ فيتنامي' },
  { code: 'GEL', symbol: '₾', name: 'Georgian Lari', nameAr: 'لاري جورجي' },
  { code: 'AZN', symbol: '₼', name: 'Azerbaijani Manat', nameAr: 'مانات أذربيجاني' },
  { code: 'KZT', symbol: '₸', name: 'Kazakhstani Tenge', nameAr: 'تينغ كازاخستاني' },
  { code: 'UZS', symbol: "so'm", name: 'Uzbekistani Som', nameAr: 'سوم أوزبكستاني' },
  { code: 'XOF', symbol: 'CFA', name: 'West African CFA Franc', nameAr: 'فرنك غرب أفريقي' },
  { code: 'XAF', symbol: 'FCFA', name: 'Central African CFA Franc', nameAr: 'فرنك وسط أفريقي' },
];

function normalizeCurrencyCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

function currencyText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

const DEFAULT_CURRENCY_CODES = new Set(DEFAULT_CURRENCIES.map((c) => c.code));

function normalizeCustomCurrency(value: unknown): Currency | null {
  if (typeof value === 'string') {
    const code = normalizeCurrencyCode(value);
    if (!code || DEFAULT_CURRENCY_CODES.has(code)) return null;
    return { code, symbol: code, name: code, isCustom: true };
  }
  if (!value || typeof value !== 'object') return null;

  const raw = value as Partial<Currency>;
  const code = normalizeCurrencyCode(raw.code);
  if (!code || DEFAULT_CURRENCY_CODES.has(code)) return null;

  const nameAr = currencyText(raw.nameAr);
  return {
    code,
    symbol: currencyText(raw.symbol) ?? code,
    name: currencyText(raw.name) ?? code,
    ...(nameAr ? { nameAr } : {}),
    isCustom: true,
  };
}

/**
 * Normalizes persisted custom-currency records: supports the legacy shape
 * (plain 3-letter code strings), drops malformed entries and built-in codes,
 * and keeps only the first record for each code.
 */
export function normalizeCustomCurrencies(value: unknown): Currency[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set(DEFAULT_CURRENCY_CODES);
  const out: Currency[] = [];
  for (const entry of value) {
    const currency = normalizeCustomCurrency(entry);
    if (!currency || seen.has(currency.code)) continue;
    seen.add(currency.code);
    out.push(currency);
  }
  return out;
}

/** Built-in currencies followed by normalized custom currencies, one per code. */
export function mergeCurrencies(custom: unknown): Currency[] {
  const seen = new Set<string>();
  const out: Currency[] = [];
  for (const currency of [...DEFAULT_CURRENCIES, ...normalizeCustomCurrencies(custom)]) {
    if (seen.has(currency.code)) continue;
    seen.add(currency.code);
    out.push(currency);
  }
  return out;
}

export type RateMap = Record<string, number>;

/**
 * Converts an amount between two currencies using rates that are
 * relative to the internal pivot (USD).
 *
 *   value_in_base = amount / rates[from] * rates[to]
 *
 * If either currency is missing a rate, `null` is returned so the caller
 * can render a placeholder instead of silently showing zero.
 */
export function convertAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: RateMap | null | undefined,
): number | null {
  if (!isFinite(amount) || !from || !to || !rates) return null;
  if (from === to) return amount;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (typeof fromRate !== 'number' || typeof toRate !== 'number') return null;
  if (!isFinite(fromRate) || !isFinite(toRate) || fromRate === 0) return null;
  return (amount / fromRate) * toRate;
}

export function hasRate(currency: CurrencyCode, rates: RateMap | null | undefined): boolean {
  return !!rates && typeof rates[currency] === 'number';
}
