/**
 * WhatsApp link helpers shared by the reminder cron, the notification
 * serialization layer, and the state route.
 */

/** Digits-only phone with the country code applied (E.164-ish local form). */
export function normalizePhone(raw, countryCode) {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  // Strip leading "00" international prefix
  if (digits.startsWith('00')) digits = digits.slice(2);

  const code = countryCode ? countryCode.replace(/\D/g, '') : '';

  if (code) {
    // Already has country code → use as-is
    if (digits.startsWith(code)) return digits;
    // Leading zero (local format) → strip 0, prepend code
    if (digits.startsWith('0')) {
      return code + digits.slice(1);
    }
    // Local number without zero → prepend code
    return code + digits;
  }

  // No country code — just return digits as-is
  return digits;
}

export function buildWhatsAppLink(phone, countryCode, text) {
  const num = normalizePhone(phone, countryCode);
  if (!num) return null;
  const encoded = encodeURIComponent(text);
  return `https://api.whatsapp.com/send/?phone=${num}&text=${encoded}&type=phone_number&app_absent=0`;
}