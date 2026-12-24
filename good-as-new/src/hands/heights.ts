/** How high the metal stands, for a hand that hovers over it. Rounded off, so that gliding along is smooth. */
import type { Vector3 } from 'three';
import { DISH_RADIUS } from './dish.ts';
import { clamp, mix } from './ease.ts';
import { netOver } from './tris.ts';
import type { Ground } from './tris.ts';

const CELL = 0.02;
const LOW = { x: -0.8, z: -1.98 };
const [WIDE, DEEP] = [81, 52];
/** Metres around itself a high place counts, about half a hand. */
const AROUND = 2;
/** Nothing above this is in anybody's way: that is the bonnet. */
const MOST = 1.12;
/** Nor does a hand without anything to do there go down any deeper. */
const FLOOR = 0.56;

/** The knots of a round patch as wide as that, as steps to the side and on. */
const PATCH = Array.from({ length: (2 * AROUND + 1) ** 2 }, (_, i) => [(i % (2 * AROUND + 1)) - AROUND, Math.floor(i / (2 * AROUND + 1)) - AROUND] as const)
  .filter(([a, b]) => Math.hypot(a, b) <= AROUND + 0.3);

export class Heights {
  #cells: Float64Array;

  constructor(solids: readonly Ground[], dish: Vector3) {
    const net = netOver(LOW, 0, CELL, WIDE, DEEP, [FLOOR, MOST]);
    for (const solid of solids) solid.tops(net);
    this.#cells = net.high.map((high, i) => {
      const [x, z] = [LOW.x + (i % WIDE) * CELL, LOW.z + Math.floor(i / WIDE) * CELL];
      return Math.hypot(x - dish.x, z - dish.z) < DISH_RADIUS + 0.012 ? Math.max(high, dish.y + 0.022) : high;
    });
    // First as high as the highest near it, and then without its corners.
    this.#spread((most, high) => Math.max(most, high), (most) => most);
    this.#spread((sum, high) => sum + high, (sum, n) => sum / n);
  }

  #spread(adds: (all: number, high: number) => number, ends: (all: number, n: number) => number): void {
    const from = this.#cells;
    this.#cells = from.map((_, i) => {
      const [x, z] = [i % WIDE, Math.floor(i / WIDE)];
      let [all, n] = [0, 0];
      for (const [a, b] of PATCH) {
        if (x + a < 0 || x + a >= WIDE || z + b < 0 || z + b >= DEEP) continue;
        all = adds(all, from[(z + b) * WIDE + x + a]!);
        n++;
      }
      return ends(all, n);
    });
  }

  at(x: number, z: number): number {
    const [u, v] = [clamp((x - LOW.x) / CELL, 0, WIDE - 1.001), clamp((z - LOW.z) / CELL, 0, DEEP - 1.001)];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const cell = (a: number, b: number) => this.#cells[(j + b) * WIDE + i + a]!;
    return mix(mix(cell(0, 0), cell(1, 0), u - i), mix(cell(0, 1), cell(1, 1), u - i), v - j);
  }
}
