/**
 * Puts the holes where the bubbles and the beans are: how far the walls are, and which way the gap runs that opens for each of them.
 * Pure: no DOM, no Pixi.
 */
import { COLS, type Floor } from './floor.ts';
import { BEAN, BUBBLE, digHole, GAP, HOLE, LEAST, MAX_HOLES, REACH, type HoleSpec } from './holes.ts';

export interface Bubble {
  x: number;
  y: number;
  r: number;
  /** Any number that stays the same: makes them wobble differently, and tells which way each of them is going. */
  seed?: number;
}

/** When it has moved by this part of its radius a bubble has as good as forgotten where it was going before. */
const TURN = 0.7;
/** The shortest gap, for a bubble that is just turning. */
const SHORT = 0.24;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Distance to a wall, and the way from it into the bus. */
interface Wall {
  far: number;
  x: number;
  y: number;
}

export class Digger {
  /**
   * Which way each bubble has been going: as a line and not as an arrow, that is with the angle doubled. The gap in the crowd opens along
   * it, so people part before the bubble and close behind it, instead of changing from one side to the other.
   */
  private readonly ways = new Map<number, { x: number; y: number; c: number; s: number; seen: boolean }>();
  private readonly walls: Wall[] = [0, 1, 2, 3].map(() => ({ far: 0, x: 0, y: 0 }));

  /** Fills `holes`, and returns how many there are. */
  dig(floor: Floor, holes: Float32Array, bubbles: readonly Bubble[], beans: readonly Bubble[]): number {
    const { ways } = this;
    let c = 0;
    for (const way of ways.values()) way.seen = false;
    for (const b of bubbles) if (c < MAX_HOLES && b.r > 0.5) this.one(floor, holes, c++, b, BUBBLE);
    for (const b of beans) if (c < MAX_HOLES && b.r > 0.5) this.one(floor, holes, c++, b, BEAN);
    for (const [id, way] of ways) if (!way.seen) ways.delete(id);
    return c;
  }

  private one(floor: Floor, holes: Float32Array, at: number, b: Bubble, kind: number): void {
    const v = floor.unbend(b.x, b.y);
    const u = floor.column(v);
    const i = Math.min(COLS - 2, Math.floor(u));
    const slope = (s: Float64Array): number => s[i]! + (s[i + 1]! - s[i]!) * (u - i);
    const [a, d] = [slope(floor.slopeT), slope(floor.slopeB)];
    const [ca, cd] = [1 / Math.sqrt(1 + a * a), 1 / Math.sqrt(1 + d * d)];
    const put = (w: Wall, far: number, x: number, y: number): void => void ((w.far = far), (w.x = x), (w.y = y));
    const { walls } = this;
    put(walls[0]!, (b.y - floor.roofAt(u)) * ca, -a * ca, ca);
    put(walls[1]!, (floor.floorAt(u) - b.y) * cd, d * cd, -cd);
    put(walls[2]!, v - floor.lo, 1, 0);
    put(walls[3]!, floor.hi - v, -1, 0);
    let w = walls[0]!;
    let next = Infinity;
    for (let k = 1; k < 4; k++) {
      const o = walls[k]!;
      if (o.far < w.far) {
        next = w.far;
        w = o;
      } else if (o.far < next) next = o.far;
    }
    const seed = b.seed ?? 0;
    const spec: HoleSpec = { x: b.x, y: b.y, r: b.r, kind, seed };
    if (kind === BUBBLE) this.aim(b, seed, w, smooth(1, 1.3, w.far / Math.max(LEAST * b.r, Math.min(REACH * b.r, next))), spec);
    digHole(spec, w.far, w.x, w.y, holes, at * HOLE, next);
  }

  /** `free` = 0: so close to a wall that the gap can only run along it, or straight away from it. */
  private aim(b: Bubble, seed: number, w: Wall, free: number, o: HoleSpec): void {
    const { ways } = this;
    let way = ways.get(seed);
    if (!way) ways.set(seed, (way = { x: b.x, y: b.y, c: 1, s: 0, seen: true }));
    way.seen = true;
    const [dx, dy] = [b.x - way.x, b.y - way.y];
    const l = Math.sqrt(dx * dx + dy * dy);
    if (l > 0.002 * b.r) {
      const k = Math.min(1, l / (b.r * TURN));
      way.c += ((dx * dx - dy * dy) / (l * l) - way.c) * k;
      way.s += ((2 * dx * dy) / (l * l) - way.s) * k;
    }
    way.x = b.x;
    way.y = b.y;
    // Seen from the wall.
    const [wc, ws] = [w.x * w.x - w.y * w.y, 2 * w.x * w.y];
    const along = way.c * wc + way.s * ws;
    const askew = (way.s * wc - way.c * ws) * free;
    const half = Math.atan2(askew, along) / 2;
    const [hc, hs] = [Math.cos(half), Math.sin(half)];
    o.ux = w.x * hc - w.y * hs;
    o.uy = w.y * hc + w.x * hs;
    o.gap = GAP * Math.max(SHORT, Math.min(1, Math.sqrt(along * along + askew * askew)));
  }
}
