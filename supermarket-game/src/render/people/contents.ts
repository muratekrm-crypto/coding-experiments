/**
 * How goods lie in a basket or in a paper bag. One after the other finds its place on what is there already, and nothing
 * that lies there moves again. Flat things lie down, bottles stand at the ends, nothing goes through the wire or the paper,
 * and there is room for the handles and for the arm under them. The basket is art/props/basket.py, the bag
 * art/goods/bag_paper.py. No three.js here.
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
  /** 1 in the open, less down in the basket or bag. */
  openness: number;
  /** The room it takes: middle, width, depth, top and underside. */
  box: { x: number; z: number; w: number; d: number; top: number; foot: number };
  litres: number;
}

/** What goods lie in, in metres. */
export interface Vessel {
  /** Of the rim, and how high it is. */
  w: number;
  d: number;
  h: number;
  /** The floor against the rim. */
  slim: number;
  /** Radius of its corners. */
  corner: number;
  /** Top of the floor. */
  floor: number;
  /** What its walls take away inside. */
  wire: number;
  /** How open the deepest place is to light. */
  deep: number;
  /** How much it matters that things lie low: much in a basket, little in a bag, where a box stands upright. */
  low: number;
  /** How much it matters that things lie away from whoever packs: over the front of a bag one sees only what stands at its far side. */
  away: number;
  /** Things look at whoever stands behind it and packs, instead of out of its front. */
  isPackedFromBehind: boolean;
  /** How high goods may come at a place. */
  roomAbove(x: number, z: number): number;
  /** Half the width of what hangs across its middle, and how high goods may come there. */
  arm: { half: number; under: number };
}

const CELL = 0.012;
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

/** As in basket.py. */
export const BASKET: Vessel = {
  w: 0.42, d: 0.3, h: 0.2, slim: 0.86, corner: 0.055, floor: 0.0065, wire: 0.004, deep: 0.68, low: 0.6, away: 0, isPackedFromBehind: false, arm: ARM,
  roomAbove(x, z) {
    let most = HIGHEST;
    if (Math.abs(z) < HANDLES.half) {
      const slope = Math.max(0, Math.abs(x) - HANDLES.long) / (BASKET.w / 2 - HANDLES.long);
      most = HANDLES.under - slope * (HANDLES.under - HANDLES.ends);
    }
    const isUnderHand = z > HAND.from && x < 0 && x > -HAND.right;
    return Math.abs(x) < ARM.half || isUnderHand ? Math.min(most, ARM.under) : most;
  },
};

/** The two cords of the bag meet over its middle: half their width, and their height there and at the rim. */
const CORDS = { half: 0.06, under: 0.346, rim: 0.268 };
/** As in bag_paper.py. What stands at its ends looks out at the top. */
export const BAG: Vessel = {
  w: 0.255, d: 0.165, h: 0.272, slim: 1, corner: 0, floor: 0.002, wire: 0.006, deep: 0.45, low: 0.15, away: 0.04, isPackedFromBehind: true, arm: { half: CORDS.half, under: CORDS.under },
  roomAbove: (x, z) => (Math.abs(x) < CORDS.half ? CORDS.under - (CORDS.under - CORDS.rim) * Math.min(1, Math.abs(z) / 0.078) : 0.375),
};

/** Which shape of the bag suits what is in it: it gains a belly as it fills. */
export function bagShape(lying: Iterable<Lying | null>): 'shopping_bag' | 'shopping_bag_half' | 'shopping_bag_full' {
  let [litres, top] = [0, 0];
  for (const one of lying) {
    if (!one) continue;
    litres += one.litres;
    top = Math.max(top, one.box.top);
  }
  if (litres > 3.6) return 'shopping_bag_full';
  // The sides of an empty bag are drawn in above this height.
  return litres > 1.6 || top > 0.115 ? 'shopping_bag_half' : 'shopping_bag';
}

/** Whether a rectangle around x, z, or the circle in it, is inside the walls at the height y. */
export function isInside(x: number, z: number, w: number, d: number, y: number, isRound = false, vessel = BASKET): boolean {
  const { slim, corner, wire, h } = vessel;
  const size = slim + (1 - slim) * Math.min(1, Math.max(0, y / h));
  const [halfX, halfZ] = [(vessel.w / 2) * size - wire, (vessel.d / 2) * size - wire];
  const [farX, farZ] = [Math.abs(x) + w / 2, Math.abs(z) + d / 2];
  if (farX > halfX || farZ > halfZ) return false;
  const own = isRound ? Math.min(w / 2, corner) : 0;
  const [overX, overZ] = [farX - own - (halfX - corner), farZ - own - (halfZ - corner)];
  return overX <= 0 || overZ <= 0 || Math.hypot(overX, overZ) + own <= corner;
}

/** Half a turn more, around the vertical. */
const turnedAround = ([x, y, z, w]: Lying['turn']): Lying['turn'] => [z, w, -x, -y];

/** Where the top of a thing is held against what is above it: ends, middle and halfway. What lies across the middle is held against the arm as well. */
const PARTS = [-0.5, -0.25, 0, 0.25, 0.5];

const lightAt = ({ deep, h }: Vessel, foot: number, top: number): number => Math.min(1, deep + ((1 - deep) * (foot + (top - foot) * 0.7)) / h);

/** So many metres down, and no further than onto the floor. */
function lower(lying: Lying, by: number, vessel: Vessel): void {
  const { box } = lying;
  const sinks = Math.min(by, box.foot - vessel.floor);
  lying.y -= sinks;
  box.top -= sinks;
  box.foot -= sinks;
  lying.openness = lightAt(vessel, box.foot, box.top);
}

export class Contents {
  private readonly vessel: Vessel;
  private readonly columns: number;
  private readonly rows: number;
  /** How high it is filled, cell by cell. */
  private readonly heights: Float32Array;

  constructor(vessel = BASKET) {
    this.vessel = vessel;
    this.columns = Math.ceil(vessel.w / CELL) + 1;
    this.rows = Math.ceil(vessel.d / CELL) + 1;
    this.heights = new Float32Array(this.columns * this.rows).fill(vessel.floor);
  }

  clear(): void {
    this.heights.fill(this.vessel.floor);
  }

  /** Something else was taken out: this one still lies here. */
  keep({ box }: Lying): void {
    this.cover(box);
  }

  /**
   * The best place for one more, or null if none is left. A bag holds more than one can see in it: with `others` those give way
   * and sink, the lowest ones into each other, until there is room on top of them.
   */
  add(size: Size, others?: Iterable<Lying | null>): Lying | null {
    const found = this.look(size, false);
    if (found || !others) return found;
    const lying = this.look(size, true);
    if (!lying) return null;
    const { x, z, w, d, top } = lying.box;
    const sinks = this.over(x, z, w, d, top);
    this.sink(sinks);
    for (const one of others) if (one) lower(one, sinks, this.vessel);
    lower(lying, sinks, this.vessel);
    this.cover(lying.box);
    return lying;
  }

  /** Metres that it is too high for its place. */
  private over(x: number, z: number, wide: number, deep: number, top: number): number {
    const { vessel } = this;
    let most = Math.abs(x) - wide / 2 >= vessel.arm.half ? 0 : Math.max(0, top - vessel.arm.under);
    for (const part of PARTS) for (const other of PARTS) most = Math.max(most, top - vessel.roomAbove(x + part * wide, z + other * deep));
    return most;
  }

  private sink(by: number): void {
    for (let i = 0; i < this.heights.length; i++) this.heights[i] = Math.max(this.vessel.floor, (this.heights[i] as number) - by);
  }

  /** `isPressed`: it may be too high. */
  private look(size: Size, isPressed: boolean): Lying | null {
    const { vessel } = this;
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
      for (let x = -vessel.w / 2 + wide / 2; x <= vessel.w / 2 - wide / 2 + 1e-6; x += CELL) {
        for (let z = -vessel.d / 2 + deep / 2; z <= vessel.d / 2 - deep / 2 + 1e-6; z += CELL) {
          if (!isInside(x, z, wide, deep, vessel.floor, size.round && way.kind === 'up', vessel)) continue;
          const ends = vessel.w / 2 - Math.abs(x) - wide / 2;
          const sides = vessel.d / 2 - Math.abs(z) - deep / 2;
          const place = liking + (isBottle ? ends * 0.35 : Math.min(ends, sides) * 0.05 + (ends + sides) * 0.03) - z * vessel.away;
          // A bottle that stands is not too tall.
          const tall = isBottle && way.kind === 'up' ? 0.05 : high * vessel.low;
          if (place + tall >= least) continue;
          const [y, gaps] = this.ground(x, z, wide, deep);
          const worth = place + tall + y + gaps * 1.2;
          if (worth >= least || (!isPressed && this.over(x, z, wide, deep, y + high) > 0)) continue;
          least = worth;
          best = { x, y, z, way, room };
        }
      }
    }
    if (!best) return null;
    const { x, y, z, way, room: [wide, high, deep] } = best;
    const box = { x, z, w: wide as number, d: deep as number, top: y + (high as number), foot: y };
    if (!isPressed) this.cover(box);
    const turn = vessel.isPackedFromBehind ? turnedAround(way.turn) : way.turn;
    const [qx, qy, qz, qw] = turn;
    // From the middle of the box back to the middle of the underside of the package.
    const half = h / 2;
    return {
      x: x - 2 * (qx * qy - qw * qz) * half,
      y: y + (high as number) / 2 - (1 - 2 * (qx * qx + qz * qz)) * half,
      z: z - 2 * (qy * qz + qw * qx) * half,
      turn, openness: lightAt(vessel, y, y + (high as number)),
      box,
      litres: w * h * d * 1000,
    };
  }

  private cells(x: number, z: number, wide: number, deep: number): [number, number, number, number] {
    const { vessel } = this;
    const [left, back] = [vessel.w / 2, vessel.d / 2];
    return [
      Math.max(0, Math.floor((x - wide / 2 + left) / CELL + 0.2)), Math.min(this.columns - 1, Math.ceil((x + wide / 2 + left) / CELL - 0.2) - 1),
      Math.max(0, Math.floor((z - deep / 2 + back) / CELL + 0.2)), Math.min(this.rows - 1, Math.ceil((z + deep / 2 + back) / CELL - 0.2) - 1),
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
        const height = this.heights[row * this.columns + column] as number;
        most = Math.max(most, height);
        sum += height;
        count++;
      }
    }
    return [most, most - sum / Math.max(1, count)];
  }

  private cover({ x, z, w, d, top }: Lying['box']): void {
    const [x0, x1, z0, z1] = this.cells(x, z, w, d);
    for (let row = z0; row <= z1; row++) for (let at = row * this.columns + x0; at <= row * this.columns + x1; at++) this.heights[at] = Math.max(this.heights[at] as number, top);
  }
}
