/**
 * The one place where something new comes into the shop. Whoever builds people, smoke, dirt, light or
 * a story writes a file of their own beside this one and adds a line to `PARTS`. When each of these is
 * called, and in which order, stands in docs/app.md.
 */
import type { GameEvent } from '../../../sim/index.ts';
import type { Daylight } from '../../render/daylight.ts';
import type { Shop } from '../shop.ts';
import { cast } from './people.ts';
import { clock } from './clock.ts';
import { farewell } from './farewell.ts';
import { gives } from './gives.ts';
import { openings } from './openings.ts';
import { patches } from './patches.ts';
import { radio } from './radio.ts';
import { seen } from './seen.ts';
import { visit } from './visit/index.ts';
import { weather } from './weather.ts';
import { driversWindow } from './window.ts';

export interface Part {
  /** Something has happened in the game: once for each event, after the rules and before `step`. */
  hear?(event: GameEvent): void;
  /** Time passes, for the game and for the day behind the title. Never while a screen is in front. */
  step?(dt: number): void;
  /** The camera stands where it will be drawn from. */
  view?(dt: number): void;
  /** The light has changed, by the hour or by the weather. */
  lit?(light: Daylight): void;
  /** What a save has to know of it and the game doesn't. */
  keep?(): unknown;
  /** Gets that back, or `undefined` at a beginning. */
  stand?(kept: unknown): void;
  /** The browser has let something be heard. */
  wake?(): void;
  /** For good. */
  stop?(): void;
}

/** In this order, and by these names in a save. One that has to load something first comes when it is there. */
export const PARTS: Readonly<Record<string, (shop: Shop) => Part | Promise<Part>>> = { clock, radio, openings, farewell, window: driversWindow, seen, weather, gives, patches, cast, visit };
