/** How a game begins: whose car it is, what is wrong with it, and what the day is like. */
import { demirkuyu } from '../../src/content/people/index.ts';
import type { Weather } from '../../src/content/words/index.ts';
import type { CauseId, DriverId, PersonId } from '../../src/sim/index.ts';
import { hash } from './vary.ts';

export interface Deal {
  seed: number;
  who: PersonId;
  /** Which kind of car they come with. */
  car: string;
  /** Null: nothing at all. */
  cause: CauseId | null;
  day: number;
  weather: Weather;
  /** A life with a calendar. Then nothing else in here counts but the seed. */
  week: boolean;
}

const { causes, people, plan, town } = demirkuyu;

/** What somebody would bring a car for. What the years have done to one isn't a fault, and nobody comes about it. */
export const CAUSES: readonly CauseId[] = Object.keys(causes).filter((cause) => plan!.passing.includes(cause));
/** Everybody who has a car to bring. Sabri Usta's own stands at the back, and who comes to be married has a day of their own. */
export const DRIVERS: readonly PersonId[] = Object.entries(people)
  .filter(([id, { driver, marries }]) => driver !== null && marries === undefined && id !== 'sabri' && Object.values(town!.cars).some((car) => (car.driver ?? car.owner) === id)).map(([id]) => id);

export const driverOf = (who: PersonId): DriverId => demirkuyu.people[who]?.driver ?? Object.keys(demirkuyu.drivers)[0]!;

/** What isn't said is left to the seed. */
export function deal({ seed = 1, who, car = Object.keys(demirkuyu.cars)[0]!, cause, day = 1, weather, week = false }: Partial<Deal>): Deal {
  const pick = <T>(what: string, from: readonly T[]): T => from[hash(`${seed}/${what}`) % from.length]!;
  return {
    seed, day, car, week,
    who: who ?? pick('who', DRIVERS),
    cause: cause === undefined ? pick('cause', CAUSES) : cause,
    weather: weather ?? pick('weather', ['sun', 'grey', 'grey', 'rain'] as const),
  };
}
