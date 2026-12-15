/**
 * Starter WhatsApp message templates for the SilverTours tenant anchor.
 *
 * Seeded per company by `src/seeds/seedReferenceData.js`.
 */
export const DEFAULT_MESSAGE_TEMPLATES = [
  {
    id: 'tpl-payment-reminder',
    name: 'Payment Reminder',
    kind: 'booking',
    message:
      'Hello {clientName}, this is a friendly reminder from Silver Tours that the remaining balance for your booking {bookingNumber} at {hotelName} is {remainingAmount}. Please let us know if you have any questions. Thank you!',
  },
  {
    id: 'tpl-booking-confirmation',
    name: 'Booking Confirmation',
    kind: 'booking',
    message:
      'Dear {clientName}, your booking at {hotelName} is confirmed. Check-in: {checkInDate} — Check-out: {checkOutDate}. Total: {totalAmount}. We look forward to welcoming you!',
  },
  {
    id: 'tpl-thank-you',
    name: 'Thank You',
    kind: 'both',
    message:
      'Dear {clientName}, thank you for choosing Silver Tours. It was a pleasure serving you, and we look forward to seeing you again soon!',
  },
  {
    id: 'tpl-trip-reminder',
    name: 'Trip Reminder',
    kind: 'transfer',
    message:
      'Hello {clientName}, this is a reminder for your transfer on {serviceDate} ({fromLocation} → {toLocation}). Our driver will contact you before pickup. Have a great trip!',
  },
  {
    id: 'tpl-excursion-confirmation',
    name: 'Excursion Confirmation',
    kind: 'excursion',
    message:
      'Dear {clientName}, your {tripType} excursion on {tripDate} at {tripTime} is confirmed. We will meet you at your hotel before departure. Thank you for choosing Silver Tours!',
  },
  {
    id: 'tpl-flight-confirmation',
    name: 'Flight Confirmation',
    kind: 'flight',
    message:
      'Dear {clientName}, your flight {flightCode} ({route}) on {departureDate} at {departureTime} is confirmed. PNR: {pnr}. Total: {price}. Thank you for choosing Silver Tours!',
  },
  {
    id: 'tpl-client-checkin-reminder',
    name: 'Client Check-in Reminder',
    kind: 'booking',
    message:
      'Dear {clientName}, this is a friendly reminder about your upcoming check-in at {hotelName} on {checkInDate}.\n\n📋 Booking: {bookingNumber}\n🏨 Hotel Reference: {hotelBookingNo}\n🛏️ Accommodation: {roomType}\n📅 Check-out: {checkOutDate}\n\nWe look forward to welcoming you!\n\n— Silver Tours',
    messageAr:
      'عزيزي {clientName}، هذا تذكير ودي بموعد تسجيل الوصول في {hotelName} يوم {checkInDate}.\n\n📋 الحجز: {bookingNumber}\n🏨 مرجع الفندق: {hotelBookingNo}\n🛏️ الإقامة: {roomType}\n📅 المغادرة: {checkOutDate}\n\nنتطلع إلى استقبالك!\n\n— سيلفر تورز',
  },
];
