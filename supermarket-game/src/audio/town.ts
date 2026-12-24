/**
 * The town by the hour, as a table: how loud the street is, how often something passes. Whatever wakes up in Ternsea
 * with a new lamp adds to it here (townNow), and not in the rules.
 */
import { seasonOf, weekdayOf, type Season, type Weekday } from '../shared/calendar';

export interface Town {
  /** Decibels of the street and of the sea, against noon. */
  street: number;
  sea: number;
  /** How many each minute one stands and listens. 0: none. */
  gulls: number;
  sparrows: number;
  feet: number;
  bicycles: number;
  ships: number;
}

type Row = readonly [hour: number, ...values: number[]];
const COLUMNS = ['street', 'sea', 'gulls', 'sparrows', 'feet', 'bicycles', 'ships'] as const;

/** Between two rows everything goes over smoothly. */
export const HOURS: readonly Row[] = [
  // hour  street  sea  gulls sparrows feet bicycles ships
  [0, -14, 4, 0, 0, 0.3, 0, 0.1],
  [5, -13, 4, 0.4, 0.5, 0.5, 0.1, 0.15],
  // Before seven: birds, the first bicycle, and the sea quite near.
  [6.5, -9, 3, 2.4, 4, 1.4, 0.8, 0.15],
  [8, -2, 1, 1.8, 2.6, 2.4, 1.1, 0.1],
  [10, 0, 0, 1.6, 1.2, 1.6, 0.6, 0.1],
  // At noon everybody is out, and at one everybody eats.
  [12, 1, 0, 2, 0.8, 2.6, 0.9, 0.12],
  [13, -3, 1, 2, 1, 0.9, 0.3, 0.1],
  [15.5, 0, 0, 1.6, 1, 1.8, 0.8, 0.1],
  [17.5, 1, 0, 1.3, 1.2, 2.8, 1.3, 0.1],
  // Dusk: the gulls go to sleep loudly, then the town goes home and one hears further.
  [19, -5, 2, 2.2, 1.6, 1.5, 0.6, 0.12],
  [20.5, -9, 3, 0.4, 0, 1.0, 0.3, 0.15],
  [22, -12, 4, 0, 0, 0.6, 0.1, 0.15],
  [24, -14, 4, 0, 0, 0.3, 0, 0.1],
];

/** On Sundays nobody hurries. */
const SUNDAY: Partial<Town> = { street: -4, feet: -0.8, bicycles: -0.3 };

export function townAt(hour: number, day: number): Town {
  const next = Math.max(1, HOURS.findIndex(([at]) => at > Math.min(23.99, hour)));
  const [a, b] = [HOURS[next - 1] as Row, HOURS[next] as Row];
  const share = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
  const more = weekdayOf(day) === 'sun' ? SUNDAY : {};
  const entries = COLUMNS.map((name, i) => {
    const value = (a[i + 1] as number) + ((b[i + 1] as number) - (a[i + 1] as number)) * share + (more[name] ?? 0);
    return [name, name === 'street' || name === 'sea' ? value : Math.max(0, value)] as const;
  });
  return Object.fromEntries(entries) as unknown as Town;
}

/** When everybody who wanted to come to us has been here, nobody walks past either: the street steps back, and one hears the sparrows. */
export const quieter = (town: Town): Town => ({ ...town, street: town.street - 6, sea: town.sea + 1.5, feet: 0, bicycles: 0, sparrows: Math.max(4, town.sparrows * 2) });

/** Wind by season: usual, and how far a day may differ from it. 0 is still, 1 a storm warning. */
const WINDS: Readonly<Record<Season, readonly [number, number]>> = { spring: [0.4, 0.3], summer: [0.25, 0.2], autumn: [0.6, 0.35], winter: [0.55, 0.35] };

/** 0 to 1. The same day is always the same: until there is weather in the simulation, this is it. */
export function windAt(hour: number, day: number): number {
  const [usual, differs] = WINDS[seasonOf(day)];
  const luck = Math.sin(day * 12.9898) * 43758.5453;
  const today = usual + differs * (2 * (luck - Math.floor(luck)) - 1);
  // It comes from the sea after noon, and lies down with the sun.
  return Math.max(0.05, Math.min(1, today + 0.14 * Math.sin(((hour - 9) / 12) * Math.PI)));
}

/** From the depot over the hill road to the end of the coast and back. In the hours in which people go to work, and home, twice. */
const BUSES: readonly number[] = [8.3, 8.8, 9.3, 10.3, 11.3, 12.3, 13.3, 14.3, 15.3, 16.3, 16.8, 17.3, 17.8, 18.3];
const SUNDAY_BUSES: readonly number[] = [9.8, 11.8];

/** Whether a bus calls between these two hours of the clock. */
export const busCalls = (from: number, to: number, day: number): boolean => (weekdayOf(day) === 'sun' ? SUNDAY_BUSES : BUSES).some((at) => from < at && at <= to);

const NO_SCHOOL: ReadonlySet<Weekday> = new Set(['sat', 'sun']);
/** Mr Okoro rings the school bell at eight, for nobody. */
export const schoolRings = (day: number): boolean => !NO_SCHOOL.has(weekdayOf(day));
