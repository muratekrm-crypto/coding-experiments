/** What the rules of the trade get to work with: their own keys, and those of others that they read. */
import type { CarCommand, CarEvent, CarsState } from '../car/module.ts';
import type { CarContent } from '../car/types.ts';
import type { ClockCommand, ClockEvent, ClockState } from '../clock.ts';
import type { DayContent, DayEvent, DaysState } from '../day/types.ts';
import type { Inside } from '../game.ts';
import type { JobCommand, JobEvent, JobState } from '../job/inside.ts';
import type { Prices } from '../job/types.ts';
import type { PeopleContent, PeopleState } from '../people/types.ts';
import type { TradeCommand, TradeContent, TradeEvent, TradeState } from './types.ts';

export interface TradeShape {
  state: TradeState & ClockState & CarsState & JobState & PeopleState & Partial<DaysState>;
  command: TradeCommand | ClockCommand | CarCommand | JobCommand;
  event: TradeEvent | ClockEvent | CarEvent | JobEvent | DayEvent;
  content: CarContent & PeopleContent & { prices: Prices } & TradeContent & Partial<DayContent>;
}

export type Here = Inside<TradeShape>;
/** What somebody commands, by its name. */
export type On<T extends TradeCommand['type']> = Extract<TradeCommand, { type: T }>;
