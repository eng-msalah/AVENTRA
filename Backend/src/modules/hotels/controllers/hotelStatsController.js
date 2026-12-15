import HotelStatsService from '../../stats/services/hotelStatsService.js';
import { sendSuccess } from '../../../http/responses.js';

export async function getHotelStats(req, res) {
  const { hotel, stats } = await HotelStatsService.getHotelStatsForAuth(
    req.params.id,
    req.auth,
    { range: req.query.range },
  );
  sendSuccess(res, { hotel, stats });
}
