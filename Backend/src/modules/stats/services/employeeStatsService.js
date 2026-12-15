import Employee from '../../employees/models/Employee.js';
import { AuthorizationError, NotFoundError } from '../../../errors/AppError.js';
import { buildBookingStats } from './bookingStats.js';
import { tenantBookings, tenantFilter } from './bookingStatsScope.js';

/**
 * Aggregates booking statistics for one employee (directory record).
 *
 * A booking is linked to the employee when it references them as the primary
 * (`bookedById`/`bookedBy`) or the second employee
 * (`secondEmployeeId`/`secondEmployee`). Id links are authoritative; legacy
 * bookings carry no id, so the cached name snapshot is matched as a fallback —
 * the same rule the frontend `employeeStats` util uses.
 *
 * Amounts are returned grouped by their original currency
 * (`revenueByCurrency`/`paidByCurrency`); converting them to the base currency
 * happens on the client with the live exchange rates the app already holds.
 */

function isLinked(employee, b) {
  const employeeId = String(employee._id);
  return (
    (b.bookedById && String(b.bookedById) === employeeId) ||
    (b.bookedBy && b.bookedBy.toLowerCase() === employee.fullName.toLowerCase()) ||
    (b.secondEmployeeId && String(b.secondEmployeeId) === employeeId) ||
    (b.secondEmployee && b.secondEmployee.toLowerCase() === employee.fullName.toLowerCase())
  );
}

function findEmployee(employeeId, companyId) {
  return Employee.findOne({ _id: employeeId, ...tenantFilter(companyId) });
}

export class EmployeeStatsService {
  static async getMyStatsForAuth(auth, { range = 'monthly' } = {}) {
    const companyId = auth?.companyId || null;
    const employee = await this.getEmployeeForUser(auth?.uid, companyId);
    const stats = await this.getStatsForEmployee(employee, { range, companyId });
    return { employee, stats };
  }

  static async getEmployeeStatsForAuth(employeeId, auth, { range = 'monthly' } = {}) {
    const companyId = auth?.companyId || null;
    const employee = await this.getEmployee(employeeId, companyId);
    const isAdmin = auth?.role === 'admin';
    const isOwner = String(employee._id) === String(auth?.uid);

    if (!isAdmin && !isOwner) {
      throw new AuthorizationError('You can only view your own employee profile');
    }

    const stats = await this.getStatsForEmployee(employee, { range, companyId });
    return { employee, stats };
  }

  /**
   * Stats for one employee.
   * @param {string} employeeId
   * @param {{ range?: 'monthly' | 'weekly' | 'daily' | 'yearly',
   *           companyId?: string | null }} [options]
   *   `companyId` scopes BOTH the employee lookup and the booking pool to one
   *   tenant (fail-closed when missing).
   */
  static async getStats(employeeId, { range = 'monthly', companyId = null } = {}) {
    const employee = await this.getEmployee(employeeId, companyId);
    return this.getStatsForEmployee(employee, { range, companyId });
  }

  static async getEmployee(employeeId, companyId = null) {
    if (!employeeId) throw new NotFoundError('Employee');
    const employee = await findEmployee(employeeId, companyId);
    if (!employee) throw new NotFoundError('Employee', employeeId);
    return employee;
  }

  static async getEmployeeForUser(userId, companyId = null) {
    const employee = await findEmployee(userId, companyId);
    if (!employee) throw new NotFoundError('Employee record linked to this account');
    return employee;
  }

  static async getStatsForEmployee(employee, { range = 'monthly', companyId = null } = {}) {
    const bookings = await tenantBookings(companyId);
    const linked = bookings.filter((b) => isLinked(employee, b));
    return buildBookingStats(linked, range, [
      'bookingNumber',
      'clientName',
      'hotelName',
      'checkIn',
      'checkOut',
      'totalAmount',
      'totalCurrency',
      'amountPaid',
    ]);
  }
}

export default EmployeeStatsService;
