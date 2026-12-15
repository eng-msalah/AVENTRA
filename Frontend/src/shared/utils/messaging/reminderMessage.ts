import type { Language } from '@/shared/i18n/types';
import { localizeDigits } from '@/shared/utils/format';

const BRAND_EN = 'Silver Tours';
const BRAND_AR = 'سيلفر تورز';

/**
 * Default reminder body (EN/AR), rendered by `buildReminderMessage` and shipped
 * as the editable `reminder-default` template in `utils/whatsapp.ts`. Uses only
 * granular placeholders so the built-in message and the default template render
 * byte-identical until the template is edited in the dashboard.
 * Kept output-identical to `server/utils/reminderMessage.js`.
 */
export const REMINDER_DEFAULT_BODY: Record<string, string> = {
  en: `📌 *Arrival Reminder*

{clientName} is scheduled to check in at *{hotelName}* on *{checkInDate}* for *{nightsSummary}*.

📋 *Booking:* {bookingNumber}
🏨 *Hotel Reference:* {hotelRef}
🛏️ *Accommodation:* {roomsSummary}
👥 *Guests:* {guests}

💰 *Payment Status:* {dueAmount} outstanding from the total amount of {totalAmount}.

*Action Required:*
Please confirm the guest's arrival and follow up on the outstanding balance, if applicable.

— Silver Tours`,
  ar: `📌 *تذكير بالوصول*

{clientName} من المقرر وصوله إلى *{hotelName}* في *{checkInDate}* لإقامة *{nightsSummary}*.

📋 *الحجز:* {bookingNumber}
🏨 *مرجع الفندق:* {hotelRef}
🛏️ *الإقامة:* {roomsSummary}
👥 *الضيوف:* {guests}

💰 *حالة الدفع:* {dueAmount} متبقٍ من إجمالي المبلغ {totalAmount}.

*إجراء مطلوب:*
يرجى تأكيد وصول الضيف ومتابعة المبلغ المتبقي إن وجد.

— سيلفر تورز`,
};

const AR_FORMS = {
  room: ['غرفة', 'غرفتان', 'غرف'],
  guest: ['ضيف', 'ضيفان', 'ضيوف'],
  night: ['ليلة', 'ليلتان', 'ليالٍ'],
} as const;

function arabicWord(count: number, key: keyof typeof AR_FORMS): string {
  return count === 1 ? AR_FORMS[key][0] : count === 2 ? AR_FORMS[key][1] : AR_FORMS[key][2];
}

export interface ReminderSnap {
  clientName?: string | null;
  title?: string | null;
  hotelName?: string | null;
  checkIn?: string | null;
  bookingNumber?: string | null;
  booking?: {
    bookingNumber?: string | null;
    hotelName?: string | null;
    hotelBookingNo?: string | null;
    bookedBy?: string | null;
    checkIn?: string | null;
    checkOut?: string | null;
    rooms?: number | null;
    guests?: number | null;
    totalAmount?: number | null;
    totalCurrency?: string | null;
    amountPaid?: number | null;
  } | null;
}

function humanDate(ymd: string, lang: Language): string {
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  if (lang === 'ar') {
    return localizeDigits(
      d.toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      lang,
    );
  }
  const month = d.toLocaleDateString('en-US', { month: 'short' });
  return `${d.getDate()} ${month} ${d.getFullYear()}`;
}

function nightsBetween(checkIn: string, checkOut: string): number | null {
  const a = new Date(`${checkIn.slice(0, 10)}T00:00:00`);
  const b = new Date(`${checkOut.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  const nights = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  return nights > 0 ? nights : null;
}

function pluralize(
  count: unknown,
  lang: Language,
  en: [string, string],
  key: keyof typeof AR_FORMS,
): string {
  const n = Number(count);
  if (!n || n <= 0) return '';
  if (lang === 'ar') {
    if (n === 2) return arabicWord(n, key);
    return `${localizeDigits(n, lang)} ${arabicWord(n, key)}`;
  }
  return `${localizeDigits(n, lang)} ${n === 1 ? en[0] : en[1]}`;
}

function fmtMoney(amount: unknown, currency: string, lang: Language): string | null {
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  const num = Number(n.toFixed(2)).toLocaleString('en-US', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const localized = localizeDigits(num, lang);
  return currency ? `${localized} ${currency}` : `${localized}`;
}

function agentName(bookedBy: string | null | undefined): string {
  const raw = String(bookedBy ?? '').trim();
  if (!raw || /silver\s*tours/i.test(raw)) return BRAND_EN;
  return raw;
}

function paymentPhrase(
  totalAmount: unknown,
  amountPaid: unknown,
  currency: string,
  lang: Language,
): string {
  const total = fmtMoney(totalAmount, currency, lang);
  if (!total) return '';
  const paidNum = Number(amountPaid);
  const hasPaid = Number.isFinite(paidNum);
  const hasTotal = Number.isFinite(Number(totalAmount));
  const remaining = hasTotal && hasPaid ? Math.max(0, Number(totalAmount) - paidNum) : null;
  const remTxt = remaining !== null ? fmtMoney(remaining, currency, lang) : null;
  const paidTxt = hasPaid ? fmtMoney(paidNum, currency, lang) : null;

  if (lang === 'ar') {
    if (remaining !== null && remaining > 0 && paidTxt && paidNum > 0) {
      return `💰 الدفع: تم تحصيل ${paidTxt} — المتبقي ${remTxt} من أصل ${total}.`;
    }
    if (remaining !== null && remaining > 0) {
      return `💰 الدفع: المتبقي ${remTxt} من أصل ${total}.`;
    }
    return `💰 الدفع: تم سداد المبلغ بالكامل (${total}).`;
  }

  if (remaining !== null && remaining > 0 && paidTxt && paidNum > 0) {
    return `💰 Payment: ${paidTxt} collected — ${remTxt} outstanding (of a ${total} total).`;
  }
  if (remaining !== null && remaining > 0) {
    return `💰 Payment: ${remTxt} outstanding (of a ${total} total).`;
  }
  return `💰 Payment: Received in full — ${total}.`;
}

interface ReminderData {
  client: string;
  hotel: string;
  checkIn: string;
  ref: string;
  hotelRef: string;
  bookedBy: string;
  rooms: number | null | undefined;
  guests: number | null | undefined;
  checkOut: string;
  totalAmount: number | null;
  amountPaid: number | null;
  currency: string;
}

function resolveData(snap: ReminderSnap): ReminderData {
  const b = snap.booking ?? {};
  return {
    client: String(snap.clientName || snap.title || '').trim(),
    hotel: String(snap.hotelName || b.hotelName || '').trim(),
    checkIn: String(snap.checkIn || b.checkIn || '').trim(),
    ref: String(snap.bookingNumber || b.bookingNumber || '').trim(),
    hotelRef: String(b.hotelBookingNo || '').trim(),
    bookedBy: String(b.bookedBy || '').trim(),
    rooms: b.rooms,
    guests: b.guests,
    checkOut: String(b.checkOut || '').trim(),
    totalAmount: Number.isFinite(Number(b.totalAmount)) ? Number(b.totalAmount) : null,
    amountPaid: Number.isFinite(Number(b.amountPaid)) ? Number(b.amountPaid) : null,
    currency: String(b.totalCurrency || '').trim(),
  };
}

/**
 * Resolve every fragment the reminder text can reference. Granular values
 * (`clientName`, `checkInDate`, `rooms`, `totalAmount`, …) are localized per
 * language; rich fragments (`headline`, `details`, `paymentSummary`,
 * `roomsSummary`, `signature`, …) carry the pre-composed sentences the default
 * template is built from. Unknown/missing values resolve to ''.
 */
export function buildReminderParts(
  snap: ReminderSnap,
  lang: Language = 'en',
): Record<string, string> {
  const d = resolveData(snap);
  const ar = lang === 'ar';
  const date = humanDate(d.checkIn, lang);
  const nights = nightsBetween(d.checkIn, d.checkOut);
  const client = d.client || (ar ? 'الضيف' : 'the guest');

  const nightsPhrase = nights
    ? ar
      ? `، وتستمر ${nights === 2 ? 'ليلتان' : `${localizeDigits(nights, lang)} ${arabicWord(nights, 'night')}`}`
      : ` and runs for ${nights} night${nights === 1 ? '' : 's'}`
    : '';

  let headline: string;
  if (d.hotel && d.checkIn) {
    headline = ar
      ? `📌 تذكير — موعد وصول الضيف ${client} إلى ${d.hotel} يوم ${date}${nightsPhrase}.`
      : `📌 Reminder — ${client} checks in at ${d.hotel} on ${date}${nightsPhrase}.`;
  } else if (d.hotel) {
    headline = ar
      ? `📌 تذكير — ${client} سيصل إلى ${d.hotel}${nightsPhrase}.`
      : `📌 Reminder — ${client} arrives at ${d.hotel}${nightsPhrase}.`;
  } else if (d.checkIn) {
    headline = ar
      ? `📌 تذكير — موعد وصول ${client} يوم ${date}${nightsPhrase}.`
      : `📌 Reminder — ${client} has check-in on ${date}${nightsPhrase}.`;
  } else {
    headline = ar
      ? `📌 تذكير — بخصوص وصول ${client}.`
      : `📌 Check-in reminder — ${client}.`;
  }

  const roomTxt = pluralize(d.rooms, lang, ['room', 'rooms'], 'room');
  const guestTxt = pluralize(d.guests, lang, ['guest', 'guests'], 'guest');
  const nightsTxt = nights
    ? pluralize(nights, lang, ['night', 'nights'], 'night')
    : '';

  const detailsLines: string[] = [];
  if (d.ref) detailsLines.push(ar ? `📋 الحجز: ${d.ref}` : `📋 Booking: ${d.ref}`);
  if (d.hotelRef) detailsLines.push(ar ? `🏨 مرجع الفندق: ${d.hotelRef}` : `🏨 Hotel ref: ${d.hotelRef}`);
  if (roomTxt) detailsLines.push(`🛏 ${roomTxt}`);
  if (guestTxt) detailsLines.push(`👥 ${guestTxt}`);

  const pay = paymentPhrase(d.totalAmount, d.amountPaid, d.currency, lang);

  const closing = ar
    ? 'من فضلك تأكد من موعد وصول الضيف، وتابع المبلغ المتبقي إن وجد.'
    : 'Please confirm arrival with the guest and follow up on the outstanding balance if any.';

  const agent = agentName(d.bookedBy);
  const signature = ar
    ? `— ${agent === BRAND_EN ? BRAND_AR : agent}${agent === BRAND_EN ? '' : ` · ${BRAND_AR}`}`
    : `— ${agent}${agent === BRAND_EN ? '' : ` · ${BRAND_EN}`}`;

  const nRooms = Number(d.rooms);
  const nGuests = Number(d.guests);
  const remaining =
    d.totalAmount !== null && Number.isFinite(Number(d.amountPaid))
      ? Math.max(0, d.totalAmount - Number(d.amountPaid))
      : null;

  return {
    clientName: client,
    hotelName: d.hotel,
    checkInDate: date,
    bookingNumber: d.ref,
    hotelRef: d.hotelRef,
    rooms: nRooms > 0 ? localizeDigits(nRooms, lang) : '',
    guests: nGuests > 0 ? localizeDigits(nGuests, lang) : '',
    nights: nights ? localizeDigits(nights, lang) : '',
    roomsSummary: roomTxt,
    guestsSummary: guestTxt,
    nightsSummary: nightsTxt,
    totalAmount: fmtMoney(d.totalAmount, d.currency, lang) || '',
    paidAmount: Number.isFinite(Number(d.amountPaid))
      ? fmtMoney(d.amountPaid, d.currency, lang) || ''
      : '',
    dueAmount: remaining !== null ? fmtMoney(remaining, d.currency, lang) || '' : '',
    currency: d.currency,
    headline,
    details: detailsLines.join('\n'),
    paymentSummary: pay,
    agent,
    closing,
    signature,
  };
}

/**
 * Full staff-facing WhatsApp check-in reminder in `lang` — flags the guest's
 * arrival, booking details, and payment status for the bell operator (the
 * booked-by employee or the agency), never the guest. Bold markdown labels,
 * emoji-marked, with human-readable dates, localized numbers, and the fixed
 * Silver Tours signature. Interpolates the default body so it stays
 * byte-identical to the shipped `reminder-default` template.
 * Kept output-identical to `server/utils/reminderMessage.js`.
 */
export function buildReminderMessage(snap: ReminderSnap, lang: Language = 'en'): string {
  const parts = buildReminderParts(snap, lang);
  const body = lang === 'ar' ? REMINDER_DEFAULT_BODY.ar : REMINDER_DEFAULT_BODY.en;
  return body
    .replace(/\{(\w+)\}/g, (_, key: string) => parts[key] ?? '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Interpolate an editable reminder template for a snap. Returns '' when the
 * input is empty or the payload produces no content. Missing/unknown
 * placeholders are replaced with '' and fully-blank blocks are stripped —
 * mirroring `server/utils/reminderTemplate.js`.
 */
export function buildReminderFromTemplate(
  templateText: string,
  snap: ReminderSnap,
  lang: Language = 'en',
): string {
  if (!templateText) return '';
  const parts = buildReminderParts(snap, lang);
  const filled = templateText.replace(/\{(\w+)\}/g, (_, key: string) => parts[key] ?? '');
  return filled
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Compose the reminder through the company's editable template (the first
 * `kind: 'reminder'` template in the store), falling back to the built-in
 * default — parity with the server producers.
 */
export function buildReminderWithTemplates(
  templates: readonly { kind?: string; message?: string; messageAr?: string }[],
  snap: ReminderSnap,
  lang: Language = 'en',
): string {
  const tpl = templates.find((t) => t?.kind === 'reminder');
  const text = tpl && (lang === 'ar' ? tpl.messageAr || tpl.message : tpl.message);
  const built = text ? buildReminderFromTemplate(text, snap, lang) : '';
  return built || buildReminderMessage(snap, lang);
}

/** Build a ReminderSnap from a full Booking record (row/detail reminder buttons). */
export function reminderSnapFromBooking(booking: {
  clientName?: string | null;
  hotelName?: string | null;
  checkIn?: string | null;
  bookingNumber?: string | null;
  hotelBookingNo?: string | null;
  bookedBy?: string | null;
  checkOut?: string | null;
  rooms?: number | null;
  guests?: number | null;
  totalAmount?: number | null;
  totalCurrency?: string | null;
  amountPaid?: number | null;
}): ReminderSnap {
  return {
    clientName: booking.clientName ?? null,
    hotelName: booking.hotelName ?? null,
    checkIn: booking.checkIn ?? null,
    bookingNumber: booking.bookingNumber ?? null,
    booking: {
      bookingNumber: booking.bookingNumber ?? null,
      hotelName: booking.hotelName ?? null,
      hotelBookingNo: booking.hotelBookingNo ?? null,
      bookedBy: booking.bookedBy ?? null,
      checkIn: booking.checkIn ?? null,
      checkOut: booking.checkOut ?? null,
      rooms: booking.rooms ?? null,
      guests: booking.guests ?? null,
      totalAmount: booking.totalAmount ?? null,
      totalCurrency: booking.totalCurrency ?? null,
      amountPaid: booking.amountPaid ?? null,
    },
  };
}

/**
 * Compact emoji-marked staff-facing summary line (hotel · date · guests ·
 * nights) in `lang` — used for the bell preview and the pushed notification
 * body so the emoji section markers show on every visible surface.
 */
export function buildReminderSummary(snap: ReminderSnap, lang: Language = 'en'): string {
  const d = resolveData(snap);
  const ar = lang === 'ar';
  const date = humanDate(d.checkIn, lang);
  const nights = nightsBetween(d.checkIn, d.checkOut);

  const parts: string[] = [];
  if (d.hotel) parts.push(`🏨 ${d.hotel}`);
  if (date) parts.push(`📅 ${date}`);
  if (d.guests) {
    const gn = Number(d.guests);
    parts.push(
      ar
        ? `👥 ${gn === 2 ? 'ضيفان' : `${localizeDigits(gn, lang)} ${arabicWord(gn, 'guest')}`}`
        : `👥 ${gn === 1 ? '1 guest' : `${gn} guests`}`,
    );
  }
  if (nights) {
    parts.push(
      ar
        ? `🌙 ${nights === 2 ? 'ليلتان' : `${localizeDigits(nights, lang)} ${arabicWord(nights, 'night')}`}`
        : `🌙 ${nights} night${nights === 1 ? '' : 's'}`,
    );
  }
  return parts.join(' · ');
}