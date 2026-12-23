/** What one can tell about a saved shop without unpacking it: enough for a list to choose from. */
import { seasonOf, SEASONS, type Season } from '../shared/calendar';
import type { WorldState } from '../sim/types';

/** `meanwhile`: nothing had been written for some minutes. */
export const OCCASIONS = ['begun', 'evening', 'hour', 'meanwhile', 'left', 'asked', 'brought'] as const;
export type Occasion = (typeof OCCASIONS)[number];

export interface Header {
  /** Version of the state inside. */
  version: number;
  /** The same for all copies of one shop, and for no other shop. */
  shop: string;
  name: string;
  /** Milliseconds since 1970: when the shop was begun, and when this copy was written. */
  begun: number;
  at: number;
  /** Counts the copies of this shop. The highest number is the latest copy, whatever the clock on the wall says. */
  count: number;
  why: Occasion;
  day: number;
  season: Season;
  /** Seconds since midnight. */
  time: number;
  /** Cents. */
  money: number;
  /** Lamps that are lit, and stamps on all cards; null as long as the game has none. */
  lamps: number | null;
  stamps: number | null;
  /** Seconds of real time spent in this shop. */
  played: number;
  /** A small JPEG, about 320 × 180, as a data address, or null. */
  picture: string | null;
}

export const LONGEST_NAME = 40;
/** Characters. A JPEG of this size has far fewer than half as many. */
const LARGEST_PICTURE = 80_000;
const TICKS_PER_SECOND = 10;

/** The part of a header that follows from the state. When lamps and stamps come into the game, they are read here. */
export function factsOf({ version, clock, money, tick }: WorldState): Omit<Header, 'shop' | 'name' | 'begun' | 'at' | 'count' | 'why' | 'picture'> {
  return {
    version,
    day: clock.day,
    season: seasonOf(clock.day),
    time: clock.time,
    money: money.cash,
    lamps: null,
    stamps: null,
    played: Math.floor(tick / TICKS_PER_SECOND),
  };
}

export function isPicture(value: unknown): value is string {
  return typeof value === 'string' && value.length <= LARGEST_PICTURE && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value);
}

export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, LONGEST_NAME).trim();
}

/** Headers come from outside, too: from other builds and from texts that were sent around. null if it is none. */
export function toHeader(value: unknown): Header | null {
  if (typeof value !== 'object' || value === null) return null;
  const given = value as Record<string, unknown>;
  const number = (name: string) => (Number.isFinite(given[name]) ? (given[name] as number) : null);
  const [version, begun, at, count, day] = [number('version'), number('begun'), number('at'), number('count'), number('day')];
  const { shop, name, why, season, picture } = given;
  if (version === null || begun === null || at === null || count === null || day === null) return null;
  if (typeof shop !== 'string' || !/^[a-z0-9]{1,40}$/.test(shop) || typeof name !== 'string') return null;
  return {
    version,
    shop,
    name: cleanName(name),
    begun,
    at,
    count,
    why: OCCASIONS.find((known) => known === why) ?? 'asked',
    day,
    season: SEASONS.find((known) => known === season) ?? seasonOf(day),
    time: number('time') ?? 0,
    money: number('money') ?? 0,
    lamps: number('lamps'),
    stamps: number('stamps'),
    played: number('played') ?? 0,
    picture: isPicture(picture) ? picture : null,
  };
}
