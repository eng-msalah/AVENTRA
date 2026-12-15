import Employee from '../../employees/models/Employee.js';
import { pushNotification } from '../../../realtime/ws.js';
import { isObjectIdHex } from '../../../database/helpers.js';

const RECORD_CONFIG = {
  bookings: { type: 'booking_created', label: 'booking', number: 'bookingNumber', date: 'checkIn' },
  transfers: { type: 'transfer_created', label: 'transfer', number: 'transferNumber', date: 'date', time: 'timeFrom' },
  excursions: { type: 'excursion_created', label: 'trip', number: 'excursionNumber', date: 'tripDate', time: 'tripTime' },
  flights: { type: 'flight_created', label: 'flight', number: 'flightNumber', date: 'departureDate', time: 'departureTime' },
};

async function resolveRecipient(record) {
  if (!record.companyId || !isObjectIdHex(String(record.companyId))) return null;

  if (record.bookedById && isObjectIdHex(String(record.bookedById))) {
    const employee = await Employee.findOne({
      _id: record.bookedById,
      companyId: record.companyId,
      active: { $ne: false },
      passwordHash: { $exists: true },
    }).select('_id').lean();
    if (employee) return String(employee._id);
  }

  const admin = await Employee.findOne({
    companyId: record.companyId,
    role: 'admin',
    active: { $ne: false },
    passwordHash: { $exists: true },
  }).select('_id').lean();
  return admin ? String(admin._id) : null;
}

/** Persist and publish one tenant-scoped notification for a newly created operational record. */
export async function notifyRecordCreated(collectionName, record) {
  const config = RECORD_CONFIG[collectionName];
  if (!config || !record?._id || record.archived === true) return null;

  const recipientId = await resolveRecipient(record);
  if (!recipientId) return null;

  return pushNotification(recipientId, buildRecordCreatedNotification(collectionName, record, recipientId));
}

export function buildRecordCreatedNotification(collectionName, record, recipientId) {
  const config = RECORD_CONFIG[collectionName];
  if (!config) throw new Error(`Unsupported notification record type: ${collectionName}`);

  const recordNumber = record[config.number] || null;
  const client = record.clientName || null;
  const route = [record.from, record.to].filter(Boolean).join(' → ');
  const date = record[config.date] || null;
  const time = config.time ? record[config.time] || null : null;
  const detailParts = [];
  if (collectionName === 'bookings') {
    if (record.hotelName) detailParts.push(record.hotelName);
    if (record.checkIn) detailParts.push(`Check-in: ${record.checkIn}`);
    if (record.checkOut) detailParts.push(`Check-out: ${record.checkOut}`);
    if (record.rooms != null && record.rooms !== '') detailParts.push(`Rooms: ${record.rooms}`);
    if (record.guests != null && record.guests !== '') detailParts.push(`Guests: ${record.guests}`);
    if (record.totalAmount != null && record.totalAmount !== '') {
      detailParts.push(`Total: ${record.totalAmount} ${record.totalCurrency || ''}`.trim());
    }
  } else {
    if (route) detailParts.push(route);
    if (date) detailParts.push(date);
    if (time) detailParts.push(time);
  }
  const body = [recordNumber, client, ...detailParts].filter(Boolean).join(' • ') || config.label;

  return {
    companyId: record.companyId,
    userId: recipientId,
    type: config.type,
    title: `New ${config.label} recorded`,
    body,
    bookingId: collectionName === 'bookings' ? record._id : undefined,
    recordType: collectionName,
    recordId: record._id,
    recordNumber,
    clientName: client,
    scheduledDate: date,
    scheduledTime: time,
    read: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export { RECORD_CONFIG };
