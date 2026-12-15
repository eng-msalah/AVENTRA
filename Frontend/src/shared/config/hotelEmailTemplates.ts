/**
 * Pre-built email templates for hotel booking communication.
 * Each template has bilingual variants (EN/AR) with {{placeholder}} variables
 * that get auto-filled from Booking + Hotel + Client data.
 */
export const hotelEmailTemplates = [
  {
    id: 'new_booking',
    name: { en: 'New Booking Confirmation Request', ar: 'طلب تأكيد حجز جديد' },
    subject: {
      en: 'Booking Request - {{hotelName}} - {{clientName}} - {{bookingNumber}}',
      ar: 'طلب حجز - {{hotelName}} - {{clientName}} - {{bookingNumber}}',
    },
    body: {
      en: `Dear {{hotelName}} Reservations Team,

We are pleased to inform you of a new booking requiring your confirmation.

Guest Name: {{clientName}}
Nationality: {{clientNationality}}
Booking Reference: {{bookingNumber}}
Hotel Reference: {{hotelBookingNo}}

Check-in: {{checkIn}}
Check-out: {{checkOut}}
Room Type: {{roomType}}
Guests: {{guests}}
Rooms: {{rooms}}

We kindly request your confirmation of availability and rates for the above dates.

Should you have any questions, please do not hesitate to contact us.

Best regards,
Silver Tours`,

      ar: `فريق حجوزات {{hotelName}} المحترم،

يسعدنا إبلاغكم بحجز جديد يحتاج إلى تأكيدكم.

اسم الضيف: {{clientName}}
الجنسية: {{clientNationality}}
رقم الحجز: {{bookingNumber}}
رقم حجز الفندق: {{hotelBookingNo}}

تاريخ الوصول: {{checkIn}}
تاريخ المغادرة: {{checkOut}}
نوع الغرفة: {{roomType}}
عدد الضيوف: {{guests}}
عدد الغرف: {{rooms}}

نرجو تأكيد التوفر والأسعار للتواريخ المذكورة أعلاه.

لديكم أي استفسارات، لا تترددوا في التواصل معنا.

مع أطيب التحيات,
سيلفر تورز`,
    },
  },
  {
    id: 'amendment',
    name: { en: 'Booking Amendment', ar: 'تعديل حجز' },
    subject: {
      en: 'Booking Amendment - {{hotelName}} - {{clientName}} - {{bookingNumber}}',
      ar: 'تعديل حجز - {{hotelName}} - {{clientName}} - {{bookingNumber}}',
    },
    body: {
      en: `Dear {{hotelName}} Reservations Team,

We would like to inform you of amendments to an existing booking.

Guest Name: {{clientName}}
Booking Reference: {{bookingNumber}}
Hotel Reference: {{hotelBookingNo}}

Updated Details:
Check-in: {{checkIn}}
Check-out: {{checkOut}}
Room Type: {{roomType}}
Guests: {{guests}}
Rooms: {{rooms}}

Please confirm acceptance of the above changes at your earliest convenience.

Best regards,
Silver Tours`,

      ar: `فريق حجوزات {{hotelName}} المحترم،

نود إبلاغكم بتعديل على حجز موجود.

اسم الضيف: {{clientName}}
رقم الحجز: {{bookingNumber}}
رقم حجز الفندق: {{hotelBookingNo}}

التفاصيل المحدثة:
تاريخ الوصول: {{checkIn}}
تاريخ المغادرة: {{checkOut}}
نوع الغرفة: {{roomType}}
عدد الضيوف: {{guests}}
عدد الغرف: {{rooms}}

يرجى تأكيد قبول التعديلات أعلاه في أقرب وقت ممكن.

مع أطيب التحيات,
سيلفر تورز`,
    },
  },
  {
    id: 'cancellation',
    name: { en: 'Booking Cancellation', ar: 'إلغاء حجز' },
    subject: {
      en: 'Booking Cancellation - {{hotelName}} - {{clientName}} - {{bookingNumber}}',
      ar: 'إلغاء حجز - {{hotelName}} - {{clientName}} - {{bookingNumber}}',
    },
    body: {
      en: `Dear {{hotelName}} Reservations Team,

We regret to inform you of the cancellation of the following booking.

Guest Name: {{clientName}}
Booking Reference: {{bookingNumber}}
Hotel Reference: {{hotelBookingNo}}

Cancelled Dates:
Check-in: {{checkIn}}
Check-out: {{checkOut}}
Room Type: {{roomType}}
Guests: {{guests}}
Rooms: {{rooms}}

Please acknowledge receipt of this cancellation.

Best regards,
Silver Tours`,

      ar: `فريق حجوزات {{hotelName}} المحترم،

نأسف لإبلاغكم بإلغاء الحجز التالي.

اسم الضيف: {{clientName}}
رقم الحجز: {{bookingNumber}}
رقم حجز الفندق: {{hotelBookingNo}}

التواريخ الملغاة:
تاريخ الوصول: {{checkIn}}
تاريخ المغادرة: {{checkOut}}
نوع الغرفة: {{roomType}}
عدد الضيوف: {{guests}}
عدد الغرف: {{rooms}}

يرجى تأكيد استلام هذا الإلغاء.

مع أطيب التحيات,
سيلفر تورز`,
    },
  },
];

/**
 * Fills {placeholder} variables in a template string with real data.
 */
export function fillEmailTemplate(template: string, data: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => data[key] ?? '');
}
