import EmployeeStatsService from '../../stats/services/employeeStatsService.js';
import { toEmployeeJson } from '../../../utils/employeeSerialize.js';
import { sendSuccess } from '../../../http/responses.js';

export async function getMyStats(req, res) {
  const { employee, stats } = await EmployeeStatsService.getMyStatsForAuth(req.auth, {
    range: req.query.range,
  });
  sendSuccess(res, { employee: toEmployeeJson(employee), stats });
}

export async function getEmployeeStats(req, res) {
  const { employee, stats } = await EmployeeStatsService.getEmployeeStatsForAuth(
    req.params.id,
    req.auth,
    { range: req.query.range },
  );
  sendSuccess(res, { employee: toEmployeeJson(employee), stats });
}
