// Small shared pieces for Goals & reviews (the same rules as the server's config/goalRules.js)

// % of target achieved. "down" KPIs: lower is better. Kept between 0 and 200.
export function achievementFor({ direction, target, actual }) {
  if (actual === null || actual === undefined || actual === '') return null;
  const t = Number(target);
  const a = Number(actual);
  let pct;
  if (direction === 'down') pct = a <= 0 ? 200 : (t / a) * 100;
  else pct = t <= 0 ? (a > 0 ? 200 : 100) : (a / t) * 100;
  return Math.round(Math.min(200, Math.max(0, pct)) * 100) / 100;
}

// under 50% → 1 · 50–74% → 2 · 75–89% → 3 · 90–109% → 4 · 110%+ → 5
export function scoreFor(achievement) {
  if (achievement === null || achievement === undefined) return null;
  if (achievement >= 110) return 5;
  if (achievement >= 90) return 4;
  if (achievement >= 75) return 3;
  if (achievement >= 50) return 2;
  return 1;
}

// 1500000 + "₦" → "₦1,500,000" · 95 + "%" → "95%" · 12 + "customers" → "12 customers"
export function formatGoal(value, unit) {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value).toLocaleString('en-NG', { maximumFractionDigits: 2 });
  if (unit === '₦') return `₦${n}`;
  if (unit === '%') return `${n}%`;
  return unit ? `${n} ${unit}` : n;
}

export const DIRECTION_LABELS = { up: 'Higher is better', down: 'Lower is better' };
export const KIND_LABELS = {
  total: 'A total for the year (shared across the periods)',
  rate: 'The same every period (e.g. 95%, 2 days)',
};
