const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfLagosDay(now: Date, daysAgo = 0): Date {
  const shifted = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const midnight = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
  return new Date(midnight - LAGOS_OFFSET_MS - daysAgo * DAY_MS);
}
