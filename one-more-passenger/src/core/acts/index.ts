import type { Act } from './act.ts';
import { city, type CityCommand, type CityEvent } from './city.ts';
import type { CityEffect } from './cityrules.ts';
import { dough, type DoughCommand, type DoughEvent } from './dough.ts';
import type { DoughEffect } from './doughrules.ts';
import { inside, type InsideCommand, type InsideEvent } from './inside.ts';
import type { InsideEffect } from './insiderules.ts';
import type { NightEffect, NightEvent } from './night.ts';
import { stop } from './stop.ts';

/** The acts in order. A new act goes in here, and its commands, events and effects into the unions below. */
export const ACTS: readonly Act[] = [stop, dough as Act, inside as Act, city as Act];
/**
 * How many of them the picture can show. The game that is played ends with the last of these; bots and tests of the rules play all of them.
 * The Bus Inside the Bus is the last one so far.
 */
export const SHOWN: number = 3;

export type ActCommand = DoughCommand | InsideCommand | CityCommand;
export type ActEvent = DoughEvent | InsideEvent | CityEvent | NightEvent;
export type ActEffect = DoughEffect | InsideEffect | CityEffect | NightEffect;
