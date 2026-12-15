import Client from '../../clients/models/Client.js';
import Booking from '../../bookings/models/Booking.js';

const COUNTRY_BY_SIGN = {
  '+20': { iso: 'EG', name: 'Egypt' },
  '+966': { iso: 'SA', name: 'Saudi Arabia' },
  '+971': { iso: 'AE', name: 'UAE' },
  '+974': { iso: 'QA', name: 'Qatar' },
  '+973': { iso: 'BH', name: 'Bahrain' },
  '+965': { iso: 'KW', name: 'Kuwait' },
  '+962': { iso: 'JO', name: 'Jordan' },
  '+961': { iso: 'LB', name: 'Lebanon' },
  '+44': { iso: 'GB', name: 'United Kingdom' },
  '+49': { iso: 'DE', name: 'Germany' },
  '+1': { iso: 'US', name: 'United States' },
};

/** Real distinct client country dialing tower (phones + nationalities). */
async function buildGeoRules() {
  const signs = new Set();
  try {
    const fromClients = await Client.distinct('defaultCountryCode');
    const fromBookings = await Booking.distinct('clientDefaultCountryCode');
    for (const sign of [...fromClients, ...fromBookings]) if (typeof sign === 'string') signs.add(sign.trim());
  } catch {
    /* empty — no directory yet */
  }
  const rules = [];
  for (const sign of signs) {
    const meta = COUNTRY_BY_SIGN[sign] || { iso: sign.replace('+', '').slice(0, 2).toUpperCase(), name: sign };
    const count = await countCountry(sign);
    if (count > 0) rules.push({ country: meta.iso, cidr: sign, label: `${meta.name} · ${count} client contact` });
  }
  return rules;
}

async function countCountry(sign) {
  const [a, b] = await Promise.all([
    Client.countDocuments({ defaultCountryCode: sign }).catch(() => 0),
    Booking.countDocuments({ clientDefaultCountryCode: sign }).catch(() => 0),
  ]);
  return a + b;
}

export { buildGeoRules };
