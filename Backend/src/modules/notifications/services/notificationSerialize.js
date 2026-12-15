import Employee from '../../employees/models/Employee.js';
import Settings from '../../settings/models/Settings.js';
import { isObjectIdHex } from '../../../database/helpers.js';
import { buildWhatsAppLink } from '../../../utils/whatsAppLink.js';
import { buildReminderMessage } from '../../../utils/reminderMessage.js';
import { buildReminderFromTemplate, loadReminderTemplatesByCompany } from './reminderTemplate.js';

/**
 * Recompute the LIVE WhatsApp contacts for a set of notification docs before
 * they are delivered to the client (REST GET, WS init, WS push).
 *
 * Notification docs snapshot the employee/agency phone at creation time. When
 * an employee or agency phone is later changed via the profile, the bell must
 * still show the CURRENT number. The employee (the linked Booking's
 * `bookedById`) and the agency (the Booking company's `settings.agency`) are
 * both held as live relationships and resolved on every read — the agency link
 * is present even when the employee has a phone, so either contact is always
 * current.
 *
 * Mutates the passed docs in place and returns the same array. The stored
 * snapshot fields are left intact as a degraded-offline fallback.
 */
export async function refreshNotificationContacts(notifications) {
  if (!notifications || notifications.length === 0) return notifications;

  const bookings = notifications
    .map((n) => n.bookingId)
    .filter((b) => b && typeof b === 'object');

  const empIds = [
    ...new Set(
      bookings
        .map((b) => b.bookedById)
        .filter((id) => id && isObjectIdHex(String(id)))
        .map((id) => String(id)),
    ),
  ];
  const employees = empIds.length
    ? await Employee.find({ _id: { $in: empIds } })
        .select('_id companyId phone defaultCountryCode')
        .lean()
    : [];
  const empMap = new Map(
    employees.map((e) => [
      String(e._id),
      { phone: e.phone || null, cc: e.defaultCountryCode || null, companyId: e.companyId || null },
    ]),
  );

  const companyIds = [
    ...new Set(
      [...bookings.map((b) => b.companyId), ...notifications.map((n) => n.companyId)]
        .filter((c) => c && isObjectIdHex(String(c)))
        .map((c) => String(c)),
    ),
  ];
  const settings = companyIds.length
    ? await Settings.find({ companyId: { $in: companyIds } }).lean()
    : [];
  const agencyMap = new Map();
  for (const s of settings) {
    const ag = s.agency || null;
    agencyMap.set(String(s.companyId), {
      phone: ag?.whatsapp || ag?.phone || null,
      cc: ag?.defaultCountryCode || null,
    });
  }

  // Company reminder templates — when a saved editable reminder template
  // exists, the links are rebuilt from it (falling back to the built-in
  // default otherwise).
  const reminderMap = await loadReminderTemplatesByCompany(companyIds);

  const renderReminder = (n, booking, lang = 'en') => {
    const snap = {
      clientName: n.clientName || booking.clientName,
      hotelName: n.hotelName || booking.hotelName,
      checkIn: n.checkIn || booking.checkIn,
      bookingNumber: n.bookingNumber || booking.bookingNumber,
    };
    const template = booking.companyId
      ? reminderMap.get(String(booking.companyId))
      : null;
    if (template) {
      const text =
        lang === 'ar' && template.messageAr ? template.messageAr : template.message;
      const built = buildReminderFromTemplate(text, snap, booking, lang);
      if (built) return built;
    }
    return buildReminderMessage(n, booking, lang);
  };

  for (const n of notifications) {
    const booking = n.bookingId && typeof n.bookingId === 'object' ? n.bookingId : null;
    // Cannot resolve fresh contacts (unpopulated booking or snapshot-only doc):
    // keep the stored snapshot fields intact as a graceful fallback.
    if (!booking) continue;

    const bookingCompanyId = booking.companyId
      ? String(booking.companyId)
      : n.companyId
        ? String(n.companyId)
        : null;

    // Employee (booked-by) — never cross-company.
    let phone = null;
    let cc = null;
    const empId = booking?.bookedById ? String(booking.bookedById) : null;
    if (empId && empMap.has(empId)) {
      const emp = empMap.get(empId);
      if (!bookingCompanyId || !emp.companyId || String(emp.companyId) === bookingCompanyId) {
        phone = emp.phone;
        cc = emp.cc;
      }
    }
    const msg = renderReminder(n, booking, 'en');
    const empLink = phone ? buildWhatsAppLink(phone, cc, msg) : null;

    // Agency contact is its own live relationship (settings.agency), always
    // resolved for the booking's company — not a fallback gated on the
    // employee having no phone.
    let agPhone = null;
    let agCC = null;
    let agLink = null;
    if (bookingCompanyId && agencyMap.has(bookingCompanyId)) {
      const ag = agencyMap.get(bookingCompanyId);
      agPhone = ag.phone;
      agCC = ag.cc;
      agLink = agPhone ? buildWhatsAppLink(agPhone, agCC, msg) : null;
    }

    n.employeePhone = phone || null;
    n.employeeCountryCode = cc || null;
    n.whatsappLink = empLink;
    n.agencyPhone = agPhone;
    n.agencyCountryCode = agCC;
    n.agencyWhatsappLink = agLink;
  }

  return notifications;
}