/**
 * How goods lie in a basket. One after the other finds its place on what is there already, and nothing that lies there
 * moves again. Flat things lie down, bottles stand at the ends, nothing goes through the wire, and there is room for the
 * handles and for the arm under them. The basket is art/props/basket.py. No three.js here.
 */
export interface Size {
  w: number;
  h: number;
  d: number;
  /** Seen from above. */
  round?: boolean;
}

/** From the package, whose origin is the middle of its underside, to the basket, whose origin is the middle of its own. */
export interface Lying {
  x: number;
  y: number;
  z: number;
  /** A quaternion. */
  turn: readonly [number, number, number, number];
  /** 1 in the open, less down in the basket. */
  openness: number;
  /** The room it takes: middle, width, depth and top. */
  box: { x: number; z: number; w: number; d: number; top: number };
}

/** Metres, as in basket.py: rim, floor against rim, corners. */
export const BASKET = { w: 0.42, d: 0.3, h: 0.2, slim: 0.86, corner: 0.055, floor: 0.0065, wire: 0.004 };
const CELL = 0.012;
const [COLUMNS, ROWS] = [Math.ceil(BASKET.w / CELL) + 1, Math.ceil(BASKET.d / CELL) + 1];
/** Half the width of the arm under the handles, and how high goods may come there. */
const ARM = { half: 0.07, under: 0.235 };
/** The hand at its end turns towards the body: metres to the right, and from where on ahead. */
const HAND = { right: 0.17, from: 0.02 };
/** The two handles, side by side along the middle: half their width, where they begin to slope, and their height there and at their ends. */
const HANDLES = { half: 0.028, long: 0.14, under: 0.322, ends: 0.236 };
const HIGHEST = 0.4;
const S = Math.SQRT1_2;

/** Ways to lie: from w, h, d to the room it takes, and the turn. */
const WAYS = [
  { kind: 'up', take: ({ w, h, d }: Size) => [w, h, d], turn: [0, 0, 0, 1] },
  { kind: 'up', take: ({ w, h, d }: Size) => [d, h, w], turn: [0, S, 0, S] },
  // On its back.
  { kind: 'flat', take: ({ w, h, d }: Size) => [w, d, h], turn: [-S, 0, 0, S] },
  { kind: 'flat', take: ({ w, h, d }: Size) => [h, d, w], turn: [-0.5, 0.5, 0.5, 0.5] },
  // On its side.
  { kind: 'side', take: ({ w, h, d }: Size) => [h, w, d], turn: [0, 0, S, S] },
  { kind: 'side', take: ({ w, h, d }: Size) => [d, w, h], turn: [0.5, 0.5, 0.5, 0.5] },
] as const;

/** How high goods may come at a place. */
function roomAbove(x: number, z: number): number {
  let most = HIGHEST;
  if (Math.abs(z) < HANDLES.half) {
    const slope = Math.max(0, Math.abs(x) - HANDLES.long) / (BASKET.w / 2 - HANDLES.long);
    most = HANDLES.under - slope * (HANDLES.under - HANDLES.ends);
  }
  const isUnderHand = z > HAND.from && x < 0 && x > -HAND.right;
  return Math.abs(x) < ARM.half || isUnderHand ? Math.min(most, ARM.under) : most;
}

/** Whether a rectangle around x, z, or the circle in it, is inside the wire at the height y. */
export function isInside(x: number, z: number, w: number, d: number, y: number, isRound = false): boolean {
  const { slim, corner, wire, h } = BASKET;
  const size = slim + (1 - slim) * Math.min(1, Math.max(0, y / h));
  const [halfX, halfZ] = [(BASKET.w / 2) * size - wire, (BASKET.d / 2) * size - wire];
  const [farX, farZ] = [Math.abs(x) + w / 2, Math.abs(z) + d / 2];
  if (farX > halfX || farZ > halfZ) return false;
  const own = isRound ? Math.min(w / 2, corner) : 0;
  const [overX, overZ] = [farX - own - (halfX - corner), farZ - own - (halfZ - corner)];
  return overX <= 0 || overZ <= 0 || Math.hypot(overX, overZ) + own <= corner;
}

export class Contents {
  /** How high it is filled, cell by cell. */
  private readonly heights = new Float32Array(COLUMNS * ROWS).fill(BASKET.floor);

  clear(): void {
    this.heights.fill(BASKET.floor);
  }

  /** Something else was taken out: this one still lies here. */
  keep({ box: { x, z, w, d, top } }: Lying): void {
    this.cover(x, z, w, d, top);
  }

  /** The best place for one more, or null if none is left. */
  add(size: Size): Lying | null {
    const { w, h, d } = size;
    const isBottle = h > 1.9 * Math.max(w, d) && Math.min(w, d) > 0.045;
    const isFlat = Math.min(w, h, d) < 0.45 * Math.max(Math.min(w, h), Math.min(h, d), Math.min(w, d));
    let best: { x: number; y: number; z: number; way: (typeof WAYS)[number]; room: readonly number[] } | null = null;
    let least = Infinity;
    for (const way of WAYS) {
      const room = way.take(size);
      const [wide, high, deep] = room as [number, number, number];
      // A little against the shape: only then does a lower or closer place count.
      const liking = way.kind === 'up' ? (isFlat ? 0.045 : 0) : isBottle ? 0.09 : way.kind === 'side' ? 0.02 : isFlat ? 0 : 0.015;
      for (let x = -BASKET.w / 2 + wide / 2; x <= BASKET.w / 2 - wide / 2 + 1e-6; x += CELL) {
        for (let z = -BASKET.d / 2 + deep / 2; z <= BASKET.d / 2 - deep / 2 + 1e-6; z += CELL) {
          if (!isInside(x, z, wide, deep, BASKET.floor, size.round && way.kind === 'up')) continue;
          const ends = BASKET.w / 2 - Math.abs(x) - wide / 2;
          const sides = BASKET.d / 2 - Math.abs(z) - deep / 2;
          const place = liking + (isBottle ? ends * 0.35 : Math.min(ends, sides) * 0.05 + (ends + sides) * 0.03);
          // A bottle that stands is not too tall.
          const tall = isBottle && way.kind === 'up' ? 0.05 : high * 0.6;
          if (place + tall >= least) continue;
          const [y, gaps] = this.ground(x, z, wide, deep);
          const worth = place + tall + y + gaps * 1.2;
          if (worth >= least || !this.fits(x, z, wide, deep, y + high)) continue;
          least = worth;
          best = { x, y, z, way, room };
        }
      }
    }
    if (!best) return null;
    const { x, y, z, way: { turn }, room: [wide, high, deep] } = best;
    this.cover(x, z, wide as number, deep as number, y + (high as number));
    const [qx, qy, qz, qw] = turn;
    // From the middle of the box back to the middle of the underside of the package.
    const half = h / 2;
    return {
      x: x - 2 * (qx * qy - qw * qz) * half,
      y: y + (high as number) / 2 - (1 - 2 * (qx * qx + qz * qz)) * half,
      z: z - 2 * (qy * qz + qw * qx) * half,
      turn, openness: Math.min(1, 0.68 + (0.32 * (y + (high as number) * 0.7)) / BASKET.h),
      box: { x, z, w: wide as number, d: deep as number, top: y + (high as number) },
    };
  }

  private cells(x: number, z: number, wide: number, deep: number): [number, number, number, number] {
    const [left, back] = [BASKET.w / 2, BASKET.d / 2];
    return [
      Math.max(0, Math.floor((x - wide / 2 + left) / CELL + 0.2)), Math.min(COLUMNS - 1, Math.ceil((x + wide / 2 + left) / CELL - 0.2) - 1),
      Math.max(0, Math.floor((z - deep / 2 + back) / CELL + 0.2)), Math.min(ROWS - 1, Math.ceil((z + deep / 2 + back) / CELL - 0.2) - 1),
    ];
  }

  /** What it would stand on, and how much air would be under it on average. */
  private ground(x: number, z: number, wide: number, deep: number): [number, number] {
    const [x0, x1, z0, z1] = this.cells(x, z, wide, deep);
    let most = 0;
    let sum = 0;
    let count = 0;
    for (let row = z0; row <= z1; row++) {
      for (let column = x0; column <= x1; column++) {
        const height = this.heights[row * COLUMNS + column] as number;
        most = Math.max(most, height);
        sum += height;
        count++;
      }
    }
    return [most, most - sum / Math.max(1, count)];
  }

  private fits(x: number, z: number, wide: number, deep: number, top: number): boolean {
    for (const part of [-0.5, -0.25, 0, 0.25, 0.5]) {
      for (const other of [-0.5, -0.25, 0, 0.25, 0.5]) if (top > roomAbove(x + part * wide, z + other * deep)) return false;
    }
    // Long things that lie across the middle do not miss the arm between two of these points.
    return Math.abs(x) - wide / 2 >= ARM.half || top <= ARM.under;
  }

  private cover(x: number, z: number, wide: number, deep: number, top: number): void {
    const [x0, x1, z0, z1] = this.cells(x, z, wide, deep);
    for (let row = z0; row <= z1; row++) for (let at = row * COLUMNS + x0; at <= row * COLUMNS + x1; at++) this.heights[at] = Math.max(this.heights[at] as number, top);
  }
}
