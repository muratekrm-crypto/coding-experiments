/**
 * The calendar as a module of the game: twenty working days, and what becomes of thirteen cars and
 * twenty people in the meantime. It breaks cars, opens the door and sends everybody to bed, all of it
 * through the same commands as everybody else, and never says how a repair turns out. It does nothing
 * at all before the first `day.begin`.
 */
import type { CarEvent } from '../car/module.ts';
import type { Happening, Module } from '../game.ts';
import type { JobEvent } from '../job/inside.ts';
import type { PeopleEvent } from '../people/module.ts';
import { comes, watch } from './convoy.ts';
import * as door from './door.ts';
import { end, inspect } from './evening.ts';
import { hearRoad } from './garage.ts';
import { pass } from './gap.ts';
import { open } from './morning.ts';
import * as rent from './rent.ts';
import type { DayShape, DaysState } from './types.ts';

type Heard = Extract<CarEvent, { type: 'car.aged' }> | Extract<JobEvent, { type: 'job.left' | 'job.handed' | 'money.moved' }>
  | Extract<PeopleEvent, { type: 'street.morning' }>;

export const days: Module<DayShape, DaysState> = {
  name: 'days',
  init: () => ({
    days: {
      number: 0, stage: 'shut', callers: [], next: 1, quiet: false, done: [], begun: [], tomorrow: [], unfinished: [], cars: {},
      night: null, took: 0, gave: 0, rent: { today: 0, owed: [], oil: 0 }, queue: [], lately: [],
    },
  }),
  commands: {
    'day.begin': open,
    'day.greet': door.greet, 'day.wait': door.sit, 'day.later': door.later, 'day.overnight': door.overnight, 'day.rest': door.rest,
    'day.convoy': comes, 'day.inspect': inspect, 'day.end': end, 'day.pass': pass,
    'rent.pay': rent.pay, 'rent.work': rent.work,
  },
  tick(game) {
    watch(game);
    door.look(game);
  },
  hear(game, happening: Happening) {
    const { days: own } = game.state;
    if (own.number === 0) return;
    const event = happening as Heard;
    switch (event.type) {
      case 'car.aged': return hearRoad(game, event.car, event.troubles);
      case 'job.left': return door.hearLeft(game, event.job, event.how);
      case 'job.handed': return door.hearHanded(game, event.job, event.how);
      case 'money.moved':
        if (event.amount > 0) own.took += event.amount;
        else own.gave -= event.amount;
        return;
      case 'street.morning': {
        const { type: _, ...signs } = event;
        // After a Friday nobody has seen, both nights' worth lies there.
        own.night = { ...signs, gift: signs.gift ?? own.night?.gift ?? null, shoeWas: signs.shoeWas ?? own.night?.shoeWas ?? null, badly: [] };
      }
    }
  },
};
