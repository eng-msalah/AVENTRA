export const SPLIT_TOLERANCE = 0.001;

export function lineProfit(input = {}) {
  const finite = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  return finite(input.revenueBase) - finite(input.costBase) - finite(input.pickupCostBase);
}

export function resolveProfitSplit({
  hasSecond = false,
  mode,
  employee1ProfitShare = 100,
  employee2ProfitShare = 0,
} = {}) {
  if (!hasSecond) return { mode: 'single', share1: 1, share2: 0 };
  if (mode === 'manual') {
    const share1 = Number(employee1ProfitShare) / 100;
    const share2 = Number(employee2ProfitShare) / 100;
    return { mode: 'manual', share1, share2 };
  }
  return { mode: 'equal', share1: 0.5, share2: 0.5 };
}

export function splitProfit(total, options = {}) {
  if (typeof options === 'number') options = { hasSecond: false };
  const amount = Number(total) || 0;
  const resolved = resolveProfitSplit(options);
  const amount1Base = amount * resolved.share1;
  const amount2Base = amount * resolved.share2;
  return {
    mode: resolved.mode,
    share1: resolved.share1,
    share2: resolved.share2,
    amount1Base: Object.is(amount1Base, -0) ? -0 : amount1Base,
    amount2Base: Object.is(amount2Base, -0) ? -0 : amount2Base,
  };
}
