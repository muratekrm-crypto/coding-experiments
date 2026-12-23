import type { Belly } from '../acts/dough.ts';
import { apart, wayOut } from '../acts/air.ts';

export interface Spot {
  x: number;
  y: number;
}
type Pocket = Pick<Belly['pockets'][number], 'x' | 'y' | 'r'>;

const inside = (x: number): number => Math.min(0.99, Math.max(0.01, x));

/** Where to press so that this pocket goes out by the shortest way: right behind it. Follow it there, and out it is. */
export function behind(p: Pocket, vents: readonly number[]): Spot {
  const out = wayOut(p.x, p.y, vents);
  // Under the vent, not through the roof: whoever aims too high pushes it down again.
  const to = { x: out.x, y: out.via < 0 ? out.y : Math.max(p.y, 1 - p.r) };
  const d = Math.max(1e-6, apart(p.x, p.y, to.x, to.y));
  const back = 0.08 + 0.5 * p.r;
  return { x: inside(p.x - ((to.x - p.x) / d) * back), y: inside(p.y - ((to.y - p.y) / d) * back) };
}

/** From one place towards another, but not further than so many belly heights. */
export function towards(from: Spot, to: Spot, most: number): Spot {
  const d = apart(from.x, from.y, to.x, to.y);
  const k = d > most ? most / d : 1;
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}

/** The biggest pocket, if it is worth the trouble. */
export const worst = (belly: Belly, least: number): Belly['pockets'][number] | undefined =>
  belly.pockets.filter((p) => p.share >= least).sort((a, b) => b.share - a.share)[0];
