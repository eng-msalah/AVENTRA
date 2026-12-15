import { describe, expect, it } from 'vitest';
import {
  buildReminderMessage,
  buildReminderSummary,
  buildReminderParts,
  buildReminderFromTemplate,
  buildReminderWithTemplates,
} from '@/shared/utils/messaging/reminderMessage';
import { DEFAULT_MESSAGE_TEMPLATES } from '@/shared/utils/messaging/whatsapp';

// Real booking BK-2026-0004 snapshot (the exact values fetched from Mongo).
const snap = {
  clientName: 'Anas Sultan',
  hotelName: 'White Hills Resort SSH',
  checkIn: '2026-09-17',
  bookingNumber: 'BK-2026-0004',
  booking: {
    bookingNumber: 'BK-2026-0004',
    hotelName: 'White Hills Resort SSH',
    hotelBookingNo: '1099540239',
    bookedBy: 'Silver Tours',
    checkIn: '2026-09-17',
    checkOut: '2026-09-20',
    rooms: 1,
    guests: 2,
    totalAmount: 1588,
    totalCurrency: 'USD',
    amountPaid: 0,
  },
};

describe('buildReminderMessage', () => {
  it('renders a staff-facing EN message with no pipe delimiters', () => {
    const en = buildReminderMessage(snap, 'en');
    expect(en).toContain('📌 *Arrival Reminder*');
    expect(en).toContain(
      'Anas Sultan is scheduled to check in at *White Hills Resort SSH* on *17 Sep 2026* for *3 nights*.',
    );
    expect(en).toContain('📋 *Booking:* BK-2026-0004');
    expect(en).toContain('🏨 *Hotel Reference:* 1099540239');
    expect(en).toContain('🛏️ *Accommodation:* 1 room');
    expect(en).toContain('👥 *Guests:* 2');
    expect(en).toContain(
      '💰 *Payment Status:* 1,588 USD outstanding from the total amount of 1,588 USD.',
    );
    expect(en).toContain('*Action Required:*');
    expect(en).toContain(
      "Please confirm the guest's arrival and follow up on the outstanding balance, if applicable.",
    );
    expect(en).toContain('— Silver Tours');
    expect(en).not.toContain(' | ');
    expect(en).toContain('\n\n');
  });

  it('is addressed to the staff, never to the guest', () => {
    const en = buildReminderMessage(snap, 'en');
    const ar = buildReminderMessage(snap, 'ar');
    expect(en).not.toContain('Dear Anas Sultan');
    expect(en).not.toContain('your stay');
    expect(en).not.toContain('We look forward to welcoming you');
    expect(ar).not.toContain('مرحباً Anas Sultan');
    expect(ar).not.toContain('عزيزي');
    expect(ar).not.toContain('نتطلع إلى استقبالك');
  });

  it('renders a staff-facing AR message with Arabic-Indic digits', () => {
    const ar = buildReminderMessage(snap, 'ar');
    expect(ar).toContain('📌 *تذكير بالوصول*');
    expect(ar).toContain(
      'Anas Sultan من المقرر وصوله إلى *White Hills Resort SSH* في *١٧ سبتمبر ٢٠٢٦* لإقامة *٣ ليالٍ*.',
    );
    expect(ar).toContain('📋 *الحجز:* BK-2026-0004');
    expect(ar).toContain('🏨 *مرجع الفندق:* 1099540239');
    expect(ar).toContain('🛏️ *الإقامة:* ١ غرفة');
    expect(ar).toContain('👥 *الضيوف:* ٢');
    expect(ar).toContain('💰 *حالة الدفع:* ١,٥٨٨ USD متبقٍ من إجمالي المبلغ ١,٥٨٨ USD.');
    expect(ar).toContain('*إجراء مطلوب:*');
    expect(ar).toContain('يرجى تأكيد وصول الضيف ومتابعة المبلغ المتبقي إن وجد.');
    expect(ar).toContain('— سيلفر تورز');
    expect(ar).not.toContain('|');
  });

  it('uses the fixed Silver Tours signature', () => {
    const en = buildReminderMessage(snap, 'en');
    expect(en).toContain('— Silver Tours');
    expect(en).not.toContain('— Silver Tours · Silver Tours');
  });
});

describe('buildReminderSummary', () => {
  it('is a clean localized, emoji-marked preview line', () => {
    expect(buildReminderSummary(snap, 'en')).toBe(
      '🏨 White Hills Resort SSH · 📅 17 Sep 2026 · 👥 2 guests · 🌙 3 nights',
    );
    expect(buildReminderSummary(snap, 'ar')).toBe(
      '🏨 White Hills Resort SSH · 📅 ١٧ سبتمبر ٢٠٢٦ · 👥 ضيفان · 🌙 ٣ ليالٍ',
    );
  });

  it('keeps the emoji section markers on every surfaced line', () => {
    const en = buildReminderMessage(snap, 'en');
    expect(['📌', '📋', '🏨', '🛏', '👥', '💰'].every((e) => en.includes(e))).toBe(true);
    const ar = buildReminderMessage(snap, 'ar');
    expect(['📌', '📋', '🏨', '🛏', '👥', '💰'].every((e) => ar.includes(e))).toBe(true);
    expect(buildReminderSummary(snap, 'en')).toMatch(/🏨/);
  });
});

describe('reminder template', () => {
  const defaultTpl = DEFAULT_MESSAGE_TEMPLATES.find((t) => t.kind === 'reminder');

  it('shipped default template renders byte-identical to the built-in message', () => {
    expect(defaultTpl).toBeDefined();
    const en = buildReminderFromTemplate(defaultTpl!.message, snap, 'en');
    expect(en).toBe(buildReminderMessage(snap, 'en'));
    const ar = buildReminderFromTemplate(defaultTpl!.messageAr ?? '', snap, 'ar');
    expect(ar).toBe(buildReminderMessage(snap, 'ar'));
  });

  it('buildReminderWithTemplates falls back to the built-in message when no reminder template exists', () => {
    expect(buildReminderWithTemplates([], snap, 'en')).toBe(buildReminderMessage(snap, 'en'));
    expect(
      buildReminderWithTemplates([{ kind: 'booking', message: 'x' }], snap, 'en'),
    ).toBe(buildReminderMessage(snap, 'en'));
  });

  it('buildReminderWithTemplates prefers the first reminder template', () => {
    const out = buildReminderWithTemplates(
      [
        { kind: 'reminder', message: '{clientName} — {hotelName}' },
        { kind: 'reminder', message: 'ignored' },
      ],
      snap,
      'en',
    );
    expect(out).toBe('Anas Sultan — White Hills Resort SSH');
  });

  it('interpolates granular placeholders, drops unknown ones and strips blank blocks', () => {
    const out = buildReminderFromTemplate(
      '{clientName} — {hotelName} on {checkInDate}\n\n{dueAmount} due\n\n{doesNotExist}',
      snap,
      'en',
    );
    expect(out).toBe('Anas Sultan — White Hills Resort SSH on 17 Sep 2026\n\n1,588 USD due');
  });

  it('exposes localized granular parts (AR)', () => {
    const parts = buildReminderParts(snap, 'ar');
    expect(parts.clientName).toBe('Anas Sultan');
    expect(parts.rooms).toBe('١');
    expect(parts.guests).toBe('٢');
    expect(parts.nights).toBe('٣');
    expect(parts.totalAmount).toBe('١,٥٨٨ USD');
    expect(parts.dueAmount).toBe('١,٥٨٨ USD');
    expect(parts.paymentSummary).toBe('💰 الدفع: المتبقي ١,٥٨٨ USD من أصل ١,٥٨٨ USD.');
    expect(parts.signature).toBe('— سيلفر تورز');
  });
});