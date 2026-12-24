/** Everybody in the street, and the whole of what a game with people in it is made of. */
import type { CarContent } from '../../sim/car/types.ts';
import type { DayContent } from '../../sim/day/types.ts';
import type { Prices } from '../../sim/job/types.ts';
import type { Character, PeopleContent } from '../../sim/people/types.ts';
import { cars } from '../cars/index.ts';
import { whole } from '../days.ts';
import { prices } from '../prices.ts';
import { town, wear } from '../town.ts';
import { customers } from './customers.ts';
import { drivers } from './drivers.ts';
import { strangers } from './strangers.ts';
import { street } from './street.ts';

export const people: Record<string, Character> = { ...street, ...customers };

/** For `createGame`: cars, people, prices, and twenty days. The slice has a `plan` of its own in `content/days.ts`. */
export const demirkuyu: CarContent & PeopleContent & { prices: Prices } & DayContent = {
  ...cars, causes: { ...cars.causes, ...wear }, drivers: { ...cars.drivers, ...drivers }, people, strangers, prices, plan: whole, town,
};
