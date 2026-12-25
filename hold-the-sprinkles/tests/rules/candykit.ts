// The colours candy may have in a machine (src/render/bits.ts): for the tests that look at what lies in the inlets'
// tubes, the posts' domes and the Glazier's tank.

import { PLATES } from '../../src/content/plates.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { bitColours, deepColours, kindOf, kindOn } from '../../src/render/bits.ts';
import { linearRgb } from '../../src/render/build.ts';
import { modelsOf, sprinkleModel, toned } from '../../src/render/shapes.ts';

/** Every kind of piece there is, on the donut and on the bagel, as the machines' candy counts them (bits.ts, kindOn). */
export const EVERY_KIND: readonly number[] = PLATES.flatMap((p, plate) => p.toppings.map((_, t) => kindOn(plate, t)));

/** A colour (linear) as text, to be looked up. */
export const said = (c: ArrayLike<number>, at = 0): string => [0, 1, 2].map((k) => c[at + k].toFixed(4)).join();

/** Those of a buffer's corners. */
export const coloursIn = (col: ArrayLike<number>): Set<string> => new Set(Array.from({ length: col.length / 4 }, (_, i) => said(col, i * 4)));

/** The draught pipe up the middle of a post's dome (src/render/crewmodel.ts). */
export const PIPE = said(linearRgb('#B4BFCC'));

const known = new Map<string, Set<string>>();
/** Every colour the candy of a topping may have: each of its pieces' own on each of their faces, and what lies in the dark between them. */
export function candyMay(topping: number, safe = false): Set<string> {
  const key = `${topping} ${safe}`;
  const had = known.get(key);
  if (had) return had;
  const tp = kindOf(topping);
  const may = new Set(deepColours(topping, safe).map((c) => said(c)));
  const tones = new Set([1]);
  for (const lod of [0, 1, 2] as const) {
    for (let which = 0; which < modelsOf(tp); which++) {
      const n = sprinkleModel(tp, lod, which).getAttribute('normal').array;
      for (let i = 0; i < n.length; i += 3) tones.add(Math.hypot(n[i], n[i + 1], n[i + 2]));
    }
  }
  for (const c of bitColours(topping, safe)) for (const t of tones) may.add(said(toned(c, t, tp.finish.tones)));
  known.set(key, may);
  return may;
}

/** The toppings of which a colour is seen that no other topping has. */
export function kindsSeen(seen: Iterable<string>, safe = false): number[] {
  const all = TOPPINGS.map((_, t) => candyMay(t, safe));
  const only = [...seen].map((c) => all.flatMap((may, t) => (may.has(c) ? [t] : []))).filter((of) => of.length === 1);
  return [...new Set(only.map(([t]) => t))].sort((a, b) => a - b);
}
