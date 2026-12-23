import type { Act } from './act.ts';
import { dough, type DoughCommand, type DoughEvent } from './dough.ts';
import type { DoughEffect } from './doughrules.ts';
import { stop } from './stop.ts';

/** The acts in order. A new act goes in here, and its commands, events and effects into the unions below. */
export const ACTS: readonly Act[] = [stop, dough as Act];
/**
 * How many of them the picture can show. The game that is played ends with the last of these; bots and tests of the rules play all of them.
 * T36 makes this 2.
 */
export const SHOWN: number = 1;

export type ActCommand = DoughCommand;
export type ActEvent = DoughEvent;
export type ActEffect = DoughEffect;
