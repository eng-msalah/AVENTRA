export function iso(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function formatCount(n) {
  const value = Number(n) || 0;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

export function bucketDays(isoList, days) {
  const buckets = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    buckets.push({ date: d.toISOString().slice(0, 10), count: 0 });
  }
  const label = new Map(buckets.map((b) => [b.date, b]));
  for (const iso of isoList) {
    const date = String(iso || '').slice(0, 10);
    const bucket = label.get(date);
    if (bucket) bucket.count += 1;
  }
  return buckets;
}
