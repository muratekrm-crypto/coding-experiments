// Where a sound is, and what that does to it.
import { clamp, mix } from './dsp.ts';

/** A spot in the land's picture. `x`: 0 its left edge, 1 its right. `depth`: 0 at our feet, 1 at the horizon. */
export interface Spot { x: number; depth: number }

export const MIDDLE: Spot = { x: 0.5, depth: 0.35 };

/** The land fills the right half of the screen and the paper the left. Sound only leans that way, or one ear would tire. */
export const panOf = (x: number): number => mix(-0.3, 0.72, clamp(x, -0.1, 1.1));

/** The browser pans two tracks by folding one onto the other, which makes them up to 3 dB louder. This takes that back. */
export const unfolded = (pan: number): number => 1 / Math.sqrt(1 + Math.sin((Math.abs(pan) * Math.PI) / 2));

/** The paper lies close by, a little to the left. */
export const HAND_PAN = -0.24;

const loss = (depth: number) => 1 / (1 + 1.5 * clamp(depth));

/** Distance makes quieter; 1 in the middle of the land, where the list of events gives its levels. */
export const nearness = (depth: number): number => loss(depth) / loss(MIDDLE.depth);

/** Air and grass take the treble first. In hertz, for a gentle low-pass. */
export const dullness = (depth: number): number => 15_000 * 0.27 ** clamp(depth);

/** Far things are heard more by way of the hills. A share of the sound's own level. */
export const openness = (depth: number): number => mix(0.05, 0.3, clamp(depth));
