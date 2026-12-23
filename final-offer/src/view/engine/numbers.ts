/** 1376 → "1,376". */
export function coins(value: number): string {
  return Math.round(value).toLocaleString('en-GB', { maximumFractionDigits: 0 })
}

/**
 * The number to show on the way from one value to the next, t from 0 to 1. Small changes count evenly;
 * when a price grows many times over, it grows by factors, so that every digit gets its moment.
 */
export function between(from: number, to: number, t: number): number {
  if (t <= 0) return from
  if (t >= 1) return to
  const low = Math.min(from, to)
  const high = Math.max(from, to)
  if (low >= 1 && high / low > 20) return Math.round(from * (to / from) ** t)
  return Math.round(from + (to - from) * t)
}
