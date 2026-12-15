import { stripEmployeeSecrets } from '../utils/employeeSerialize.js';

export async function bookingsAfterDelete(doc, session) {
  const Notification = (await import('../modules/notifications/models/Notification.js')).default;
  const filter = { bookingId: doc._id };
  if (doc.companyId) filter.companyId = doc.companyId;
  await Notification.deleteMany(filter, session ? { session } : {});
}

export async function employeesAfterDelete(doc, session) {
  const { revokeEmployeeSessions } = await import('../modules/auth/services/sessionService.js');
  await revokeEmployeeSessions(doc._id, 'account-deleted', session);
}

export function employeesBeforeSave(doc) {
  const plain = stripEmployeeSecrets(doc);
  Object.keys(plain).forEach((key) => { delete doc[key]; });
  Object.assign(doc, plain);
  return null;
}
