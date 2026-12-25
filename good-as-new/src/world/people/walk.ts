/**
 * Ways on foot: round what stands in the shop, round an open door, and round each other.
 *
 *     const ways = new Ways(FLOOR);
 *     ways.meets(hayri, () => hayri.puppet.position);
 *     ways.meets('you', () => player.position);
 *     ways.block('door', { kind: 'wall', a: [-0.8, -0.54], b: [-1.42, -0.2] });   // null when it is shut again
 *     new Person(mould, { around: { ways, … } });
 *
 * Whoever plans keeps an arm's length from things if there is room, and squeezes past if there
 * isn't. People are no part of the first plan, because they will be somewhere else by then: `ahead`
 * tells a walker who is in front of him right now. `Actor.walk` goes round whoever stands, and of
 * two who meet one steps into a `nook` until the other has passed. You always go first. Where the way
 * round is a long one, whoever stands there is asked to make room (`asks`, `makes_room`).
 */
import { Box3, Vector3 } from 'three';
import type { Object3D } from 'three';
import { Floor } from '../camera/floor.ts';
import type { FloorPlan, Solid } from '../camera/floor.ts';
import type { Met, Paths } from './clips/actor.ts';
import { Path, ahead, flat } from './puppet-moves.ts';

const CELL = 0.1;
/** From the middle of him to a thing: the least, and what he likes. */
const TIGHT = 0.29;
const EASY = 0.46;
/** From the middle of him to the middle of somebody else. */
const APART = 0.56;
/** Half of the lane that you want for yourself, and that with half of somebody who stands beside it. */
const [LANE, BESIDE_IT] = [0.3, 0.5] as const;
/** Shoulder past shoulder, with a hand on somebody's back. */
const PAST = 0.42;
/** So near somebody is that he can't be overlooked. */
const BESIDE = 1.3;
/** Metres of his way that one step commits somebody to, with the one that ends it. */
const STEP = 0.8;
/** Past somebody, shoulder to shoulder: any nearer is through him. */
const SQUEEZES = 0.38;
/** Whoever walks as near as this, one lets by before one sets out oneself. */
const NEAR_BY = 2.6;
const TALL = 1.7;
/** Farther than this nobody in the street walks in one go; a search that finds nothing has to end. */
const MOST = 24_000;
/** Metres that somebody goes to let somebody else through. */
const ROOM = 4.5;

/** Where everybody else is, and how far one keeps from them. */
interface Others {
  readonly at: readonly Vector3[];
  readonly apart: number;
  /** Where you are, if you are one of them. */
  readonly you?: Vector3 | null;
  /** It is you who goes there: only how far it is counts, and there has to be room for you. */
  readonly lane?: true;
}

const at = (i: number): number => i * CELL;
const cell = (x: number): number => Math.round(x / CELL);
const key = (i: number, j: number): number => (i + 4096) * 8192 + (j + 4096);

/** What is nearest comes out first. */
class Queue {
  readonly #of: { key: number; cost: number }[] = [];

  get empty(): boolean {
    return this.#of.length === 0;
  }

  push(item: { key: number; cost: number }): void {
    const of = this.#of;
    let i = of.push(item) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (of[up]!.cost <= item.cost) break;
      of[i] = of[up]!;
      i = up;
    }
    of[i] = item;
  }

  pop(): number {
    const of = this.#of;
    const first = of[0]!;
    const last = of.pop()!;
    if (of.length > 0) {
      let i = 0;
      for (;;) {
        let down = i * 2 + 1;
        if (down >= of.length) break;
        if (down + 1 < of.length && of[down + 1]!.cost < of[down]!.cost) down++;
        if (of[down]!.cost >= last.cost) break;
        of[i] = of[down]!;
        i = down;
      }
      of[i] = last;
    }
    return first.key;
  }
}

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** What is still before him of a way: of corners that he is round already there are none to come. */
function ahead_of(from: Vector3, line: readonly Vector3[]): readonly Vector3[] {
  let [next, least] = [0, Infinity];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const [x, z] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((from.x - a.x) * x + (from.z - a.z) * z) / Math.max(1e-6, x * x + z * z)));
    const far = Math.hypot(a.x + x * t - from.x, a.z + z * t - from.z);
    if (far <= least + 1e-6) [next, least] = [i, far];
  }
  return line.slice(next);
}

export class Ways implements Paths {
  readonly #plan: FloorPlan;
  readonly #blocks = new Map<string, Solid>();
  readonly #asked = new Map<unknown, { who: unknown; line: readonly Vector3[] }>();
  readonly #people = new Map<unknown, { where: () => Vector3 | null; still: () => boolean }>();
  /** What a step into a cell costs, for as long as nothing is moved. */
  readonly #costs = new Map<number, number>();
  /** Whether there is room for you. */
  readonly #lane = new Map<number, boolean>();
  #floor: Floor;

  constructor(plan: FloorPlan) {
    this.#plan = plan;
    this.#floor = new Floor(plan);
  }

  /** Something that isn't always in the way: an open door, a car on another dock. */
  block(name: string, solid: Solid | null): void {
    if (solid === null) {
      if (!this.#blocks.delete(name)) return;
    } else this.#blocks.set(name, solid);
    this.#costs.clear();
    this.#lane.clear();
    this.#floor = new Floor({ ...this.#plan, solids: [...this.#plan.solids, ...this.#blocks.values()] });
  }

  /** Everything that is in the way just now, without people. */
  get solids(): readonly Solid[] {
    return this.#floor.plan.solids;
  }

  /** Somebody who stands or walks about here, and where; `null` while he is away. A `Person` knows himself whether he stands. */
  meets(who: unknown, where: () => Vector3 | null, still = (): boolean => (who as { still?: boolean }).still === true): void {
    this.#people.set(who, { where, still });
  }

  forget(who: unknown): void {
    this.#people.delete(who);
    this.#asked.delete(who);
  }

  /** Does a body of this size fit here? */
  fits(x: number, z: number, radius = TIGHT): boolean {
    const body = { x, z, vx: 0, vz: 0 };
    this.#floor.move(body, 0, 0, 1 / 60, { radius, feet: this.#floor.height(x, z), tall: TALL });
    return Math.hypot(body.x - x, body.z - z) < 1e-4;
  }

  /**
   * Corners from here to there, or to as near as one gets. The last one is the place itself, unless
   * somebody stands on it. `round`: also round everybody where he is now. You are gone round from the
   * beginning if you stand there, because nobody knows whether you ever go away again. `past`: they have
   * made room for him as well as they could, and he turns his shoulder.
   */
  way(who: unknown, from: Vector3, to: Vector3, round = false, past = false): Vector3[] {
    const all = this.others(who);
    const near = all.filter((p) => flatly(p, to) < APART);
    // Whoever stands right beside him he sees before he sets out. All others may have gone by the time he is there.
    const beside = [...this.#people].flatMap(([other, { where, still }]) => {
      const p = other === who || !still() ? null : where();
      return p !== null && flatly(p, from) < BESIDE && !near.some((one) => flatly(p, one) < CELL) ? [p] : [];
    });
    const stands = this.stood();
    const you = this.#people.get('you')?.where() ?? null;
    const search = (at: readonly Vector3[]) => {
      const others = { at, apart: past ? PAST : APART, you };
      return { others, ...this.#search(this.#nearest(from, others), this.#nearest(to, others), others) };
    };
    const seen = [...near, ...beside];
    let found = search(round ? all : stands === null || seen.some((p) => flatly(p, stands) < CELL) ? seen : [...seen, stands]);
    if (!round && !found.whole) found = search(near);
    const { others, cells, whole } = found;
    const taken = near.length > 0;
    const points = this.#pulled(cells, others).map(([x, z]) => new Vector3(x, 0, z));
    // Whoever stands close to something first takes a step away from it; whoever is free just goes.
    if (flatly(points[0] as Vector3, from) < CELL) points.shift();
    if (whole && !taken) {
      if (points.length > 0 && flatly(points.at(-1) as Vector3, to) < CELL * 1.5) points.pop();
      points.push(to.clone().setY(0));
    }
    if (points.length === 0) points.push(from.clone().setY(0));
    return this.#careful(from, points);
  }

  /** The way that you have from here to there, round whoever stands at one of these places. Null if there is none, or only one longer than `most`. */
  yours(from: Vector3, to: Vector3, round: readonly Vector3[], most = Infinity): { readonly long: number; readonly points: readonly Vector3[] } | null {
    const others: Others = { at: round, apart: BESIDE_IT, lane: true };
    const { cells, whole } = this.#search(this.#nearest(from, others), this.#nearest(to, others), others, most / CELL);
    if (!whole) return null;
    const points = this.#pulled(cells, others).map(([x, z]) => new Vector3(x, 0, z));
    return { long: points.reduce((sum, p, i) => sum + (i === 0 ? 0 : flatly(p, points[i - 1]!)), 0), points };
  }

  stood(): Vector3 | null {
    const you = this.#people.get('you');
    return you?.still() === true ? you.where() : null;
  }

  /** Is there nobody else on this place? */
  free(who: unknown, place: Vector3): boolean {
    return this.others(who).every((p) => flatly(p, place) >= APART);
  }

  /** Whoever the next step along a way leads into, wherever he looks. Not through anybody, but away from everybody. */
  into(who: unknown, from: Vector3, line: readonly Vector3[]): Met | null {
    const points = [from.clone().setY(0), ...ahead_of(from, line)];
    const way = new Path(points);
    if (way.length < 0.15) return null;
    let first = true;
    for (const [other, { where, still }] of this.#people) {
      if (other === who) first = false;
      const p = other === who ? null : where();
      if (p === null) continue;
      const far = (to: Vector3): number => Math.hypot(p.x - to.x, p.z - to.z);
      const now = far(points[0]!);
      let least = Infinity;
      for (let at = 0.15; at < STEP && at <= way.length; at += 0.15) least = Math.min(least, far(way.at(at)));
      if (least < SQUEEZES && least < now - 0.01) return { who: other, at: () => (where() ?? p).clone(), room: now - PAST, first: other === 'you' || first, stands: still() };
    }
    return null;
  }

  /** Everybody else who is walking. `first` as in `ahead`. */
  walking(who: unknown): { readonly who: unknown; readonly at: Vector3; readonly first: boolean }[] {
    const all: { who: unknown; at: Vector3; first: boolean }[] = [];
    let first = true;
    for (const [other, { where, still }] of this.#people) {
      if (other === who) first = false;
      const p = other === who || still() ? null : where();
      if (p !== null) all.push({ who: other, at: p.clone().setY(0), first: other === 'you' || first });
    }
    return all;
  }

  /** How far away the nearest is who is on his feet and about to pass, or Infinity. */
  walks_by(who: unknown, from: Vector3): number {
    let least = Infinity;
    for (const [other, { where, still }] of this.#people) {
      const p = other === who || still() ? null : where();
      if (p !== null) least = Math.min(least, flatly(p, from));
    }
    return least < NEAR_BY ? least : Infinity;
  }

  /** Who is in front of him on the next two metres, and how much room there is until then. `past` as above. */
  ahead(who: unknown, from: Vector3, yaw: number, past = false): Met | null {
    const way = ahead(yaw);
    let met: Met | null = null;
    let first = true;
    for (const [other, { where, still }] of this.#people) {
      if (other === who) {
        first = false;
        continue;
      }
      const p = where();
      if (p === null) continue;
      const [dx, dz] = [p.x - from.x, p.z - from.z];
      const along = dx * way.x + dz * way.z;
      const beside = Math.abs(dx * way.z - dz * way.x);
      // Two who walk towards each other come closer from the side as well.
      if (along < 0.05 || along > 2.4 || beside > (past ? PAST : APART) * (still() ? 0.86 : 1.1)) continue;
      const room = Math.hypot(dx, dz) - (past ? PAST : APART);
      // Whoever came into the shop first goes first, and you before everybody.
      if (met === null || room < met.room) met = { who: other, at: () => (where() ?? p).clone(), room, first: other === 'you' || first, stands: still() };
    }
    return met;
  }

  /** Out of the way of somebody who comes from there: to that side where there is more room. */
  nook(who: unknown, from: Vector3, comes: Vector3): Vector3 | null {
    const line = from.clone().sub(comes).setY(0);
    if (line.lengthSq() < 1e-6) return null;
    line.normalize();
    const others = this.others(who);
    const room = (side: 1 | -1): Vector3 | null => {
      let best: Vector3 | null = null;
      for (let far = 0.1; far < 0.64; far += 0.05) {
        for (const back of [0, 0.2]) {
          const spot = new Vector3(from.x - line.z * side * far + line.x * back, 0, from.z + line.x * side * far + line.z * back);
          if (this.fits(spot.x, spot.z) && others.every((p) => flatly(p, spot) > APART)) best = spot;
        }
      }
      return best;
    };
    const [a, b] = [room(1), room(-1)];
    if (a === null || b === null) return a ?? b;
    return flatly(a, from) >= flatly(b, from) ? a : b;
  }

  /** "May I?" Whoever stands in the way of `who`, who wants to go along there, is asked once. */
  asks(who: unknown, other: unknown, line: readonly Vector3[]): void {
    this.#asked.set(other, { who, line });
  }

  /**
   * Whether somebody has asked `who` to make room, and where he goes for it: the nearest place he gets to that
   * isn't on the other one's way. Null if nobody has, or there is none.
   */
  makes_room(who: unknown, from: Vector3): { at: Vector3; for: unknown } | null {
    const asked = this.#asked.get(who);
    if (asked === undefined) return null;
    this.#asked.delete(who);
    const line = new Path([...asked.line]);
    const spot = this.nearest(who, from, (x, z) => {
      for (let far = 0; far <= line.length; far += 0.15) if (flatly(line.at(far), { x, z }) < APART) return false;
      return true;
    });
    return spot === null ? null : { at: spot, for: asked.who };
  }

  /** The nearest place he gets to where that is so. Null if it is too far for a few steps. */
  nearest(who: unknown, from: Vector3, off: (x: number, z: number) => boolean): Vector3 | null {
    const others = { at: this.others(who), apart: APART };
    const start = this.#nearest(from, others);
    const known = new Map<number, number>([[key(...start), 0]]);
    const queue = new Queue();
    queue.push({ key: key(...start), cost: 0 });
    while (!queue.empty) {
      const k = queue.pop();
      const cost = known.get(k)!;
      const [i, j] = [Math.floor(k / 8192) - 4096, (k % 8192) - 4096];
      if (cost > ROOM) return null;
      if (off(at(i), at(j))) return new Vector3(at(i), 0, at(j));
      for (const [a, b] of AROUND) {
        const step = this.#cost(i + a, j + b, others);
        const next = key(i + a, j + b);
        const all = cost + step * Math.hypot(a, b) * CELL;
        if (step === Infinity || (known.get(next) ?? Infinity) <= all) continue;
        known.set(next, all);
        queue.push({ key: next, cost: all });
      }
    }
    return null;
  }

  /** Where he steps when you come so close that he would have to be walked through; `null` while nobody does. */
  aside(who: unknown, from: Vector3): Vector3 | null {
    const others = this.others(who);
    const near = others.find((p) => flatly(p, from) < APART);
    if (near === undefined) return null;
    const away = from.clone().sub(near).setY(0);
    if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
    away.normalize();
    // Out of the way first, back only if there is nothing beside him.
    for (const [left, back] of [[0.5, 0.25], [-0.5, 0.25], [0.35, 0.45], [-0.35, 0.45], [0, 0.55], [0.65, -0.1], [-0.65, -0.1]] as const) {
      const spot = from.clone().addScaledVector(away, back).add(new Vector3(-away.z * left, 0, away.x * left));
      if (this.fits(spot.x, spot.z) && others.every((p) => flatly(p, spot) >= APART)) return spot;
    }
    return null;
  }

  /** Where everybody else is. */
  others(who: unknown): Vector3[] {
    const all: Vector3[] = [];
    for (const [other, { where }] of this.#people) {
      const p = other === who ? null : where();
      if (p !== null) all.push(p);
    }
    return all;
  }

  #cost(i: number, j: number, others: Others): number {
    const k = key(i, j);
    if (others.lane === true) {
      let room = this.#lane.get(k);
      if (room === undefined) this.#lane.set(k, room = this.fits(at(i), at(j), LANE));
      return room && others.at.every((p) => Math.hypot(p.x - at(i), p.z - at(j)) >= others.apart) ? 1 : Infinity;
    }
    let cost = this.#costs.get(k);
    if (cost === undefined) {
      cost = !this.fits(at(i), at(j)) ? Infinity : this.fits(at(i), at(j), EASY) ? 1 : 2.4;
      this.#costs.set(k, cost);
    }
    if (cost === Infinity) return cost;
    for (const p of others.at) {
      const far = Math.hypot(p.x - at(i), p.z - at(j));
      // People squeeze past each other, and nobody past you.
      const apart = others.you && flatly(p, others.you) < CELL ? APART : others.apart;
      if (far < apart) return Infinity;
      if (far < apart + 0.25) cost += 1.5;
    }
    return cost;
  }

  /** The nearest cell where he can stand. */
  #nearest({ x, z }: Vector3, others: Others): readonly [number, number] {
    const [i, j] = [cell(x), cell(z)];
    let best: readonly [number, number] | null = null;
    let least = Infinity;
    for (let ring = 0; ring < 12; ring++) {
      for (let a = -ring; a <= ring; a++) {
        for (let b = -ring; b <= ring; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== ring || this.#cost(i + a, j + b, others) === Infinity) continue;
          const far = Math.hypot(at(i + a) - x, at(j + b) - z);
          if (far < least) [least, best] = [far, [i + a, j + b]];
        }
      }
      // A cell of the next ring can only be nearer by a corner of this one.
      if (best !== null && least <= at(ring)) break;
    }
    return best ?? [i, j];
  }

  #search([i0, j0]: readonly [number, number], [i1, j1]: readonly [number, number], others: Others, most = Infinity): { cells: [number, number][]; whole: boolean } {
    const guess = (i: number, j: number): number => {
      const [a, b] = [Math.abs(i - i1), Math.abs(j - j1)];
      return Math.max(a, b) + 0.414 * Math.min(a, b);
    };
    const [first, last] = [key(i0, j0), key(i1, j1)];
    const known = new Map<number, { i: number; j: number; cost: number; from: number; done: boolean }>([[first, { i: i0, j: j0, cost: 0, from: -1, done: false }]]);
    const back = (from: number): [number, number][] => {
      const cells: [number, number][] = [];
      for (let now = known.get(from); now !== undefined; now = known.get(now.from)) cells.push([now.i, now.j]);
      return cells.reverse();
    };
    const queue = new Queue();
    queue.push({ key: first, cost: guess(i0, j0) });
    let [nearest, least] = [first, guess(i0, j0)];
    while (!queue.empty && known.size < MOST) {
      const k = queue.pop();
      const here = known.get(k)!;
      if (here.done) continue;
      here.done = true;
      if (k === last) return { cells: back(k), whole: true };
      const far = guess(here.i, here.j);
      if (far < least) [nearest, least] = [k, far];
      for (const [a, b] of AROUND) {
        const [i, j] = [here.i + a, here.j + b];
        const step = this.#cost(i, j, others);
        // Nobody squeezes through between two corners.
        if (step === Infinity || (a !== 0 && b !== 0 && (this.#cost(here.i + a, here.j, others) === Infinity || this.#cost(here.i, here.j + b, others) === Infinity))) continue;
        const cost = here.cost + step * (a !== 0 && b !== 0 ? 1.414 : 1);
        if (cost + guess(i, j) > most) continue;
        const to = key(i, j);
        const old = known.get(to);
        if (old !== undefined && old.cost <= cost) continue;
        known.set(to, { i, j, cost, from: k, done: false });
        queue.push({ key: to, cost: cost + guess(i, j) });
      }
    }
    return { cells: back(nearest), whole: false };
  }

  /** The same way without its small corners, as if somebody had pulled a string tight. */
  #pulled(cells: readonly [number, number][], others: Others): [number, number][] {
    const costs = cells.map(([i, j]) => this.#cost(i, j, others));
    const straight = (a: number, b: number): boolean => {
      const [[i0, j0], [i1, j1]] = [cells[a]!, cells[b]!];
      let worst = 1;
      for (let n = a; n <= b; n++) worst = Math.max(worst, costs[n]!);
      const pieces = Math.ceil(Math.hypot(i1 - i0, j1 - j0) * 2);
      for (let n = 1; n < pieces; n++) if (this.#cost(Math.round(i0 + ((i1 - i0) * n) / pieces), Math.round(j0 + ((j1 - j0) * n) / pieces), others) > worst) return false;
      return true;
    };
    const kept: [number, number][] = [];
    for (let a = 0; ;) {
      kept.push([at(cells[a]![0]), at(cells[a]![1])]);
      if (a === cells.length - 1) return kept;
      let b = cells.length - 1;
      while (b > a + 1 && !straight(a, b)) b--;
      a = b;
    }
  }

  /** Corners are walked round, not on. Where that would lead through the edge of something, he turns more sharply. */
  #careful(from: Vector3, points: Vector3[]): Vector3[] {
    const line = [from.clone().setY(0), ...points];
    const out: Vector3[] = [];
    for (let i = 1; i < line.length; i++) {
      const [a, q, b] = [line[i - 1]!, line[i]!, line[i + 1]];
      if (b !== undefined && Math.min(flatly(q, a), flatly(q, b)) > 0.5) {
        const path = new Path([a, q, b]);
        let clear = true;
        for (let far = 0; clear && far < path.length; far += CELL) {
          const p = path.at(far);
          clear = flatly(p, q) > 0.5 || this.fits(p.x, p.z, TIGHT - 0.06);
        }
        if (!clear) {
          out.push(q.clone().lerp(a, 0.22 / flatly(q, a)), q, q.clone().lerp(b, 0.22 / flatly(q, b)));
          continue;
        }
      }
      out.push(q);
    }
    return out;
  }
}

const flatly = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** What a car needs on the floor, standing at `x`, `z` with its nose to `yaw`. */
export const carSolid = (x: number, z: number, yaw: number, [wide, long]: readonly [number, number] = [1.6, 4.05]): Solid =>
  ({ kind: 'box', at: [x, z], size: [wide, long], turn: (yaw * Math.PI) / 180, from: 0.25, to: 2 });
/** And what its open door takes away beside it: hinge and tip, from the middle of the car. */
export const doorSolid = (x: number, z: number, yaw: number, hinge: readonly [number, number] = [-0.8, -0.54], tip: readonly [number, number] = [-1.46, -0.2]): Solid => {
  const place = ([a, b]: readonly [number, number]): [number, number] => {
    const p = flat(yaw, a, b);
    return [x + p.x, z + p.z];
  };
  return { kind: 'wall', a: place(hinge), b: place(tip), thick: 0.06, from: 0.2, to: 1.5 };
};

/** Whatever was modelled as something one walks into: `solid` in docs/shop.md. The matrices have to be up to date. */
export function solidsOf(things: Object3D): Solid[] {
  const found: Solid[] = [];
  things.traverse((thing) => {
    const { solid } = thing.userData as { solid?: true | 'round' };
    if (solid === undefined) return;
    const { min, max } = new Box3().setFromObject(thing);
    const [middle, height] = [[(min.x + max.x) / 2, (min.z + max.z) / 2] as const, { from: min.y, to: max.y }];
    found.push(solid === 'round' ? { kind: 'circle', at: middle, r: (max.x - min.x + max.z - min.z) / 4, ...height } : { kind: 'box', at: middle, size: [max.x - min.x, max.z - min.z], ...height });
  });
  return found;
}
