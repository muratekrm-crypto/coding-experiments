import { addDays, isValidDateOnly, todayInTimeZone } from '@nexus/shared';
import { endOfDayExclusiveInTimeZone } from './zoned-time';

export const EXPIRY_CHOICES = ['never', '7', '30', '90', '365', 'custom'] as const;
export type ExpiryChoice = (typeof EXPIRY_CHOICES)[number];

export type ExpiryProblem = 'date_required' | 'date_past' | null;

/** The last calendar day (YYYY-MM-DD, user's time zone) on which the key is valid. */
export function expiryLastDay(
  choice: ExpiryChoice,
  customDate: string,
  timeZone: string,
  now: Date = new Date(),
): string | undefined {
  if (choice === 'never') return undefined;
  if (choice === 'custom') return isValidDateOnly(customDate) ? customDate : undefined;
  return addDays(todayInTimeZone(timeZone, now), Number(choice));
}

/**
 * The `expiresAt` instant for an expiry choice, or undefined for keys that never expire.
 * Day counts and custom dates are calendar days in the user's time zone: the key stays valid
 * through the whole last day and expires at the following midnight.
 */
export function expiryToIso(
  choice: ExpiryChoice,
  customDate: string,
  timeZone: string,
  now: Date = new Date(),
): string | undefined {
  const lastDay = expiryLastDay(choice, customDate, timeZone, now);
  return lastDay ? endOfDayExclusiveInTimeZone(lastDay, timeZone) : undefined;
}

export function expiryProblem(
  choice: ExpiryChoice,
  customDate: string,
  timeZone: string,
  now: Date = new Date(),
): ExpiryProblem {
  if (choice !== 'custom') return null;
  if (!isValidDateOnly(customDate)) return 'date_required';
  return customDate < todayInTimeZone(timeZone, now) ? 'date_past' : null;
}
