/** What the shop looked like to the people in it, for the tools of the player: ways, stops, and how the visits went. */
import type { DepartmentId, GroupId } from '../../data/types';

export interface LooksState {
  today: DayOfLooks;
  /** The last finished day. */
  yesterday: DayOfLooks | null;
  /** Where people who were here lately think each group stands: the slot most of them noticed it at, and what part of those who looked for it found it. */
  places: Record<GroupId, { slot: string; share: number }>;
  /** Tick of the last remark in the shop, and when something was last said about something: "dear bramble_end_plum_jam". */
  said: number;
  lately: Record<string, number>;
}

export interface DayOfLooks {
  day: number;
  /** For each half metre of floor (see cellOf) how many half seconds people walked there, and stood there. */
  walked: Record<number, number>;
  stood: Record<number, number>;
  visits: DayOfVisits;
  /** What was on the lists, and what became of it: for each group how many got it, and how many did not and why. */
  lists: Record<GroupId, Partial<Record<'got' | Miss, number>>>;
}

/** What makes goods hard to see, or to find: `misplaced` ones stand among goods of another kind, where nobody looks for them. */
const weaknesses = ['too_high', 'too_low', 'dark', 'untidy', 'few', 'misplaced'] as const;
export type Weakness = (typeof weaknesses)[number];

/** Why somebody goes without a thing on their list: always one of these. */
export const misses = [
  // They stood before it and did not see it, and this was to blame most of all. Or, for `misplaced`, they saw the shelf
  // from afar, took it for one of something else, and walked on.
  ...weaknesses,
  // The same, and nothing was to blame: they simply did not see it.
  'overlooked',
  // There is some, but nowhere they came by.
  'not_passed',
  // The shop has never had it, or not today.
  'not_carried',
  'sold_out',
  // Too dear for them; or more than they have.
  'dear',
  'purse',
  // They did not get at it: others stood there, or the way to it is too narrow, mostly for a pram.
  'crowded',
  'narrow',
  // It was in the basket, and the line at the till was too long.
  'waited',
  // The shop closed first.
  'closed',
] as const;
export type Miss = (typeof misses)[number];

export interface DayOfVisits {
  /** Visits that are over, and how many of them were good and bad ones. */
  count: number;
  good: number;
  bad: number;
  /** Sums over all visits: the score and its five parts. */
  score: number;
  found: number;
  price: number;
  waiting: number;
  service: number;
  shop: number;
  /** People who left without something that was on their list, and those who bought nothing at all. */
  without: number;
  empty: number;
  /** Those who looked in and walked on because the shop was packed. They have not been here, and count nowhere else. */
  turnedAway: number;
}

/** What the town thinks, and carries from one to the other. */
export interface TownState {
  /** 0 to 100. */
  reputation: number;
  /** What people think the prices of a department are like: 1 is fair, 1.1 a tenth too high. */
  prices: Record<DepartmentId, number>;
}

/** Metres along one side of a cell of the floor. */
export const FLOOR_CELL = 0.5;
const COLUMNS = 128;

/** The number of the cell in which a place lies. */
export function cellOf(x: number, z: number): number {
  return (Math.floor(z / FLOOR_CELL) + 64) * COLUMNS + Math.floor(x / FLOOR_CELL) + 40;
}

/** The middle of a cell. */
export function placeOfCell(cell: number): { x: number; z: number } {
  return { x: ((cell % COLUMNS) - 40 + 0.5) * FLOOR_CELL, z: (Math.floor(cell / COLUMNS) - 64 + 0.5) * FLOOR_CELL };
}

export function emptyDayOfLooks(day: number): DayOfLooks {
  return {
    day, walked: {}, stood: {}, lists: {},
    visits: { count: 0, good: 0, bad: 0, score: 0, found: 0, price: 0, waiting: 0, service: 0, shop: 0, without: 0, empty: 0, turnedAway: 0 },
  };
}
