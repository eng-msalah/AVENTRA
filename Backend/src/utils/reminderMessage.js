/**
 * Compose the WhatsApp check-in reminder text sent from the notification bell.
 *
 * The message is addressed to the STAFF member (the booked-by employee or the
 * agency) whose phone the bell's WhatsApp button targets — never to the guest.
 * It flags that a client is checking in, lists the booking details, and states
 * the payment status so the agent can confirm arrival and collect any
 * outstanding balance. English or Arabic is produced (the caller decides the
 * language), with bold markdown labels, emoji section markers, human-readable
 * dates and a fixed Silver Tours signature. The body is defined by
 * `REMINDER_DEFAULT_BODY` (shared with the notification reminder-template service), built
 * purely from granular placeholders.
 * Notifications pre-build their WhatsApp link server-side on the English body
 * as a safe default; the web client re-composes the link in the user's active
 * UI language, so this builder must stay in sync with the frontend
 * reminder-message builder.
 */

const BRAND_EN = 'Silver Tours';
const BRAND_AR = 'سيلفر تورز';

/**
 * Default reminder body (EN/AR), rendered `buildReminderMessage` and shipped as
 * the editable `kind: 'reminder'` template. Uses only granular placeholders so
 * the built-in message and the dashboard's default template render
 * byte-identical until the template is edited.
 */
export const REMINDER_DEFAULT_BODY = {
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

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

const AR_FORMS = {
  room: ['غرفة', 'غرفتان', 'غرف'],
  guest: ['ضيف', 'ضيفان', 'ضيوف'],
  night: ['ليلة', 'ليلتان', 'ليالٍ'],
};

function arabicWord(count, key) {
  const n = Number(count);
  return n === 1 ? AR_FORMS[key][0] : n === 2 ? AR_FORMS[key][1] : AR_FORMS[key][2];
}

function localizeDigits(value, lang) {
  if (lang !== 'ar') return String(value);
  return String(value).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}

function humanDate(ymd, lang) {
  if (!ymd) return '';
  const d = new Date(`${String(ymd).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(ymd);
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

function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return null;
  const a = new Date(`${String(checkIn).slice(0, 10)}T00:00:00`);
  const b = new Date(`${String(checkOut).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  const nights = Math.round((b - a) / 86_400_000);
  return nights > 0 ? nights : null;
}

function pluralize(count, lang, en, key) {
  const n = Number(count);
  if (!n || n <= 0) return '';
  if (lang === 'ar') {
    if (n === 2) return arabicWord(n, key);
    return `${localizeDigits(n, lang)} ${arabicWord(n, key)}`;
  }
  return `${localizeDigits(n, lang)} ${n === 1 ? en[0] : en[1]}`;
}

function fmtMoney(amount, currency, lang) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  const num = Number(n.toFixed(2)).toLocaleString('en-US', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const localized = localizeDigits(num, lang);
  return currency ? `${localized} ${currency}` : `${localized}`;
}

/** Signature agent: the booking's booked-by name, de-duplicated vs the brand. */
function agentName(bookedBy) {
  const raw = String(bookedBy || '').trim();
  if (!raw || /silver\s*tours/i.test(raw)) return BRAND_EN;
  return raw;
}

/** How the outstanding balance is phrased in plain language. */
function paymentPhrase(totalAmount, amountPaid, currency, lang) {
  const total = fmtMoney(totalAmount, currency, lang);
  if (!total) return '';
  const paidNum = Number(amountPaid);
  const hasPaid = Number.isFinite(paidNum);
  const hasTotal = Number.isFinite(Number(totalAmount));
  const remaining =
    hasTotal && hasPaid ? Math.max(0, Number(totalAmount) - paidNum) : null;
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

/** Fields the natural message pulls from live/populated booking data. */
function resolveBooking(snap, booking) {
  const b = booking || {};
  return {
    client: String(snap?.clientName || booking?.clientName || snap?.title || '').trim(),
    hotel: String(snap?.hotelName || b.hotelName || '').trim(),
    checkIn: String(snap?.checkIn || b.checkIn || '').trim(),
    ref: String(snap?.bookingNumber || b.bookingNumber || '').trim(),
    hotelRef: String(b.hotelBookingNo || '').trim(),
    bookedBy: String(b.bookedBy || '').trim(),
    rooms: b.rooms,
    guests: b.guests,
    checkOut: String(b.checkOut || '').trim(),
    totalAmount: Number.isFinite(Number(b.totalAmount)) ? Number(b.totalAmount) : null,
    amountPaid: Number.isFinite(Number(b.amountPaid)) ? Number(b.amountPaid) : null,
    currency: String(b.totalCurrency || b.currency || '').trim(),
  };
}

/**
 * Resolve every fragment the reminder text can reference. Granular values
 * (`clientName`, `checkInDate`, `rooms`, `totalAmount`, …) are localized per
 * language; rich fragments (`headline`, `details`, `paymentSummary`,
 * `roomsSummary`, `signature`, …) carry the pre-composed sentences the default
 * template is built from. Unknown/missing values resolve to ''.
 */
export function buildReminderParts(snap, booking, lang = 'en') {
  const d = resolveBooking(snap, booking);
  const ar = lang === 'ar';
  const date = humanDate(d.checkIn, lang);
  const nights = nightsBetween(d.checkIn, d.checkOut);
  const client = d.client || (ar ? 'الضيف' : 'the guest');

  const nightsPhrase = nights
    ? ar
      ? `، وتستمر ${nights === 2 ? 'ليلتان' : `${localizeDigits(nights, lang)} ${arabicWord(nights, 'night')}`}`
      : ` and runs for ${nights} night${nights === 1 ? '' : 's'}`
    : '';

  let headline;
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

  const details = [];
  if (d.ref) details.push(ar ? `📋 الحجز: ${d.ref}` : `📋 Booking: ${d.ref}`);
  if (d.hotelRef) details.push(ar ? `🏨 مرجع الفندق: ${d.hotelRef}` : `🏨 Hotel ref: ${d.hotelRef}`);
  if (roomTxt) details.push(`🛏 ${roomTxt}`);
  if (guestTxt) details.push(`👥 ${guestTxt}`);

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
    Number.isFinite(d.totalAmount) && Number.isFinite(Number(d.amountPaid))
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
    details: details.join('\n'),
    paymentSummary: pay,
    agent,
    closing,
    signature,
  };
}

/**
 * Full staff-facing WhatsApp check-in reminder in `lang` ('en' | 'ar').
 * Interpolates the default reminder body (granular placeholders) so the
 * built-in message stays byte-identical to the shipped default template, with
 * fully-blank blocks stripped like the editable-template path.
 */
export function buildReminderMessage(snap, booking, lang = 'en') {
  const parts = buildReminderParts(snap, booking, lang);
  const body = lang === 'ar' ? REMINDER_DEFAULT_BODY.ar : REMINDER_DEFAULT_BODY.en;
  return body
    .replace(/\{(\w+)\}/g, (_, key) => parts[key] ?? '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Compact emoji-marked staff-facing summary line (hotel · date · guests ·
 * nights) in `lang` — used for the bell preview and the pushed notification
 * body so the emoji section markers show on every visible surface.
 */
export function buildReminderSummary(snap, booking, lang = 'en') {
  const d = resolveBooking(snap, booking);
  const ar = lang === 'ar';
  const date = humanDate(d.checkIn, lang);
  const nights = nightsBetween(d.checkIn, d.checkOut);

  const parts = [];
  if (d.hotel) parts.push(`🏨 ${d.hotel}`);
  if (date) parts.push(`📅 ${date}`);
  if (d.guests) {
    const gn = Number(d.guests);
    parts.push(
      ar
        ? (`👥 ${gn === 2 ? 'ضيفان' : `${localizeDigits(gn, lang)} ${arabicWord(gn, 'guest')}`}`)
        : (`👥 ${gn === 1 ? '1 guest' : `${gn} guests`}`),
    );
  }
  if (nights) {
    parts.push(
      ar
        ? (`🌙 ${nights === 2 ? 'ليلتان' : `${localizeDigits(nights, lang)} ${arabicWord(nights, 'night')}`}`)
        : (`🌙 ${nights} night${nights === 1 ? '' : 's'}`),
    );
  }
  return parts.join(' · ');
}