/**
 * Default email templates seeded for every company on first boot.
 *
 * Every tenant owns its own copies of these starter templates (reference data
 * is per-company). See `src/seeds/seedEmailTemplates.js` for the seeding
 * logic that writes these into the `emailTemplates` collection.
 */
export const DEFAULT_EMAIL_TEMPLATES = [
  {
    name: 'New Booking Confirmation Request',
    kind: 'booking',
    subject: 'Booking Request - {hotelName} - {clientName} - {bookingNumber}',
    body: `Dear {hotelName} Reservations Team,

We are pleased to inform you of a new booking requiring your confirmation.

Guest Name: {clientName}
Nationality: {clientNationality}
Booking Reference: {bookingNumber}
Hotel Reference: {hotelBookingNo}

Check-in: {checkIn}
Check-out: {checkOut}
Room Type: {roomType}
Guests: {guests}
Rooms: {rooms}

We kindly request your confirmation of availability and rates for the above dates.

Should you have any questions, please do not hesitate to contact us.

Best regards,
Silver Tours`,
    subjectAr: 'طلب حجز - {hotelName} - {clientName} - {bookingNumber}',
    bodyAr: `فريق حجوزات {hotelName} المحترم،

يسعدنا إبلاغكم بحجز جديد يحتاج إلى تأكيدكم.

اسم الضيف: {clientName}
الجنسية: {clientNationality}
رقم الحجز: {bookingNumber}
رقم حجز الفندق: {hotelBookingNo}

تاريخ الوصول: {checkIn}
تاريخ المغادرة: {checkOut}
نوع الغرفة: {roomType}
عدد الضيوف: {guests}
عدد الغرف: {rooms}

نرجو تأكيد التوفر والأسعار للتواريخ المذكورة أعلاه.

لديكم أي استفسارات، لا تترددوا في التواصل معنا.

مع أطيب التحيات,
سيلفر تورز`,
  },
  {
    name: 'Booking Amendment',
    kind: 'booking',
    subject: 'Booking Amendment - {hotelName} - {clientName} - {bookingNumber}',
    body: `Dear {hotelName} Reservations Team,

We would like to inform you of amendments to an existing booking.

Guest Name: {clientName}
Booking Reference: {bookingNumber}
Hotel Reference: {hotelBookingNo}

Updated Details:
Check-in: {checkIn}
Check-out: {checkOut}
Room Type: {roomType}
Guests: {guests}
Rooms: {rooms}

Please confirm acceptance of the above changes at your earliest convenience.

Best regards,
Silver Tours`,
    subjectAr: 'تعديل حجز - {hotelName} - {clientName} - {bookingNumber}',
    bodyAr: `فريق حجوزات {hotelName} المحترم،

نود إبلاغكم بتعديل على حجز موجود.

اسم الضيف: {clientName}
رقم الحجز: {bookingNumber}
رقم حجز الفندق: {hotelBookingNo}

التفاصيل المحدثة:
تاريخ الوصول: {checkIn}
تاريخ المغادرة: {checkOut}
نوع الغرفة: {roomType}
عدد الضيوف: {guests}
عدد الغرف: {rooms}

يرجى تأكيد قبول التغييرات في أقرب وقت ممكن.

مع أطيب التحيات,
سيلفر تورز`,
  },
  {
    name: 'Booking Cancellation',
    kind: 'booking',
    subject: 'Booking Cancellation - {hotelName} - {clientName} - {bookingNumber}',
    body: `Dear {hotelName} Reservations Team,

We regret to inform you of the cancellation of the following booking.

Guest Name: {clientName}
Booking Reference: {bookingNumber}
Hotel Reference: {hotelBookingNo}

Cancelled Dates:
Check-in: {checkIn}
Check-out: {checkOut}
Room Type: {roomType}
Guests: {guests}
Rooms: {rooms}

Please acknowledge receipt of this cancellation at your earliest convenience.

Best regards,
Silver Tours`,
    subjectAr: 'إلغاء حجز - {hotelName} - {clientName} - {bookingNumber}',
    bodyAr: `فريق حجوزات {hotelName} المحترم،

نأسف لإبلاغكم بإلغاء الحجز التالي.

اسم الضيف: {clientName}
رقم الحجز: {bookingNumber}
رقم حجز الفندق: {hotelBookingNo}

التواريخ الملغاة:
تاريخ الوصول: {checkIn}
تاريخ المغادرة: {checkOut}
نوع الغرفة: {roomType}
عدد الضيوف: {guests}
عدد الغرف: {rooms}

نرجو تأكيد استلام هذا الإلغاء في أقرب وقت ممكن.

مع أطيب التحيات,
سيلفر تورز`,
  },
];

export default DEFAULT_EMAIL_TEMPLATES;