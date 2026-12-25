/** What has got to you of what you did, what is still out there, and how much of it a day can take. */
import type { CarId } from '../car/types.ts';
import type { Inside } from '../game.ts';
import type { Job } from '../job/types.ts';
import type { Facts, LineId, Said } from './lines.ts';
import type { PeopleShape } from './module.ts';
import { SPOKEN } from './thanks.ts';
import type { Left } from './thanks.ts';
import { TUNE } from './tune.ts';
import type { Echo, PersonId } from './types.ts';

export type Here = Inside<PeopleShape>;

export const silence = (): Echo => ({ number: 0, out: [], lately: [], next: [], door: null, here: null, nodded: [], tea: [], felt: null, pages: [] });

/** Working days, and where there is no calendar, nights. */
export const numberOf = ({ days, clock }: Here['state']): number => (days !== undefined && days.number > 0 ? days.number : clock.day);
export const isOpen = ({ days }: Here['state']): boolean => days === undefined || days.number === 0 || days.stage === 'open';

export const jobOf = ({ state }: Here, id: number): Job => state.jobs.find((one) => one.id === id)!;
export const leftOf = ({ state: { echo } }: Here, job: number): Left | undefined => echo.out.find((one) => one.job === job);

export function said<L extends LineId>(game: Here, who: PersonId, line: L, facts: Facts[L], job: number): void {
  game.emit({ type: 'line.said', who, line, facts, job } as unknown as Said);
}

/** Whether this car could drive past your door now. Nobody hears that it runs like new while it stands across the street or in your shop. */
export function drives({ state: { days, jobs } }: Here, car: CarId): boolean {
  const garage = days?.cars[car];
  return !jobs.some((one) => one.car === car && one.stage !== 'done')
    && (garage === undefined || (garage.ill === null && garage.across === null && !garage.stands && !garage.here));
}

/** How many things have got to you today. */
export const today = ({ number, lately }: Echo): number => lately.filter((one) => one.number === number).length;
export const full = (echo: Echo): boolean => today(echo) >= TUNE.echo.day;

/** Something has got to you. */
export function note({ state: { echo } }: Here, what: string): void {
  const { number } = echo;
  echo.lately = [...echo.lately.filter((one) => number - one.number < TUNE.echo.alike), { number, what }];
}

/** The last thing you had from anybody was a car that went past and said nothing. */
export const isMute = ({ lately }: Echo): boolean => lately.at(-1)?.what.startsWith('passes ') ?? false;

export const spokenToday = ({ number, lately }: Echo): boolean => lately.some((one) => one.number === number && SPOKEN.some((way) => one.what.startsWith(`${way} `)));

/** You have heard of it. What others say about it goes on being said. */
export function forgetFor({ state: { echo } }: Here, job: number): void {
  echo.out = echo.out.filter((one) => one.job !== job);
  echo.next = echo.next.filter((one) => one.job !== job);
}
