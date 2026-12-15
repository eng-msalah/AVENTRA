import type { Currency, CurrencyCode } from '@/shared/types';
import type { Language } from '@/shared/i18n/types';

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Swaps Western digits for Arabic-Indic (٠–٩) when lang is 'ar'. */
export function localizeDigits(value: string | number, lang: Language): string {
  const s = String(value);
  if (lang !== 'ar') return s;
  return s.replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}

export function round2(n: number): number {
  if (!isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatNumber(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(n);
}

export function currencySymbol(code: CurrencyCode, currencies: Currency[]): string {
  const found = currencies.find((c) => c.code === code);
  return found ? found.symbol : code;
}

export function formatMoney(
  amount: number | null | undefined,
  code: CurrencyCode,
  currencies: Currency[],
): string {
  if (amount === null || amount === undefined || !isFinite(amount)) return '—';
  return `${currencySymbol(code, currencies)} ${formatNumber(amount)}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDate(iso)} ${hh}:${mm}`;
}

export function monthLabel(ym: string, lang: 'ar' | 'en'): string {
  const d = new Date(`${ym}-01T00:00:00`);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    year: '2-digit',
  });
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
