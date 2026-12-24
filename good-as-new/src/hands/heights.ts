/** How high the metal stands, for a hand that hovers over it. Rounded off, so that gliding along is smooth. */
import { Vector3 } from 'three';
import { DISH_RADIUS } from './dish.ts';
import { clamp, mix } from './ease.ts';
import type { Metal } from './tris.ts';

const CELL = 0.02;
const LOW = { x: -0.8, z: -1.98 };
const [WIDE, DEEP] = [81, 52];
/** Metres around itself a high place counts, about half a hand. */
const AROUND = 2;
/** Nothing above this is in anybody's way: that is the bonnet. */
const MOST = 1.12;
/** Nor does a hand without anything to do there go down any deeper. */
const FLOOR = 0.56;

export class Heights {
  #cells = new Float32Array(WIDE * DEEP).fill(FLOOR);

  constructor(solids: readonly Metal[], dish: Vector3) {
    const down = new Vector3(0, -1, 0);
    const from = new Vector3();
    this.#cells.forEach((_, i) => {
      const [x, z] = [LOW.x + (i % WIDE) * CELL, LOW.z + Math.floor(i / WIDE) * CELL];
      from.set(x, MOST, z);
      let high = Math.hypot(x - dish.x, z - dish.z) < DISH_RADIUS + 0.012 ? dish.y + 0.022 : FLOOR;
      for (const solid of solids) high = Math.max(high, MOST - (solid.cast(from, down, MOST - high) ?? MOST - high));
      this.#cells[i] = high;
    });
    this.#spread((all) => Math.max(...all));
    this.#spread((all) => all.reduce((sum, high) => sum + high, 0) / all.length);
  }

  #spread(from: (all: number[]) => number): void {
    this.#cells = this.#cells.map((_, i) => {
      const [x, z] = [i % WIDE, Math.floor(i / WIDE)];
      const all: number[] = [];
      for (let a = Math.max(0, x - AROUND); a <= Math.min(WIDE - 1, x + AROUND); a++)
        for (let b = Math.max(0, z - AROUND); b <= Math.min(DEEP - 1, z + AROUND); b++) if (Math.hypot(a - x, b - z) <= AROUND + 0.3) all.push(this.#cells[b * WIDE + a]!);
      return from(all);
    });
  }

  at(x: number, z: number): number {
    const [u, v] = [clamp((x - LOW.x) / CELL, 0, WIDE - 1.001), clamp((z - LOW.z) / CELL, 0, DEEP - 1.001)];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const cell = (a: number, b: number) => this.#cells[(j + b) * WIDE + i + a]!;
    return mix(mix(cell(0, 0), cell(1, 0), u - i), mix(cell(0, 1), cell(1, 1), u - i), v - j);
  }
}
