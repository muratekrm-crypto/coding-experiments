/** What lies on a car while somebody works on it: a dish for bolts, a cloth for hands and parts, and what they lie on. */
import type { BufferGeometry, Vector3 } from 'three';
import { clamp } from './ease.ts';
import { clothShape } from './things.ts';
import type { Towel } from './things.ts';
import { netOver } from './tris.ts';
import type { Ground } from './tris.ts';

/** Metres of a cell of cloth, and between two places where somebody looks what is under it: so many to a cell. */
const [WEAVE, FINER] = [0.012, 3];
const FINE = WEAVE / FINER;
/** No cloth hangs lower than this into a gap, and nothing that high is under it. */
const [HANGS, OVER] = [0.797, 1];
/** Nor does a patch of metal count that is lower than this. */
const DEEPEST = 0.6;

/** The highest point of still metal in a round patch. */
export function highest(metal: Ground, x: number, z: number, r: number): number {
  const wide = Math.floor((2 * r) / FINE + 1e-6) + 1;
  const net = netOver({ x: x - r, z: z - r }, 0, FINE, wide, wide, [DEEPEST, OVER]);
  metal.tops(net);
  let most = DEEPEST;
  for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) if (Math.hypot(i * FINE - r, j * FINE - r) <= r + 1e-9) most = Math.max(most, net.high[j * wide + i]!);
  return most > DEEPEST ? most : 0;
}

/** How high a cloth is held up, cell by cell: by the highest that a round patch as wide as a cell each way has under it. */
function heldUp(metal: Ground, { x, z }: Vector3, turn: number, columns: number, rows: number): (i: number, j: number) => number {
  const [across, along] = [Math.cos(turn), Math.sin(turn)];
  // The first knot of the net is a cell further out than the first cell, for the patch round that.
  const [a, b] = [-(columns + 1) * WEAVE, -(rows + 1) * WEAVE];
  const [wide, deep] = [2 * (columns + 1) * FINER + 1, 2 * (rows + 1) * FINER + 1];
  const net = netOver({ x: x + a * across + b * along, z: z - a * along + b * across }, turn, FINE, wide, deep, [HANGS, OVER]);
  metal.tops(net);
  const cells = new Float64Array((2 * columns + 1) * (2 * rows + 1));
  for (let j = 0, cell = 0; j <= 2 * rows; j++) for (let i = 0; i <= 2 * columns; i++, cell++) {
    let most = HANGS;
    for (let n = -FINER; n <= FINER; n++) for (let m = -FINER; m <= FINER; m++) {
      if (m * m + n * n > FINER * FINER) continue;
      most = Math.max(most, net.high[((j + 1) * FINER + n) * wide + (i + 1) * FINER + m]!);
    }
    cells[cell] = most;
  }
  return (i, j) => cells[(clamp(j, -rows, rows) + rows) * (2 * columns + 1) + clamp(i, -columns, columns) + columns]!;
}

/** A cloth that lies on whatever is under it, but bridges the gaps. */
export function clothOver(metal: Ground, middle: Vector3, turn: number, { wide, deep }: { readonly wide: number; readonly deep: number }, towel: Towel): BufferGeometry {
  const [columns, rows] = [wide, deep].map((side) => Math.ceil(side / 2 / WEAVE) + 2) as [number, number];
  const at = heldUp(metal, middle, turn, columns, rows);
  return clothShape(wide, deep, (x, z) => {
    let sum = 0;
    let much = 0;
    // Towards the higher ones, as cloth hangs from what it touches.
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const high = at(Math.round((x + i * WEAVE) / WEAVE), Math.round((z + j * WEAVE) / WEAVE));
      const pull = Math.exp((high - 0.8) * 250);
      sum += high * pull;
      much += pull;
    }
    return sum / much;
  }, towel);
}

// ---- Where parts lie ------------------------------------------------------------------------------

/** What parts are put on. On the cloth one sees them; what is too big for it goes to the trolley, and what is too big for that stands beside it. */
export type On = 'cloth' | 'trolley' | 'floor';

/** A part that lies there. */
export interface Lying {
  readonly what: string;
  readonly on: On;
  /** Its middle: metres along the long side of what it lies on, and across it, towards whoever works there. */
  readonly x: number;
  readonly z: number;
  /** Radians it is turned about the vertical, on top of how it lies. */
  readonly spin: number;
  /** Metres it takes up along x and z. */
  readonly wide: number;
  readonly deep: number;
  /** A hose or a wire. */
  readonly soft: boolean;
  /** On how many others it lies. */
  readonly over: number;
}

interface Row {
  readonly on: On;
  /** Metres from its middle to its ends, and to its edges. */
  readonly long: number;
  readonly deep: number;
  /** Middles of the rows things are laid in, across it. */
  readonly rows: readonly number[];
  /** Metres it may stick out over an edge, and those of a hose or a wire. */
  readonly over: number;
  readonly hangs: number;
}

const ROWS: readonly Row[] = [
  { on: 'cloth', long: 0.13, deep: 0.066, rows: [0], over: 0.028, hangs: 0.03 },
  { on: 'trolley', long: 0.31, deep: 0.2, rows: [-0.1, 0.1], over: 0.05, hangs: 0.1 },
  { on: 'floor', long: 0.9, deep: 0.3, rows: [0], over: 0.3, hangs: 0.3 },
];
/** Metres between two things. */
const APART = 0.012;
/** Share of a wire that may lie over others: nobody lays out four of them side by side, and in the end they are one heap. */
const HEAPS = [0.5, 1] as const;
/** Radians nobody lays anything down straighter than. */
const ASKEW = 0.13;

/**
 * Parts in the order in which they came off, from left to right, each beside the one before. Nobody has to
 * remember where anything was: the last one is the first to go back.
 */
export class Layout {
  readonly #lying: Lying[] = [];

  /** Everything that lies somewhere, the first to have come off first. */
  get all(): readonly Lying[] {
    return this.#lying;
  }

  of(what: string): Lying | null {
    return this.#lying.find((one) => one.what === what) ?? null;
  }

  /** Finds a place for something of that size, long side across if it fits. `big` things never go on the cloth, and what `hangs` may lie over its edges. */
  place(what: string, [wide, deep]: readonly [number, number], { big = false, hangs = false } = {}): Lying {
    this.take(what);
    for (const { on, long, deep: half, rows, over: hard, hangs: soft } of ROWS) {
      const over = hangs ? soft : hard;
      if (on === 'cloth' && big) continue;
      for (const heap of hangs ? HEAPS : [0]) for (const spin of wide > deep ? [Math.PI / 2, 0] : [0, Math.PI / 2]) {
        const [w, d] = spin === 0 ? [wide, deep] : [deep, wide];
        if (d > 2 * (rows.length === 1 ? half : half / 2) + 2 * over || w > 2 * long + over) continue;
        for (const z of rows) {
          const x = this.#room(on, z, w, long, heap, hangs ? over : 0);
          if (x !== null) return this.#put({ what, on, x, z, spin, wide: w, deep: d, soft: hangs });
        }
      }
    }
    // More than anybody has room for: on top of the rest.
    return this.#put({ what, on: 'floor', x: 0, z: 0, spin: 0, wide, deep, soft: hangs });
  }

  #put(one: Omit<Lying, 'over'>): Lying {
    const under = this.#lying.filter(({ on, x, z, wide, deep }) => on === one.on && Math.abs(x - one.x) < (wide + one.wide) / 2 && Math.abs(z - one.z) < (deep + one.deep) / 2);
    const lying = { ...one, spin: one.spin + ASKEW * Math.sin(5 * this.#lying.length + 1), over: Math.max(0, ...under.map(({ over }) => over + 1)) };
    this.#lying.push(lying);
    return lying;
  }

  /** The first gap from the left that is wide enough: +x is the left of whoever works there. What `hangs` may lie so far over the right end. */
  #room(on: On, z: number, wide: number, long: number, heap: number, hangs: number): number | null {
    const others = this.#lying.filter((one) => one.on === on && Math.abs(one.z - z) < 0.05 && (heap < 1 || !one.soft)).sort((a, b) => b.x - a.x);
    if (wide > 2 * long) return others.length === 0 ? 0 : null;
    let from = long;
    for (const other of [...others, null]) {
      const apart = heap > 0 && other?.soft === true ? -heap * Math.min(wide, other.wide) : APART;
      const to = other === null ? -long - hangs : other.x + other.wide / 2 + apart;
      if (from - to >= wide) return from - wide / 2;
      if (other !== null) from = Math.min(from, other.x - other.wide / 2 - apart);
    }
    return null;
  }

  take(what: string): void {
    const i = this.#lying.findIndex((one) => one.what === what);
    if (i >= 0) this.#lying.splice(i, 1);
  }

  /** What lies there turns out to be another one of its kind. */
  rename(what: string, now: string): void {
    const i = this.#lying.findIndex((one) => one.what === what);
    if (i >= 0) this.#lying[i] = { ...this.#lying[i]!, what: now };
  }

  clear(): void {
    this.#lying.length = 0;
  }
}
