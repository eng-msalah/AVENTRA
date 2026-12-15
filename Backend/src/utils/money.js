export function toBase(amount, currency, base, rates) {
  const a = Number(amount) || 0;
  if (!currency || !base) return a;
  if (currency === base) return a;
  const map = rates && typeof rates === 'object' ? rates : {};
  const fromRate = Number(map[currency]);
  const toRate = Number(map[base]);
  if (!fromRate || !toRate || !isFinite(fromRate) || !isFinite(toRate)) return a;
  return (a / fromRate) * toRate;
}

export function pickupCostForBooking(b, base, rates) {
  const pickup = b?.complimentaryPickup;
  if (!pickup) return 0;
  return toBase(pickup.internalCost, pickup.currency, base, rates);
}

export function moneyBase(n, base) {
  const value = (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return base && base !== 'USD' ? `${value} ${base}` : `$${value}`;
}
