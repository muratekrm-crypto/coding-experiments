/**
 * What people call the colour of a car (`src/content/town.ts`) and what that is in paint: the body,
 * and whatever has a second colour. Somebody says "grey, once". Here it says what they mean.
 */
import { PALETTE } from '../render/palette.ts';
import type { Colour } from '../render/palette.ts';

type Paint = readonly [body: Colour, second: Colour];

export const PAINTS: Readonly<Record<string, Paint>> = {
  white: ['white', 'white'],
  cream: ['cream', 'cream'],
  yellow: ['yellow', 'yellow'],
  blue: ['blue', 'blue'],
  'pale blue': ['blue_pale', 'blue_pale'],
  'dark green': ['green_dark', 'green_dark'],
  red: ['red', 'red'],
  black: ['black', 'black'],
  grey: ['grey_cool', 'grey_cool'],
  silver: ['aluminium', 'aluminium'],
  'pearl grey': ['#c9c8c1', '#c9c8c1'],
  'grey, once': ['grey_warm', 'grey_warm'],
  'cream and turquoise': ['cream', 'turquoise'],
  'pink and white': ['pink', 'white'],
  'red, green and primer': ['red', 'green'],
};

/** A name of the palette stands for itself, so a bench can paint a car any way it likes. */
export function paintOf(called: string): Paint {
  const own = called in PALETTE || called.startsWith('#') ? (called as Colour) : 'cream';
  return PAINTS[called] ?? [own, own];
}
