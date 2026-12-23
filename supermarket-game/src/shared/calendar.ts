/** Days, seasons and the clock face. Day 1 is a Monday in spring; a year has four seasons of 14 days. */

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export const DAYS_IN_SEASON = 14;
export const DAYS_IN_YEAR = SEASONS.length * DAYS_IN_SEASON;
export const HOUR = 3600;

export function weekdayOf(day: number): Weekday {
  return WEEKDAYS[(day - 1) % 7] as Weekday;
}

export function seasonOf(day: number): Season {
  return SEASONS[Math.floor((day - 1) / DAYS_IN_SEASON) % SEASONS.length] as Season;
}

/** 1 to 14. */
export function dayOfSeason(day: number): number {
  return ((day - 1) % DAYS_IN_SEASON) + 1;
}

/** 1 for days 1 to 56, 2 for the 56 after them, and so on. */
export function yearOf(day: number): number {
  return Math.floor((day - 1) / DAYS_IN_YEAR) + 1;
}

/** Seconds since midnight as "08:05". */
export function clockText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
