// Türkiye Time (TRT) is UTC+3 all year; DST was abolished in 2016.
export const TRT_OFFSET_MS = 3 * 3600 * 1000;

/** "YYYY-MM-DD" and "HH:MM" as shown on a TRT wall clock for the given UTC instant. */
export function utcToTrtParts(utcMs: number): { date: string; time: string } {
  const iso = new Date(utcMs + TRT_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** UTC epoch ms for a TRT wall-clock date ("YYYY-MM-DD") and minutes after midnight. */
export function trtToUtcMs(date: string, minutesOfDay: number): number {
  return Date.parse(`${date}T00:00:00Z`) + minutesOfDay * 60000 - TRT_OFFSET_MS;
}
