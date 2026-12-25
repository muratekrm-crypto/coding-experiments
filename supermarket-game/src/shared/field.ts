/**
 * How wide an eye opens in a window. Every angle of view in the game is said for a picture of 16:9, in degrees from top
 * to bottom, and goes through here before anything is drawn with it or pointed at through it.
 */

import * as exact from './exact';

/** Width by height of the picture that all angles are meant for. */
export const USUAL = 16 / 9;
/** Across, for somebody who has left the angle alone: with less, one looks through a keyhole. */
const LEAST = { across: 72, of: 58 };
/** From top to bottom, for the sake of the above: with more, everything at the edges is drawn long. */
const HIGHEST = 84;
/** Across, in a window wider than usual. */
const WIDEST = 110;

const slope = (degrees: number) => exact.sin((degrees * Math.PI) / 360) / exact.cos((degrees * Math.PI) / 360);
const degreesOf = (half: number) => (exact.atan2(half, 1) * 360) / Math.PI;

/**
 * `usual` is what one would see at 16:9; back comes what one sees in a window of this shape, both from top to bottom.
 * A narrow one is opened, a very wide one closed, and whoever has set a wider angle has a wider one in every window.
 */
export function fieldIn(usual: number, aspect: number): number {
  const high = slope(usual);
  if (aspect >= USUAL) return degreesOf(Math.min(high, Math.max(slope(WIDEST), high * USUAL) / aspect));
  const across = Math.max(slope(LEAST.across), (slope(LEAST.across) * high) / slope(LEAST.of));
  return degreesOf(Math.max(high, Math.min(slope(HIGHEST), across / aspect)));
}

/** Degrees across, of a picture that has so many from top to bottom. */
export const acrossOf = (field: number, aspect: number): number => degreesOf(slope(field) * aspect);
