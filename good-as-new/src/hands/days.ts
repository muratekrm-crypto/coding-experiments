/**
 * What a day does to a pair of hands, and what is still there in the morning.
 *
 * Dirt comes a little with every touch, runs to where the skin has folds, and mostly washes off. What
 * soap doesn't reach adds up over the weeks: that is how the hands of a beginner become a mechanic's.
 */
import type { PlasterName } from './living.ts';
import type { Side } from './pose.ts';
import { PLACES } from './skin.ts';
import type { SkinPlace, Wear } from './skin.ts';

export type Soil = 'oil' | 'soot';

/** One touch: `much` of what is on the thing stays on these parts of the hand. What is there already takes less. */
export function soil(wear: Wear, places: readonly SkinPlace[], much: number, kind: Soil = 'oil'): void {
  for (const place of places) wear[kind][place] += (1 - wear[kind][place]) * Math.min(1, much);
}

/** Water, a rag, soap: `well` 0 to 1. Even the best leaves something behind. */
export function wash(wear: Wear, well: number, water = true): void {
  for (const place of PLACES) {
    wear.oil[place] *= 1 - 0.97 * well;
    wear.soot[place] *= 1 - 0.95 * well;
  }
  wear.dust *= 1 - well;
  if (water) wear.wet = 1;
}

/** Water runs off and dries: most of it in a quarter of a minute. */
export function dry(wear: Wear, dt: number): void {
  wear.wet = Math.max(0, wear.wet - dt * (0.02 + wear.wet * 0.12));
}

/** Of what the day has left in the folds some never comes out again. Four weeks of work fill them. */
export function sleep(wear: Wear): void {
  const day = PLACES.reduce((sum, place) => sum + Math.max(wear.oil[place], wear.soot[place]), 0) / PLACES.length;
  wear.worn += (1 - wear.worn) * 0.12 * day;
}

/** Which plasters are on in which week, the first being 0. An old cut heals and there is always a new one. */
const PLASTERS: Readonly<Record<Side, readonly (readonly PlasterName[])[]>> = {
  r: [['plaster_index'], ['plaster_middle'], [], ['plaster_thumb']],
  l: [[], ['plaster_thumb'], ['plaster_ring', 'plaster_index'], ['plaster_ring']],
};

export const plastersIn = (week: number, side: Side): readonly PlasterName[] => PLASTERS[side][Math.min(PLASTERS[side].length - 1, Math.max(0, Math.floor(week)))]!;
