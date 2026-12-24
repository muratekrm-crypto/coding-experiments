/** Which day it is: nights counted from the first, twenty working days among them, and the sky over each. */
import type { DateOf, Here, Plan, PlannedDay, Sky } from './types.ts';

const MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const WEEK = 7;

/** The date of a night, counted from the first day. Which year it is nobody ever says. */
export function dateOf({ begins }: Plan, night: number): DateOf {
  let { day, month } = begins;
  day += night - 1;
  while (day > MONTHS[month - 1]!) {
    day -= MONTHS[month - 1]!;
    month = (month % 12) + 1;
  }
  return { day, month, weekday: (night - 1) % WEEK };
}

export const skyOf = ({ sky }: Plan, night: number): Sky => sky[Math.min(Math.max(night, 1), sky.length) - 1]!;

/** The working day that is on, or was the last. */
export const today = ({ state: { days }, content: { plan } }: Here): PlannedDay => plan.days[days.number - 1]!;

export const nextOf = ({ state: { days }, content: { plan } }: Here): PlannedDay | null => plan.days[days.number] ?? null;

/** Nights from one working day to the next. Up to two and nobody tells you about them: Friday, or a Sunday. */
export const gapAfter = ({ days }: Plan, number: number): number => {
  const [now, next] = [days[number - 1], days[number]];
  return now === undefined || next === undefined ? 0 : next.on - now.on;
};

/** The numbers of the working days in the same week as this one. */
export function weekOf({ days }: Plan, number: number): number[] {
  const week = Math.floor((days[number - 1]!.on - 1) / WEEK);
  return days.flatMap(({ on }, i) => (Math.floor((on - 1) / WEEK) === week ? [i + 1] : []));
}

/** How many working days of this week are still to come. */
export const leftOf = (plan: Plan, number: number): number => weekOf(plan, number).filter((one) => one > number).length;
