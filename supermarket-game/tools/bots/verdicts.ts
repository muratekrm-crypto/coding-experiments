/** What a run of days says about the game. Every verdict names the day and the numbers it follows from. */
import type { CharacterId } from './characters';
import { AHEAD, type Offer } from './offers';
import type { DayRecord } from './week';

export interface Run {
  who: CharacterId;
  seed: number;
  days: DayRecord[];
  /** The day that did not end, or null. */
  stuckOn: number | null;
  /** The shop at that moment, as a save, to look into it. */
  stuckState?: string;
  /** Commands the game refused although the bot thought they would work, and ways that led nowhere. */
  refused: Record<string, number>;
  lostWays: string[];
  /** Mistakes in the bookkeeping of goods and money: src/test/audit.ts. */
  wrong: string[];
}

export interface Verdicts {
  /** Why it goes no further, or null. */
  stuck: string | null;
  /** The first day after which there was less than nothing in the till. */
  broke: number | null;
  /** The same, if no evening of the three before said so. */
  brokeUnwarned: string | null;
  /** On how many evenings two or more things that help were in reach within two days: the promise of design.md 9. */
  promised: number;
  /** Days that brought nothing new, with nothing that helps in reach. */
  idle: number[];
  /** The longest time without anything new: days, minutes of play, and the day after which it began. */
  gap: { days: number; minutes: number; after: number };
}

/** What helps and can be paid within two days at the profit of the last three, bills for the week set aside. */
export function inReach(days: readonly DayRecord[], i: number): Offer[] {
  const { freeAtClosing, offers } = days[i] as DayRecord;
  const recent = days.slice(Math.max(0, i - 2), i + 1);
  const profit = Math.max(0, recent.reduce((sum, record) => sum + record.profit, 0) / recent.length);
  return offers.filter(({ use, cents }) => use !== null && cents <= freeAtClosing + AHEAD * profit);
}

/** The goals of design.md 9: people and cents a day. */
export const TARGETS: [day: number, customers: number, takings: number][] = [[1, 10, 4000], [7, 22, 11_000], [14, 38, 23_000], [28, 75, 62_000], [42, 115, 110_000], [56, 150, 170_000]];

/** A day of the week earns less than others for a reason: without Sundays. */
export const isSunday = (day: number): boolean => day % 7 === 0;

/** What the design hopes for on a day between those it names. */
export function targetOn(day: number): { customers: number; takings: number } {
  const last = TARGETS.at(-1) as (typeof TARGETS)[number];
  const after = TARGETS.findIndex(([on]) => on >= day);
  if (after < 0) return { customers: last[1], takings: last[2] };
  const [b, a] = [TARGETS[after] as (typeof TARGETS)[number], TARGETS[Math.max(0, after - 1)] as (typeof TARGETS)[number]];
  const part = b[0] === a[0] ? 0 : (day - a[0]) / (b[0] - a[0]);
  return { customers: a[1] + (b[1] - a[1]) * part, takings: a[2] + (b[2] - a[2]) * part };
}

/** What an empty shop may be like: seconds of ours until the bell rings, without anybody inside, and after the closing hour without anybody at a counter; people inside at once. */
export const QUIET = { bell: 8, longest: (day: number) => (day <= 3 ? 30 : 40), late: 15, most: 3, lastOnFirstDay: 15.75 };

/** What was too quiet about a day, in words. Empty if it was as it should be. */
export function tooQuiet({ day, quiet: { bell, longest, from, late, most, last } }: DayRecord): string[] {
  const faults: string[] = [];
  if (bell === null) return ['nobody came'];
  if (bell > QUIET.bell) faults.push(`the bell rang only after ${bell.toFixed(1)} s`);
  if (longest > QUIET.longest(day)) faults.push(`nobody inside for ${Math.round(longest)} s from ${from.toFixed(1)} on`);
  if (late > QUIET.late) faults.push(`nobody at a counter for ${Math.round(late)} s after the closing hour`);
  if (most < QUIET.most) faults.push(`never more than ${most} inside`);
  if (day === 1 && last > QUIET.lastOnFirstDay) faults.push(`the last one came in at ${last.toFixed(1)}`);
  return faults;
}

/** Less than this in a day is as good as nothing: one tin or two. */
const NOTHING = 200;

export function judge({ days, stuckOn }: Run): Verdicts {
  let stuck = stuckOn === null ? null : `day ${stuckOn} does not end`;
  for (let i = 1; i < days.length && !stuck; i++) {
    const [one, two] = [days[i - 1] as DayRecord, days[i] as DayRecord];
    if (one.takings < NOTHING && two.takings < NOTHING) stuck = `next to no takings on days ${one.day} and ${two.day}`;
  }

  const poor = days.findIndex(({ cash }) => cash < 0);
  const broke = poor < 0 ? null : (days[poor] as DayRecord).day;
  const before = poor < 0 ? [] : days.slice(Math.max(0, poor - 3), poor);
  const isWarned = before.some(({ forecast }) => forecast < 0);
  const said = before.map(({ day, forecast }) => `day ${day}: ƒ${Math.round(forecast / 100)} left on Sunday`).join(', ');
  const brokeUnwarned = broke === null || isWarned ? null : `day ${broke}; the forecast said ${said || 'nothing yet'}`;

  const idle = days.flatMap(({ day, unlocks, invested }, i) => (unlocks.length > 0 || invested > 0 || inReach(days, i).length > 0 ? [] : [day]));
  const promised = days.filter((_, i) => inReach(days, i).length >= 2).length;

  let gap = { days: 0, minutes: 0, after: 0 };
  let since = { days: 0, minutes: 0, after: 0 };
  for (const { day, unlocks, minutes } of days) {
    since.days++;
    since.minutes += minutes.morning + minutes.open + minutes.evening;
    if (since.minutes > gap.minutes) gap = { ...since };
    if (unlocks.length > 0) since = { days: 0, minutes: 0, after: day };
  }
  return { stuck, broke, brokeUnwarned, promised, idle, gap };
}
