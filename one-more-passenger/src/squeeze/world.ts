import { Rng } from '../engine/rng.ts';
import { Bean, INSIDE, LOOSE, OUTSIDE, type BeanSpec, type Layer } from './bean.ts';
import { Container, MAX_NODES, type ContainerSpec, type OpeningState } from './container.ts';
import { hits, RAY_X, RAY_Y } from './outline.ts';
import { RAYS } from './types.ts';

/** Most people at once. Beyond about 150 the crowd shader takes over (design §9). */
export const MAX_BEANS = 200;
const HALF = RAYS / 2;
const TAU = Math.PI * 2;
const MAX_DT = 1 / 120;
const MAX_PAIRS = 6000;
/** Half of 1 + the greatest rise of a ray over the mean of its two neighbours: 0.51 = plump, 0.55 = pointed. */
const TIP = 0.516;
/** Hard pressed flesh is forced into the corners. */
const TIP_PRESSED = 0.03;

/** Everything that decides how the flesh feels. Units: design units, seconds, a person of radius 50 weighs 1. */
export const DEFAULT_TUNING = {
  gravity: 1700,
  /** Push between two people, per unit of overlap. Lower = slower, larger ripples. */
  pair: 720,
  pairDamp: 5,
  rub: 5,
  /** Push of the shell, per unit of depth and length. */
  wall: 24,
  wallDamp: 9,
  /** Pressure inside a body for the share of its area that others take: how far a squeeze travels sideways. */
  swell: 1100,
  swellRate: 14,
  swellMax: 1.55,
  /** The skin's own spring, in radians per second, and its damping (1 = none left over). */
  skin: 30,
  skinDamp: 0.16,
  /** How much a knock dents the skin. */
  slosh: 0.55,
  upright: 15,
  /** Posts of an opening: how slowly somebody tight slides through. */
  grip: 16,
  /** Kick to those inside when somebody pops in. */
  popKick: 330,
  drag: 0.5,
};
export type Tuning = typeof DEFAULT_TUNING;

export type SqueezeEventKind =
  /** Person `a` hit person `b`. */
  | 'hit'
  /** Person `a` hit the shell. */
  | 'wall'
  /** Person `a` landed on the street. */
  | 'ground'
  /** Person `a` came through opening `opening`; `inward` tells which way. `force` 0..1 = how tight it was. */
  | 'pop'
  /** Person `a` got stuck in opening `opening`. */
  | 'stuck'
  | 'burst';

/** Reused: copy what you want to keep. `force` is about 1 for a hearty shove. */
export interface SqueezeEvent {
  kind: SqueezeEventKind;
  a: number;
  b: number;
  x: number;
  y: number;
  force: number;
  opening: string;
  inward: boolean;
}

/** A hand, plunger or door leaf. Move it with `moveTo`; it goes there as far as its strength allows. */
export class Pusher {
  x = 0.1;
  y = 0.1;
  vx = 0.1;
  vy = 0.1;
  toX = 0.1;
  toY = 0.1;
  on = false;
  /** Rounding: the size of a palm. */
  radius = 34;
  /** Half the length of a flat face, at right angles to `angle`. 0 = a round palm. */
  half = 0;
  /** The way it pushes, in radians: 0 = to the right. */
  angle = 0;
  /** Greatest push. 1 is enough for a loose crowd, 3 for a tight one. */
  force = 1.5;
  /** Take this person: they ride on the palm, and the hand touches nobody else. -1 = push whoever is there. */
  only = -1;
  /** Touch only people in this layer; -1 = everybody. A hand in the street must not feel those behind the wall. */
  layer: Layer | -1 = -1;
  /** Push back from the people right now, as a share of `force` (0..1): show the strain in the arm. */
  load = 0;
  /** @internal */
  fx = 0.1;
  /** @internal */
  fy = 0.1;

  moveTo(x: number, y: number): void {
    this.toX = x;
    this.toY = y;
  }

  /** Appear somewhere without pushing everything on the way. */
  place(x: number, y: number): void {
    this.x = this.toX = x;
    this.y = this.toY = y;
    this.vx = this.vy = 0;
    this.on = true;
  }
}

export interface WorldOpts {
  container?: ContainerSpec;
  /** Height of the street. Default: none. */
  groundY?: number;
  /** Those outside stay between these. */
  minX?: number;
  maxX?: number;
  seed?: number;
  tuning?: Partial<Tuning>;
}

const EVENT_POOL = 128;

/**
 * Soft people in a soft bus. Each person is a particle with an area to keep and an outline of RAYS radii. Neighbours, shell,
 * street and hands each cut the outline off; the person inflates until the area is right again, and the skin follows on
 * springs. Two neighbours are cut by the same curve, so a contact is one shared line.
 *
 * `step(dt)` allocates nothing and is deterministic for a seed.
 */
export class SqueezeWorld {
  readonly beans: Bean[] = [];
  readonly container: Container | null;
  readonly pushers: Pusher[] = [];
  readonly tuning: Tuning;
  groundY: number;
  minX: number;
  maxX: number;
  time = 0;
  /** Area factor for everybody, followed smoothly: 0.92 = breathed out, 1.08 = breathed in. */
  breath = 1;
  /** Sideways acceleration of those inside, as when the bus starts (< 0 = thrown to the rear) or rocks. */
  lean = 0;
  private breathNow = 1;
  private breathV = 0;

  private readonly rng: Rng;
  private readonly byId = new Map<number, Bean>();
  private nextId = 1;
  private readonly freeSlots: number[] = [];
  private stepNo = 0;

  // Scratch, by person index.
  private readonly px = new Float64Array(MAX_BEANS);
  private readonly py = new Float64Array(MAX_BEANS);
  private readonly pr = new Float64Array(MAX_BEANS);
  // Pairs near enough to matter.
  private pairs = 0;
  private readonly pi = new Int16Array(MAX_PAIRS);
  private readonly pj = new Int16Array(MAX_PAIRS);
  private readonly pg = new Float64Array(MAX_PAIRS);
  private readonly over = new Float64Array(MAX_PAIRS);
  private readonly nX = new Float64Array(MAX_PAIRS);
  private readonly nY = new Float64Array(MAX_PAIRS);
  private readonly dist = new Float64Array(MAX_PAIRS);
  private readonly chord = new Float64Array(MAX_PAIRS);
  private readonly turnA = new Float64Array(MAX_PAIRS);
  private readonly turnB = new Float64Array(MAX_PAIRS);
  /** Last step in which two slots touched. */
  private readonly touch = new Int32Array(MAX_BEANS * MAX_BEANS);
  /** Sum of (1 / limit)^8 for each ray, by index of person. */
  private readonly cut = new Float64Array(MAX_BEANS * RAYS);
  private readonly goalRay = new Float64Array(RAYS);
  private readonly free = new Float64Array(RAYS);
  private readonly wallHit = new Float64Array(RAYS);
  private readonly wallAt = new Float64Array(RAYS);
  private readonly angle = new Float64Array(MAX_NODES);

  private readonly events: SqueezeEvent[] = [];
  private eventCount = 0;

  constructor(opts: WorldOpts = {}) {
    this.container = opts.container ? new Container(opts.container) : null;
    this.groundY = opts.groundY ?? Infinity;
    this.minX = opts.minX ?? -Infinity;
    this.maxX = opts.maxX ?? Infinity;
    this.rng = new Rng(opts.seed ?? 1);
    this.tuning = { ...DEFAULT_TUNING, ...opts.tuning };
    for (let i = MAX_BEANS - 1; i >= 0; i--) this.freeSlots.push(i);
    for (let i = 0; i < EVENT_POOL; i++) this.events.push({ kind: 'hit', a: -1, b: -1, x: 0.1, y: 0.1, force: 0.1, opening: '', inward: false });
  }

  // ── People ────────────────────────────────────────────────────────────────────────────────────────────────

  add(spec: BeanSpec): Bean {
    const slot = this.freeSlots.pop();
    if (slot === undefined) throw new Error(`SqueezeWorld: more than ${MAX_BEANS} people`);
    const b = new Bean(this.nextId++);
    b.slot = slot;
    for (let s = 0; s < MAX_BEANS; s++) this.touch[slot * MAX_BEANS + s] = this.touch[s * MAX_BEANS + slot] = -1000;
    b.x = spec.x;
    b.y = spec.y;
    b.vx = b.vy = b.spin = b.limp = b.squeeze = b.wall = b.pressure = b.press = b.puff = b.puffV = 0;
    b.midX = b.midY = 0;
    b.quiet = b.greased = b.peak = b.depth = b.taken = b.takenByWall = b.inner = 0;
    b.lam = 1;
    b.reach = b.shell = 0;
    b.rest = b.restTo = Math.min(80, Math.max(12, spec.rest));
    b.a = b.rest;
    b.tilt = spec.tilt ?? 0;
    b.tall = spec.tall ?? 0.1;
    b.pear = spec.pear ?? 0.04;
    // Small steady differences, so that no two contact lines curve alike.
    b.firm = spec.firm ?? ((b.id * 0.618034) % 1) * 1.2 - 0.6;
    b.stride = (b.id * 0.381966) % 1;
    b.legs = spec.legs ?? 0;
    b.layer = spec.layer ?? (this.container?.contains(b.x, b.y) ? INSIDE : OUTSIDE);
    b.ray.fill(b.rest);
    b.rv.fill(0);
    this.beans.push(b);
    this.byId.set(b.id, b);
    return b;
  }

  get(id: number): Bean | undefined {
    return this.byId.get(id);
  }

  remove(id: number): void {
    const b = this.byId.get(id);
    if (!b) return;
    this.byId.delete(id);
    this.beans.splice(this.beans.indexOf(b), 1);
    this.freeSlots.push(b.slot);
  }

  clear(): void {
    while (this.beans.length) this.remove(this.beans[this.beans.length - 1]!.id);
  }

  /** New radius at rest; they grow or shrink there in about a third of a second. */
  resize(id: number, rest: number): void {
    const b = this.byId.get(id);
    if (b) b.restTo = Math.min(80, Math.max(12, rest));
  }

  /** The person under a point, the topmost first. */
  pick(x: number, y: number, slack = 0): Bean | undefined {
    let best: Bean | undefined;
    let bestD = slack;
    for (let i = this.beans.length - 1; i >= 0; i--) {
      const b = this.beans[i]!;
      if (hits(b, x, y)) return b;
      const d = Math.hypot(b.x - x, b.y - y) - b.a;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  count(layer: Layer): number {
    let n = 0;
    for (const b of this.beans) if (b.layer === layer) n++;
    return n;
  }

  /** People's area over the area of the room: 1 = exactly full, 1.2 = crammed. */
  get fill(): number {
    if (!this.container) return 0;
    let a = 0;
    for (const b of this.beans) if (b.layer === INSIDE) a += Math.PI * b.rest * b.rest;
    return a / this.container.restArea;
  }

  /** Mean pressure on the shell: about 0.1 half full, 1 crammed. */
  get pressure(): number {
    return this.container?.overall ?? 0;
  }

  // ── Forces from the game ──────────────────────────────────────────────────────────────────────────────────

  addPusher(init: Partial<Pick<Pusher, 'radius' | 'half' | 'angle' | 'force' | 'only' | 'layer'>> = {}): Pusher {
    const p = Object.assign(new Pusher(), init);
    this.pushers.push(p);
    return p;
  }

  /** Pull a person to a point with a spring. `strength` 1 lifts one person, 3 pulls them out of a crowd. */
  grab(id: number, x: number, y: number, strength = 1.6): void {
    const b = this.byId.get(id);
    if (!b) return;
    b.grab = true;
    b.gx = x;
    b.gy = y;
    b.gf = strength;
  }

  release(id: number): void {
    const b = this.byId.get(id);
    if (b) b.grab = false;
  }

  /** Walk there, on the street, at most this fast. NaN = stand where you are. */
  walk(id: number, x: number, pace = 330): void {
    const b = this.byId.get(id);
    if (!b) return;
    b.goal = x;
    b.pace = pace;
  }

  /** A shock from a point: speed for everybody near, and a dent in their skin. */
  impulse(x: number, y: number, radius: number, speed: number, layer: Layer | -1 = -1): void {
    for (let i = 0; i < this.beans.length; i++) {
      const b = this.beans[i]!;
      if (layer !== -1 && b.layer !== layer) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy);
      if (d >= radius) continue;
      const f = (1 - d / radius) * speed / Math.sqrt(b.m);
      const nx = d > 1 ? dx / d : 0;
      const ny = d > 1 ? dy / d : -1;
      b.vx += nx * f;
      b.vy += ny * f;
      dent(b, nx, ny, f * 0.6);
    }
  }

  /** Speed for one person. */
  kick(id: number, vx: number, vy: number, spin = 0): void {
    const b = this.byId.get(id);
    if (!b) return;
    b.vx += vx;
    b.vy += vy;
    b.spin += spin;
    const v = Math.hypot(vx, vy);
    if (v > 1) dent(b, vx / v, vy / v, v * 0.6);
  }

  /** Give somebody who is in or before an opening the last push: soap on the posts and speed inwards (or out). */
  pop(id: number, opening: string, speed = 700, inward = true): void {
    const b = this.byId.get(id);
    const o = this.container?.opening(opening);
    if (!b || !o) return;
    const s = inward ? -speed : speed;
    b.vx += o.nx * s;
    b.vy += o.ny * s;
    b.greased = 0.35;
    b.leaving = !inward;
    dent(b, o.nx, o.ny, speed * 0.5);
  }

  /** The shell gives way: everybody inside flies out in front of it and lands on the street. `mend()` closes it again. */
  burst(strength = 1): void {
    const c = this.container;
    if (!c || c.broken) return;
    c.broken = true;
    let cx = 0;
    let cy = 0;
    for (let k = 0; k < c.n; k++) {
      cx += c.restX[k]! / c.n;
      cy += c.restY[k]! / c.n;
    }
    for (let i = 0; i < this.beans.length; i++) {
      const b = this.beans[i]!;
      if (b.layer !== INSIDE && b.slotIn < 0) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d = Math.hypot(dx, dy) + 60;
      const s = strength * (0.75 + 0.5 * this.rng.next()) / Math.sqrt(0.5 + 0.5 * b.m);
      b.layer = LOOSE;
      b.slotIn = -1;
      b.limp = 1;
      b.grab = false;
      b.vx += (dx / d) * 1150 * s + this.rng.range(-160, 160) * strength;
      b.vy += (dy / d) * 500 * s - this.rng.range(500, 1150) * strength;
      b.spin += this.rng.range(-9, 9) + (dx / d) * 6;
      dent(b, dx / d, dy / d, 500 * strength);
    }
    c.kick(cx, cy, 1e6, 950 * strength);
    this.emit('burst', -1, -1, cx, cy, strength);
  }

  /** The shell holds people again. Whoever is in front of it stays there, and counts as OUTSIDE once clear of it. */
  mend(): void {
    const c = this.container;
    if (!c?.broken) return;
    c.broken = false;
    for (let i = 0; i < this.beans.length; i++) {
      const b = this.beans[i]!;
      b.shell = 0;
      if (b.layer === OUTSIDE && !this.isClear(b, c)) b.layer = LOOSE;
    }
  }

  /** Does nothing of this person overlap the shell? */
  private isClear(b: Bean, c: Container): boolean {
    const r = b.a * 1.1 + c.thickness;
    for (let k = 0; k < c.n; k++) if ((c.x[k]! - b.x) ** 2 + (c.y[k]! - b.y) ** 2 < r * r) return false;
    return !c.contains(b.x, b.y);
  }

  // ── Events ────────────────────────────────────────────────────────────────────────────────────────────────

  /** Hand over what happened since the last call. When too much happened, the weakest are missing. */
  drain(fn: (e: SqueezeEvent) => void): void {
    const n = this.eventCount;
    this.eventCount = 0;
    for (let i = 0; i < n; i++) fn(this.events[i]!);
  }

  private emit(kind: SqueezeEventKind, a: number, b: number, x: number, y: number, force: number, opening = '', inward = false): void {
    let i = this.eventCount;
    if (i < EVENT_POOL) this.eventCount++;
    else {
      const small = kind === 'hit' || kind === 'wall' || kind === 'ground';
      let least = small ? force : Infinity;
      i = -1;
      for (let k = 0; k < EVENT_POOL; k++) {
        const e = this.events[k]!;
        if ((e.kind === 'hit' || e.kind === 'wall' || e.kind === 'ground') && e.force < least) {
          least = e.force;
          i = k;
        }
      }
      if (i < 0) return;
    }
    const e = this.events[i]!;
    e.kind = kind;
    e.a = a;
    e.b = b;
    e.x = x;
    e.y = y;
    e.force = force;
    e.opening = opening;
    e.inward = inward;
  }

  // ── The step ──────────────────────────────────────────────────────────────────────────────────────────────

  step(dt: number): void {
    if (!(dt > 0)) return;
    const n = Math.ceil(dt / MAX_DT - 1e-6);
    for (let i = 0; i < n; i++) this.substep(dt / n);
  }

  private substep(dt: number): void {
    this.time += dt;
    this.stepNo++;
    this.prepare(dt);
    this.findPairs();
    this.pairForces();
    this.shellForces(dt);
    this.outerForces(dt);
    this.pusherForces(dt);
    this.container?.step(dt);
    this.move(dt);
    this.keepApart();
    this.keepInRoom();
    this.shape(dt);
  }

  private prepare(dt: number): void {
    const want = Math.min(1.4, Math.max(0.6, this.breath)) || 1;
    this.breathV += (400 * (want - this.breathNow) - 36 * this.breathV) * dt;
    this.breathNow += this.breathV * dt;
    const k = Math.sqrt(this.breathNow);
    const grow = Math.min(1, dt * 9);
    for (let i = 0; i < this.beans.length; i++) {
      const b = this.beans[i]!;
      if (b.rest !== b.restTo) {
        b.rest += (b.restTo - b.rest) * grow;
        if (Math.abs(b.rest - b.restTo) < 0.05) b.rest = b.restTo;
      }
      b.a = b.rest * k;
      b.m = (b.rest * b.rest) / 2500;
      b.ux = Math.sin(b.tilt);
      b.uy = -Math.cos(b.tilt);
      b.fx = b.fy = b.torque = b.press = 0;
      b.taken = b.takenByWall;
      b.takenByWall = 0;
      this.px[i] = b.x;
      this.py[i] = b.y;
      this.pr[i] = Math.max(b.a * 1.42, b.reach * 1.3);
    }
  }

  private findPairs(): void {
    const { beans, px, py, pr, pi, pj, pg } = this;
    const n = beans.length;
    let c = 0;
    for (let i = 0; i < n; i++) {
      const x = px[i]!;
      const y = py[i]!;
      const r = pr[i]!;
      const li = beans[i]!.layer;
      for (let j = i + 1; j < n; j++) {
        const dx = px[j]! - x;
        const dy = py[j]! - y;
        const reach = r + pr[j]!;
        const d2 = dx * dx + dy * dy;
        if (d2 > reach * reach) continue;
        if (beans[i]!.ghost || beans[j]!.ghost) continue;
        const lj = beans[j]!.layer;
        // Far neighbours fade in. The range follows the outline, so a hard edge would let the outline switch them on and off.
        let g = 1;
        const fade = (1 - Math.sqrt(d2) / reach) / 0.12;
        if (fade < 1) g = fade * (2 - fade);
        if (li !== lj) {
          if (li === INSIDE || lj === INSIDE) {
            if (li === LOOSE || lj === LOOSE) continue;
            g *= this.gate(x, y, px[j]!, py[j]!);
            if (g <= 0) continue;
          }
        }
        if (c >= MAX_PAIRS) continue;
        pi[c] = i;
        pj[c] = j;
        pg[c] = g;
        c++;
      }
    }
    this.pairs = c;
  }

  /** Can two people on different sides of the shell touch? 0..1, by how well the line between them passes an opening. */
  private gate(x0: number, y0: number, x1: number, y1: number): number {
    const c = this.container;
    if (!c || c.broken) return 0;
    let best = 0;
    for (let i = 0; i < c.openings.length; i++) {
      const o = c.openings[i]!;
      if (o.gap < 4) continue;
      const e0 = (x0 - o.ax) * o.nx + (y0 - o.ay) * o.ny;
      const e1 = (x1 - o.ax) * o.nx + (y1 - o.ay) * o.ny;
      let t = Math.abs(e0) + Math.abs(e1) > 1e-6 ? e0 / (e0 - e1) : 0.5;
      let g = 1;
      if (e0 * e1 > 0) {
        // Both on one side: somebody in the doorway counts as in or out a little before or after this line. They must not
        // lose touch with the people behind them meanwhile.
        t = Math.abs(e0) < Math.abs(e1) ? 0 : 1;
        g = (24 - Math.min(Math.abs(e0), Math.abs(e1))) / 12;
        if (g <= 0) continue;
      }
      const s = (x0 + (x1 - x0) * t - o.ax) * -o.ny + (y0 + (y1 - y0) * t - o.ay) * o.nx;
      g = Math.min(1, g, (Math.min(s, o.gap - s) + 4) / 16);
      if (g > best) best = g;
    }
    return best;
  }

  /**
   * Two forces between neighbours, both without memory, so that they can only pass energy on, never make any: a spring
   * on the overlap, and the pressure inside each body, which rises with the part of its area that others take away.
   */
  private pairForces(): void {
    const { beans, pi, pj, pg, over, nX, nY, dist, chord, turnA, turnB, touch, stepNo } = this;
    const { pair, pairDamp, rub, swell } = this.tuning;
    for (let p = 0; p < this.pairs; p++) {
      const a = beans[pi[p]!]!;
      const b = beans[pj[p]!]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const nx = dx / d;
      const ny = dy / d;
      const ca = nx * a.ux + ny * a.uy;
      const sa = ny * a.ux - nx * a.uy;
      const cb = -nx * b.ux - ny * b.uy;
      const sb = nx * b.uy - ny * b.ux;
      const ra = a.a * (1 + a.tall * (2 * ca * ca - 1) + a.pear * ca * (4 * ca * ca - 3));
      const rb = b.a * (1 + b.tall * (2 * cb * cb - 1) + b.pear * cb * (4 * cb * cb - 3));
      const o = ra + rb - d;
      over[p] = o;
      if (o <= 0) continue;
      nX[p] = nx;
      nY[p] = ny;
      dist[p] = d;
      const h = (d * d + ra * ra - rb * rb) / (2 * d);
      const least = 0.3 * Math.min(ra, rb);
      const w = 2 * Math.sqrt(Math.max(ra * ra - h * h, least * least * Math.min(1, o / least)));
      chord[p] = w;
      // How the overlap changes as each body turns.
      turnA[p] = a.a * (-4 * a.tall * sa * ca - 3 * a.pear * sa * (3 - 4 * sa * sa));
      turnB[p] = b.a * (-4 * b.tall * sb * cb - 3 * b.pear * sb * (3 - 4 * sb * sb));
      const lens = 0.667 * w * o * pg[p]!;
      a.taken += lens / 2;
      b.taken += lens / 2;
    }
    for (let i = 0; i < beans.length; i++) {
      const b = beans[i]!;
      const c = b.taken / (3.1416 * b.a * b.a);
      b.inner = swell * c * (1 + 5 * c * c);
    }
    for (let p = 0; p < this.pairs; p++) {
      const o = over[p]!;
      if (o <= 0) continue;
      const a = beans[pi[p]!]!;
      const b = beans[pj[p]!]!;
      const nx = nX[p]!;
      const ny = nY[p]!;
      const d = dist[p]!;
      const g = pg[p]!;
      const q = o / (a.a + b.a);
      const m = (2 * a.m * b.m) / (a.m + b.m);
      // Pressure is force over width, and width goes with the root of the mass: so the small are not crushed.
      const f = (pair * Math.sqrt(m) * o * (1 + 3 * q * q) + 0.5 * (a.inner + b.inner) * chord[p]!) * g;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;
      const vt = rvy * nx - rvx * ny;
      const ramp = Math.min(1, q * 9) * g;
      const fn = Math.max(0, f - pairDamp * m * vn * ramp);
      const slip = vt - 0.5 * (a.spin * a.a + b.spin * b.a);
      const rubbing = -rub * m * slip * ramp;
      const ta = fn * turnA[p]!;
      const tb = fn * turnB[p]!;
      const ft = rubbing - (ta + tb) / d;
      const Fx = nx * fn - ny * ft;
      const Fy = ny * fn + nx * ft;
      a.fx -= Fx;
      a.fy -= Fy;
      b.fx += Fx;
      b.fy += Fy;
      a.press += fn;
      b.press += fn;
      a.torque += ta - rubbing * a.a * 0.5;
      b.torque += tb - rubbing * b.a * 0.5;

      const key = a.slot * MAX_BEANS + b.slot;
      const fresh = stepNo - touch[key]! > 5;
      touch[key] = stepNo;
      if (vn < (fresh ? -55 : -130) && a.quiet <= 0 && b.quiet <= 0) {
        a.quiet = b.quiet = 0.13;
        const h = (d * a.a) / (a.a + b.a);
        this.emit('hit', a.id, b.id, a.x + nx * h, a.y + ny * h, (-vn / 500) * Math.sqrt(m) * g);
      }
    }
  }

  private shellForces(dt: number): void {
    const c = this.container;
    if (!c || c.broken) return;
    const { beans } = this;
    const { wall, wallDamp, grip } = this.tuning;
    const { n, x: X, y: Y, ox: OX, oy: OY, nx: NX, ny: NY, solid, load, spacing, unsure } = c;
    for (let i = 0; i < c.openings.length; i++) {
      c.openings[i]!.guest = -1;
      c.openings[i]!.strain = c.openings[i]!.through = 0;
    }
    for (let i = 0; i < beans.length; i++) {
      const b = beans[i]!;
      b.nearNode = -1;
      if (b.layer === LOOSE) continue;
      const inside = b.layer === INSIDE;
      const Xs = inside ? X : OX;
      const Ys = inside ? Y : OY;
      const R = b.a;
      const R2 = R * R;
      const { x, y } = b;

      // In an opening the wall beside the gap pushes towards whichever side the middle is on.
      let side = inside ? 1 : -1;
      const o = this.openingAt(b, R);
      if (o && !(this.stays(b) && c.hold > 0)) {
        const e = (o.ax - x) * o.nx + (o.ay - y) * o.ny; // positive = inside
        const s = (x - o.ax) * -o.ny + (y - o.ay) * o.nx;
        const off = Math.max(0, -s, s - o.gap);
        const z = Math.max(0, 1 - off / (0.2 * R));
        side += (Math.max(-1, Math.min(1, e / (0.3 * R))) - side) * z;
        const tight = Math.max(0, 1 - o.gap / (2 * R)) * z;
        const mid = Math.max(0, 1 - Math.abs(e) / R);
        // Posts squeeze from both ends and keep the middle between them.
        const da = Math.sqrt(s * s + e * e);
        const db = Math.sqrt((o.gap - s) ** 2 + e * e);
        let ft = 0;
        if (da < R) ft += 900 * b.m * (R - da) * mid;
        if (db < R) ft -= 900 * b.m * (R - db) * mid;
        const vt = b.vx * -o.ny + b.vy * o.nx;
        const vn = b.vx * o.nx + b.vy * o.ny;
        ft -= 12 * b.m * vt * mid * Math.min(1, tight * 4);
        const fn = -grip * b.m * vn * tight * mid * (b.greased > 0 ? 0.1 : 1);
        b.fx += -o.ny * ft + o.nx * fn;
        b.fy += o.nx * ft + o.ny * fn;
        const str = Math.min(1, tight * mid * 1.4 + 0.25 * b.pressure * mid);
        if (z > 0 && str > o.strain) {
          o.strain = str;
          o.guest = b.id;
          o.through = Math.max(-1, Math.min(1, e / R));
        }
      }

      const keep = this.stays(b) ? c.hold : 0;
      // Deep in the crowd there is no wall to look for; the known distance shrinks by what both can have moved.
      b.shell -= c.fastest * dt + Math.sqrt(b.vx * b.vx + b.vy * b.vy) * dt + 1;
      if (b.shell > R + spacing && !unsure) continue;
      let best = 1e12;
      let at = -1;
      let Fx = 0;
      let Fy = 0;
      let wv = 0;
      let taken = 0;
      const inner = b.inner;
      for (let k = 0; k < n; k++) {
        const dx = x - Xs[k]!;
        const dy = y - Ys[k]!;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) {
          best = d2;
          at = k;
        }
        if (d2 >= R2) continue;
        const w = solid[k]!;
        const stay = w < keep ? keep : w;
        if (stay === 0) continue;
        const depth = R - Math.sqrt(d2);
        const f = (wall * depth + inner * Math.min(1, depth * 0.1)) * side;
        taken += depth * stay;
        Fx -= NX[k]! * f * stay;
        Fy -= NY[k]! * f * stay;
        load[k]! += f * w;
        wv += f * stay;
      }
      b.nearNode = at;
      b.shell = Math.sqrt(best);
      if (wv === 0) continue;
      b.takenByWall = taken * spacing;
      Fx *= spacing;
      Fy *= spacing;
      const F = Math.sqrt(Fx * Fx + Fy * Fy);
      if (F < 1e-6) continue;
      const hx = Fx / F;
      const hy = Fy / F;
      const vn = b.vx * hx + b.vy * hy;
      const vt = -b.vx * hy + b.vy * hx;
      const ramp = Math.min(1, F / (b.m * 1500));
      const fd = Math.max(-F, -wallDamp * b.m * vn * ramp);
      const ft = -5 * b.m * (vt - b.spin * b.a * 0.4) * ramp;
      b.fx += Fx + hx * fd - hy * ft;
      b.fy += Fy + hy * fd + hx * ft;
      b.press += F;
      b.torque -= ft * b.a * 0.4;
      if (vn < -120 && b.quiet <= 0 && !o) {
        b.quiet = 0.14;
        this.emit('wall', b.id, -1, x - hx * b.a, y - hy * b.a, (-vn / 500) * Math.sqrt(b.m));
      }
    }
  }

  /** Whoever is aboard does not wander out through an open door, unless somebody pulls or pushes them. */
  private stays(b: Bean): boolean {
    return b.layer === INSIDE && !b.grab && !(b.leaving && b.greased > 0) && !(b.slotIn >= 0 && b.cameFrom === OUTSIDE);
  }

  /** The opening somebody is in or right before, if any; also follows them through it. */
  private openingAt(b: Bean, R: number): OpeningState | null {
    const c = this.container!;
    for (let i = 0; i < c.openings.length; i++) {
      const o = c.openings[i]!;
      if (o.gap < 4) continue;
      const e = (o.ax - b.x) * o.nx + (o.ay - b.y) * o.ny;
      if (Math.abs(e) > R) continue;
      const s = (b.x - o.ax) * -o.ny + (b.y - o.ay) * o.nx;
      if (s < -0.2 * R || s > o.gap + 0.2 * R) continue;
      if (b.slotIn !== i) {
        b.slotIn = i;
        b.cameFrom = b.layer;
        b.peak = 0;
        b.depth = 0;
      }
      return o;
    }
    b.slotIn = -1;
    return null;
  }

  /** Where the street is for this body: it stands on its legs, unless it lies about. */
  private groundFor(b: Bean): number {
    return this.groundY - b.legs * (1 - Math.min(1, b.limp * 1.5));
  }

  /** Gravity, street, the pointer's spring, walking, standing up. */
  private outerForces(dt: number): void {
    const { beans } = this;
    const { gravity, upright, drag } = this.tuning;
    for (let i = 0; i < beans.length; i++) {
      const b = beans[i]!;
      const m = b.m;
      b.fy += gravity * m;
      b.fx -= drag * m * b.vx;
      b.fy -= drag * m * b.vy;
      b.grounded = false;
      if (b.layer === INSIDE) b.fx += this.lean * m;
      else {
        const groundY = this.groundFor(b);
        const down = -b.uy;
        const R = b.a * (1 + b.tall * (2 * down * down - 1) - b.pear * down * (4 * down * down - 3));
        const deep = R - (groundY - b.y);
        if (deep > 0) {
          b.grounded = true;
          const ramp = Math.min(1, deep / 8);
          const f = Math.max(0, 1300 * m * deep * (1 + (2.5 * deep) / R) + (28 - 18 * b.limp) * m * b.vy * ramp);
          b.fy -= f;
          b.press += f;
          if (b.vy > 160 && b.quiet <= 0) {
            b.quiet = 0.16;
            this.emit('ground', b.id, -1, b.x, this.groundY, (b.vy / 700) * Math.sqrt(m));
          }
          // Upright they brake with their feet; helpless they roll.
          const slip = b.vx - b.spin * R;
          b.fx -= (14 * (1 - b.limp) * b.vx + 6 * b.limp * slip + 0.6 * b.limp * b.vx) * m * ramp;
          b.torque += 6 * b.limp * slip * m * R * 0.5 * ramp;
          if (b.goal === b.goal && b.limp < 0.3 && !b.grab) {
            const dx = b.goal - b.x;
            const want = Math.max(-b.pace, Math.min(b.pace, dx * 5));
            b.fx += 14 * m * want + 12 * m * (want - b.vx);
            if (Math.abs(want) > 40) {
              b.stride += (dt * 3.2 * (b.pace + 330)) / 660;
              if (b.stride >= 1) {
                b.stride -= 1;
                b.vy -= 120;
                b.spin += (b.id & 1 ? 1 : -1) * 1.6;
              }
            }
          }
        }
        if (b.x < this.minX) b.fx += 900 * m * (this.minX - b.x) - 20 * m * b.vx;
        if (b.x > this.maxX) b.fx += 900 * m * (this.maxX - b.x) - 20 * m * b.vx;
      }
      if (b.grab) {
        const w = 24;
        let gx = w * w * (b.gx - b.x) - 1.5 * w * b.vx;
        let gy = w * w * (b.gy - b.y) - 1.5 * w * b.vy - gravity;
        const g = Math.sqrt(gx * gx + gy * gy);
        const max = (b.gf * 9000) / m;
        if (g > max) {
          gx *= max / g;
          gy *= max / g;
        }
        b.fx += gx * m;
        b.fy += gy * m;
      }
      if (b.limp > 0) {
        const calm = b.press > 0 && Math.abs(b.vy) < 90 && Math.abs(b.vx) < 160;
        b.limp = Math.max(0, b.limp - dt * (calm ? 1.6 : b.layer === INSIDE ? 1 : 0.02));
      }
      if (b.quiet > 0) b.quiet -= dt;
      if (b.greased > 0) b.greased -= dt;
      const up = 1 - b.limp;
      b.torque += (-upright * upright * Math.sin(b.tilt) * up - (1.2 + 5.5 * up) * b.spin) * m * b.a * b.a * 0.5;
    }
  }

  private pusherForces(dt: number): void {
    const { beans, pushers } = this;
    for (let k = 0; k < pushers.length; k++) {
      const p = pushers[k]!;
      p.fx = p.fy = 0;
      if (!p.on) {
        p.load = 0;
        continue;
      }
      const limit = p.force * 16000;
      for (let i = 0; i < beans.length; i++) {
        const b = beans[i]!;
        if ((p.only >= 0 && p.only !== b.id) || (p.layer >= 0 && p.layer !== b.layer)) continue;
        const tx = -Math.sin(p.angle);
        const ty = Math.cos(p.angle);
        const s = Math.max(-p.half, Math.min(p.half, (b.x - p.x) * tx + (b.y - p.y) * ty));
        const dx = b.x - p.x - tx * s;
        const dy = b.y - p.y - ty * s;
        const d = Math.sqrt(dx * dx + dy * dy);
        const R = b.a + p.radius;
        if (p.only === b.id) {
          // Taken by the hand: carried along on the palm, middle to middle.
          const side = (b.x - p.x) * tx + (b.y - p.y) * ty;
          const ahead = (b.x - p.x) * ty - (b.y - p.y) * tx;
          const vs = (b.vx - p.vx) * tx + (b.vy - p.vy) * ty;
          const va = (b.vx - p.vx) * ty - (b.vy - p.vy) * tx;
          const hold = 22;
          let gs = -hold * hold * side - 1.4 * hold * vs;
          let ga = ahead > R - 6 ? -hold * hold * (ahead - R + 6) - 1.4 * hold * va : 0;
          const g = Math.sqrt(gs * gs + ga * ga);
          const max = (p.force * 6000) / b.m;
          if (g > max) {
            gs *= max / g;
            ga *= max / g;
          }
          b.fx += (tx * gs + ty * ga) * b.m;
          b.fy += (ty * gs - tx * ga - this.tuning.gravity) * b.m;
        }
        if (d >= R) continue;
        const nx = d > 0.5 ? dx / d : Math.cos(p.angle);
        const ny = d > 0.5 ? dy / d : Math.sin(p.angle);
        const vn = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
        const f = Math.max(0, Math.min(limit, 900 * Math.sqrt(b.m) * (R - d) * (1 + (R - d) / b.a)) - 9 * b.m * vn);
        b.fx += nx * f;
        b.fy += ny * f;
        // A palm holds what it presses: no sliding off sideways.
        const vt = -(b.vx - p.vx) * ny + (b.vy - p.vy) * nx;
        const ft = -12 * b.m * vt * Math.min(1, (R - d) / 12);
        b.fx -= ny * ft;
        b.fy += nx * ft;
        b.press += f;
        p.fx -= nx * f;
        p.fy -= ny * f;
      }
      const w = 42;
      const M = 1.6;
      let ax = w * w * (p.toX - p.x) * M;
      let ay = w * w * (p.toY - p.y) * M;
      const a = Math.sqrt(ax * ax + ay * ay);
      if (a > limit) {
        ax *= limit / a;
        ay *= limit / a;
      }
      const load = Math.min(1, Math.sqrt(p.fx * p.fx + p.fy * p.fy) / limit);
      p.load += (load - p.load) * Math.min(1, dt * 20);
      p.vx += ((ax + p.fx) / M - 1.7 * w * p.vx) * dt;
      p.vy += ((ay + p.fy) / M - 1.7 * w * p.vy) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private move(dt: number): void {
    const { beans } = this;
    const { gravity } = this.tuning;
    const follow = Math.min(1, dt * 12);
    for (let i = 0; i < beans.length; i++) {
      const b = beans[i]!;
      const im = 1 / b.m;
      let ax = b.fx * im;
      let ay = b.fy * im;
      const a = Math.sqrt(ax * ax + ay * ay);
      if (a > 90000) {
        ax *= 90000 / a;
        ay *= 90000 / a;
      }
      if (!(a < 1e12)) ax = ay = 0;
      b.ax = ax;
      b.ay = ay - gravity;
      b.vx += ax * dt;
      b.vy += ay * dt;
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (v > 2400) {
        b.vx *= 2400 / v;
        b.vy *= 2400 / v;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (b.torque * im * 2 * dt) / (b.a * b.a);
      if (b.spin > 25) b.spin = 25;
      else if (b.spin < -25) b.spin = -25;
      b.tilt += b.spin * dt;
      if (b.tilt > Math.PI) b.tilt -= TAU;
      else if (b.tilt < -Math.PI) b.tilt += TAU;
      b.pressure += (b.press / (b.a * 1100) - b.pressure) * follow;
    }
  }

  /** Middles never come closer than this, whatever the hammering; contact lines need the room. */
  private keepApart(): void {
    const { beans, pi, pj, pg } = this;
    for (let p = 0; p < this.pairs; p++) {
      if (pg[p]! < 0.5) continue;
      const a = beans[pi[p]!]!;
      const b = beans[pj[p]!]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = 0.46 * (a.a + b.a);
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      const nx = d > 0.01 ? dx / d : 1;
      const ny = d > 0.01 ? dy / d : 0;
      const push = (min - d) * 0.4;
      const wa = b.m / (a.m + b.m);
      a.x -= nx * push * wa;
      a.y -= ny * push * wa;
      b.x += nx * push * (1 - wa);
      b.y += ny * push * (1 - wa);
      a.shell -= push;
      b.shell -= push;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) {
        a.vx += nx * vn * wa;
        a.vy += ny * vn * wa;
        b.vx -= nx * vn * (1 - wa);
        b.vy -= ny * vn * (1 - wa);
      }
    }
  }

  /** The hard rule behind the soft forces: nobody's middle crosses the shell, except through an open gap. */
  private keepInRoom(): void {
    const c = this.container;
    const { beans } = this;
    for (let i = 0; i < beans.length; i++) {
      const b = beans[i]!;
      if (b.layer !== INSIDE) {
        const min = this.groundFor(b) - 0.3 * b.a;
        if (b.y > min) {
          b.y = min;
          if (b.vy > 0) b.vy *= -0.2;
        }
        if (b.x < this.minX - 60) b.x = this.minX - 60;
        else if (b.x > this.maxX + 60) b.x = this.maxX + 60;
      }
      if (!c || c.broken) continue;
      if (b.layer === LOOSE) {
        if (b.limp <= 0 && (this.stepNo + b.slot) % 12 === 0 && this.isClear(b, c)) {
          b.layer = OUTSIDE;
          b.shell = 0;
        }
        continue;
      }
      if (b.nearNode < 0) continue;
      this.confine(b, c);
    }
  }

  private confine(b: Bean, c: Container): void {
    const { n, x: X, y: Y } = c;
    if (c.moving) {
      // While the shell changes shape the node found earlier in this step may be far off.
      let near = 1e12;
      for (let k = 0; k < n; k++) {
        const d2 = (b.x - X[k]!) ** 2 + (b.y - Y[k]!) ** 2;
        if (d2 < near) {
          near = d2;
          b.nearNode = k;
        }
      }
    }
    let best = 1e12;
    let bs = 0;
    let bx = 0;
    let by = 0;
    let nx = 0;
    let ny = 0;
    for (let d = -4; d <= 3; d++) {
      const k = (b.nearNode + d + n) % n;
      const j = k === n - 1 ? 0 : k + 1;
      const ex = X[j]! - X[k]!;
      const ey = Y[j]! - Y[k]!;
      let t = ((b.x - X[k]!) * ex + (b.y - Y[k]!) * ey) / (ex * ex + ey * ey + 1e-9);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = X[k]! + ex * t;
      const qy = Y[k]! + ey * t;
      const d2 = (b.x - qx) ** 2 + (b.y - qy) ** 2;
      if (d2 < best) {
        best = d2;
        bs = k + t;
        bx = qx;
        by = qy;
        // The normal of the bulging wall as it is, or at a node that of both its sides together.
        const i = t === 0 ? (k === 0 ? n - 1 : k - 1) : k;
        const l = t === 1 ? (j === n - 1 ? 0 : j + 1) : j;
        nx = Y[l]! - Y[i]!;
        ny = X[i]! - X[l]!;
      }
    }
    const l = Math.sqrt(nx * nx + ny * ny) || 1;
    nx /= l;
    ny /= l;
    const out = (b.x - bx) * nx + (b.y - by) * ny; // positive = outside
    const inside = b.layer === INSIDE;

    if (c.isOpen(bs) && !(c.hold >= 1 && this.stays(b))) {
      if (inside && out > 0) b.layer = OUTSIDE;
      else if (!inside && out < 0) b.layer = INSIDE;
    } else {
      const margin = 0.3 * b.a + (inside ? 0 : c.thickness);
      const lack = margin - (inside ? -out : out);
      if (lack > 0) {
        const way = inside ? -1 : 1;
        b.shell = 0;
        if (lack > margin - 1) {
          b.x = bx + nx * way * 2;
          b.y = by + ny * way * 2;
        } else {
          b.x += nx * way * Math.min(lack, 6) * 0.35;
          b.y += ny * way * Math.min(lack, 6) * 0.35;
        }
        const vn = b.vx * nx + b.vy * ny;
        if (inside ? vn > 0 : vn < 0) {
          b.vx -= nx * vn;
          b.vy -= ny * vn;
        }
      }
    }
    this.passage(b, c);
  }

  /** Watch somebody in an opening: stuck, and finally through. */
  private passage(b: Bean, c: Container): void {
    if (b.slotIn < 0) return;
    const o = c.openings[b.slotIn]!;
    const e = ((o.ax - b.x) * o.nx + (o.ay - b.y) * o.ny) / b.a;
    const tight = Math.max(0, 1 - o.gap / (2 * b.a));
    if (b.depth === 0 && tight > 0.1 && Math.abs(e) < 0.4 && Math.abs(b.vx) + Math.abs(b.vy) < 120) {
      b.depth = 1;
      this.emit('stuck', b.id, -1, b.x, b.y, tight, o.id, b.cameFrom === OUTSIDE);
    }
    const now = Math.min(1, tight * 1.6 + 0.3 * b.pressure);
    if (now > b.peak) b.peak = now;
    const inward = b.cameFrom === OUTSIDE;
    if (b.layer === b.cameFrom || (inward ? e : -e) < 0.42) return;
    this.emit('pop', b.id, -1, b.x, b.y, b.peak, o.id, inward);
    b.cameFrom = b.layer;
    b.greased = 0;
    const { popKick } = this.tuning;
    const power = b.peak * popKick;
    const s = inward ? -1 : 1;
    b.vx += o.nx * s * power * 0.9;
    b.vy += o.ny * s * power * 0.9;
    dent(b, o.nx, o.ny, -power);
    b.peak = 0;
    b.depth = 0;
    for (let i = 0; i < this.beans.length; i++) {
      const q = this.beans[i]!;
      if (q === b || q.layer !== b.layer || q.layer === OUTSIDE) continue;
      const dx = q.x - b.x;
      const dy = q.y - b.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const reach = b.a * 4.5;
      if (d > reach) continue;
      const f = (power * (1 - d / reach)) / Math.sqrt(q.m);
      q.vx += (dx / d) * f;
      q.vy += (dy / d) * f;
      dent(q, dx / d, dy / d, f);
    }
    c.kick(o.ax, o.ay, 160, inward ? power * 0.25 : -power * 0.25);
  }

  // ── Outlines ──────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * Every limit (free skin, neighbour, wall, street, hand) is one term (1 / radius)^8 per ray. Their sum to the power of
   * -1/8 is a soft minimum: flat where one limit rules, round where two meet. That is what makes corners fleshy.
   */
  private shape(dt: number): void {
    this.cut.fill(0, 0, this.beans.length * RAYS);
    this.cutByNeighbours();
    for (let i = 0; i < this.beans.length; i++) {
      const b = this.beans[i]!;
      const o = i * RAYS;
      this.freeSkin(b);
      this.wallHit.fill(0);
      if (b.layer !== LOOSE && this.container && !this.container.broken) this.cutByShell(b, o, this.container);
      const street = this.groundFor(b);
      if (b.layer !== INSIDE && street - b.y < b.a * 2) this.cutByLine(o, 0, 1, Math.max(street - b.y, b.a * 0.25), 0);
      this.cutByPushers(b, o);
      this.settle(b, o, dt);
    }
  }

  private freeSkin(b: Bean): void {
    const { free } = this;
    const v2 = b.vx * b.vx + b.vy * b.vy;
    // Longer along the way they fly; long towards the hand that pulls them.
    const st = v2 > 1 ? (0.2 * v2) / (v2 + 900000) / v2 : 0;
    let gx = 0;
    let gy = 0;
    let gl = 0;
    if (b.grab) {
      gx = b.gx - b.x;
      gy = b.gy - b.y;
      gl = Math.sqrt(gx * gx + gy * gy);
      if (gl > 1) {
        gx /= gl;
        gy /= gl;
      }
      gl = Math.min(0.3, gl / 500);
    }
    const base = b.lam * b.a;
    for (let k = 0; k < RAYS; k++) {
      const cx = RAY_X[k]!;
      const cy = RAY_Y[k]!;
      const c = cx * b.ux + cy * b.uy;
      const w = cx * b.vx + cy * b.vy;
      let s = 1 + b.tall * (2 * c * c - 1) + b.pear * c * (4 * c * c - 3) + st * (2 * w * w - v2);
      if (gl > 0) {
        const g = cx * gx + cy * gy;
        if (g > 0) s += gl * g * g * g * g;
      }
      free[k] = base * s;
    }
  }

  private cutByNeighbours(): void {
    const { beans, pi, pj, pg, cut } = this;
    for (let p = 0; p < this.pairs; p++) {
      const i = pi[p]!;
      const j = pj[p]!;
      const a = beans[i]!;
      const b = beans[j]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const nx = dx / d;
      const ny = dy / d;
      const ca = nx * a.ux + ny * a.uy;
      const cb = -nx * b.ux - ny * b.uy;
      const ra = a.a * a.lam * (1 + a.tall * (2 * ca * ca - 1) + a.pear * ca * (4 * ca * ca - 3));
      const rb = b.a * b.lam * (1 + b.tall * (2 * cb * cb - 1) + b.pear * cb * (4 * cb * cb - 3));
      // Where the two inflated circles cross: both outlines reach the ends of the contact line at the same point.
      let h = (d * d + ra * ra - rb * rb) / (2 * d);
      const share = d / (a.a + b.a);
      const lo = 0.82 * share * a.a;
      const hi = d - 0.82 * share * b.a;
      if (h < lo) h = lo;
      else if (h > hi) h = hi;
      // The firmer one presses into the softer: the line is an arc with this curvature.
      let bend = (1 / a.a - 1 / b.a) * 1.1 + ((a.firm + a.puff - b.firm - b.puff) * 2.4) / (a.a + b.a);
      const w2 = Math.max(1, Math.min(ra * ra - h * h, 0.6 * Math.min(ra, rb) ** 2));
      const most = (0.42 * Math.min(h, d - h)) / w2;
      if (bend > most) bend = most;
      else if (bend < -most) bend = -most;
      const sag = (bend * w2) / 2;
      const g = pg[p]!;
      const Ca = h + sag;
      const Cb = d - h - sag;
      const ha = g / (2 * Ca);
      const hb = g / (2 * Cb);
      const oi = i * RAYS;
      const oj = j * RAYS;
      const qa = 2 * bend * Ca;
      const qb = -2 * bend * Cb;
      for (let k = 0; k < RAYS; k++) {
        const B = RAY_X[k]! * nx + RAY_Y[k]! * ny;
        if (B < 0.12) continue;
        const s2 = 1 - B * B;
        const Da = B * B + qa * s2;
        if (Da > 0) {
          const q = (B + Math.sqrt(Da)) * ha;
          const q2 = q * q;
          const q4 = q2 * q2;
          cut[oi + k]! += q4 * q4;
        }
        const Db = B * B + qb * s2;
        if (Db > 0) {
          const q = (B + Math.sqrt(Db)) * hb;
          const q2 = q * q;
          const q4 = q2 * q2;
          cut[oj + (k < HALF ? k + HALF : k - HALF)]! += q4 * q4;
        }
      }
    }
  }

  /** Cut by a line at distance h in direction n, or by an arc that bulges towards the person (bend < 0). */
  private cutByLine(o: number, nx: number, ny: number, h: number, bend: number): void {
    const { cut } = this;
    const q0 = 2 * bend * h;
    const f = 1 / (2 * h);
    for (let k = 0; k < RAYS; k++) {
      const B = RAY_X[k]! * nx + RAY_Y[k]! * ny;
      if (B < 0.05) continue;
      const D = B * B + q0 * (1 - B * B);
      if (D <= 0) continue;
      const q = (B + Math.sqrt(D)) * f;
      const q2 = q * q;
      const q4 = q2 * q2;
      cut[o + k]! += q4 * q4;
    }
  }

  private cutByPushers(b: Bean, o: number): void {
    for (let i = 0; i < this.pushers.length; i++) {
      const p = this.pushers[i]!;
      if (!p.on || (p.only >= 0 && p.only !== b.id) || (p.layer >= 0 && p.layer !== b.layer)) continue;
      const tx = -Math.sin(p.angle);
      const ty = Math.cos(p.angle);
      const s = Math.max(-p.half, Math.min(p.half, (b.x - p.x) * tx + (b.y - p.y) * ty));
      const dx = p.x + tx * s - b.x;
      const dy = p.y + ty * s - b.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      if (d > (b.a + p.radius) * 1.5) continue;
      const h = Math.max(d - p.radius, 0.3 * b.a);
      this.cutByLine(o, dx / d, dy / d, h, p.half > 0 ? 0 : -Math.min(0.45 / p.radius, 0.3 / h));
    }
  }

  private cutByShell(b: Bean, o: number, c: Container): void {
    const { cut, free, wallHit, wallAt, angle } = this;
    const inside = b.layer === INSIDE;
    const X = inside ? c.x : c.ox;
    const Y = inside ? c.y : c.oy;
    const n = c.n;
    const reach = b.a * b.lam * 1.35 + c.spacing;
    if (b.shell > reach + 30 && !c.moving) return;
    const reach2 = reach * reach;
    const { x, y } = b;
    const toRay = RAYS / TAU;
    let any = false;
    let had = false;
    // Angles of the near nodes, in rays; a node between two far ones is not needed.
    let prevNear = (X[n - 1]! - x) ** 2 + (Y[n - 1]! - y) ** 2 < reach2;
    const firstNear = (X[0]! - x) ** 2 + (Y[0]! - y) ** 2 < reach2;
    let near = firstNear;
    for (let k = 0; k < n; k++) {
      const j = k === n - 1 ? 0 : k + 1;
      const nextNear = j === 0 ? firstNear : (X[j]! - x) ** 2 + (Y[j]! - y) ** 2 < reach2;
      if (near || prevNear || nextNear) {
        angle[k] = Math.atan2(Y[k]! - y, X[k]! - x) * toRay;
        any = true;
      } else angle[k] = NaN;
      prevNear = near;
      near = nextNear;
    }
    if (any) {
      for (let k = 0; k < n; k++) {
        const j = k === n - 1 ? 0 : k + 1;
        const a0 = angle[k]!;
        const a1 = angle[j]!;
        if (a0 !== a0 || a1 !== a1) continue;
        let turn = a1 - a0;
        if (turn > HALF) turn -= RAYS;
        else if (turn < -HALF) turn += RAYS;
        // Seen from inside the ring runs clockwise, from outside the other way: skip what faces away.
        if (inside ? turn <= 0 : turn >= 0) continue;
        const from = inside ? a0 : a0 + turn;
        const to = inside ? a0 + turn : a0;
        const ex = X[j]! - X[k]!;
        const ey = Y[j]! - Y[k]!;
        const wx = X[k]! - x;
        const wy = Y[k]! - y;
        const num = wx * ey - wy * ex;
        for (let r = Math.ceil(from); r <= to; r++) {
          const m = ((r % RAYS) + RAYS) % RAYS;
          const den = RAY_X[m]! * ey - RAY_Y[m]! * ex;
          if (den === 0) continue;
          const t = num / den;
          if (!(t > 0)) continue;
          const q = 1 / Math.max(t, 1);
          if (q <= wallHit[m]!) continue;
          wallHit[m] = q;
          const u = Math.abs(ex) > Math.abs(ey) ? (RAY_X[m]! * t - wx) / ex : (RAY_Y[m]! * t - wy) / ey;
          wallAt[m] = k + u;
          had = true;
        }
      }
    }
    if (had) {
      for (let k = 0; k < RAYS; k++) {
        let q = wallHit[k]!;
        if (q === 0) continue;
        if (c.openings.length) {
          // Through a gap flesh swells out in a round cap: nothing at the posts, all of it in the middle.
          for (let i = 0; i < c.openings.length; i++) {
            const g = c.openings[i]!;
            let s = (wallAt[k]! - g.s0) % n;
            if (s < 0) s += n;
            const L = g.sOpen - g.s0;
            if (s >= L) continue;
            const v = (2 * s) / L - 1;
            const t = 1 / q;
            q = 1 / (t + (Math.max(0, free[k]! - t) + 0.25 * b.a) * Math.sqrt(1 - v * v));
            wallHit[k] = 0;
            break;
          }
        }
        const q2 = q * q;
        const q4 = q2 * q2;
        cut[o + k]! += q4 * q4;
      }
    }
    if (b.slotIn >= 0) this.cutByPosts(b, o, c.openings[b.slotIn]!, c.thickness);
  }

  /** The posts are round rubber: they pinch a waist, not a slit. */
  private cutByPosts(b: Bean, o: number, g: OpeningState, thickness: number): void {
    const { cut } = this;
    const rho = thickness * 0.5 + 9;
    for (let e = 0; e < 2; e++) {
      const px = (e ? g.bx : g.ax) + g.nx * thickness * 0.5 - b.x;
      const py = (e ? g.by : g.ay) + g.ny * thickness * 0.5 - b.y;
      if (px * px + py * py > (b.a * b.lam * 1.4) ** 2) continue;
      for (let k = 0; k < RAYS; k++) {
        const along = RAY_X[k]! * px + RAY_Y[k]! * py;
        if (along <= 0) continue;
        const off = (RAY_X[k]! * py - RAY_Y[k]! * px) / rho;
        const off2 = off * off;
        if (off2 > 4) continue;
        const q = 1 / ((1 + off2 * off2) * Math.max(along - rho * 0.5, 0.2 * b.a));
        const q2 = q * q;
        const q4 = q2 * q2;
        cut[o + k]! += q4 * q4;
      }
    }
  }

  /** From limits to skin: soft minimum, no spikes, area kept, springs. */
  private settle(b: Bean, o: number, dt: number): void {
    const { cut, free, goalRay, wallHit } = this;
    const { skin, skinDamp, slosh, swellRate, swellMax } = this.tuning;
    const ray = b.ray;
    const rv = b.rv;
    const least = 0.16 * b.a;
    let walls = 0;
    for (let k = 0; k < RAYS; k++) {
      const f = 1 / free[k]!;
      const f2 = f * f;
      const f4 = f2 * f2;
      const all = cut[o + k]! + f4 * f4;
      goalRay[k] = Math.max(least, 1 / Math.sqrt(Math.sqrt(Math.sqrt(all))));
      const w = wallHit[k]!;
      if (w > 0 && w * goalRay[k]! > 0.93) walls++;
      free[k] = cut[o + k]! / all; // from here on: how much of the limit is contact, 0..1
    }
    // Flesh has no corners. A straight contact line bends upwards in polar terms and is left alone; a tip bends downwards
    // and is lowered until it is as round as a thumb.
    // In a doorway flesh has only two ways to go, so it goes there: both halves swell further than a crowd would let them.
    const jam = b.slotIn >= 0 ? Math.min(1, b.peak * 2.5) : 0;
    const tip = TIP + Math.max(TIP_PRESSED * Math.min(1, b.pressure * 0.7) ** 2, 0.045 * jam);
    for (let pass = 0, more = true; pass < 6 && more; pass++) {
      more = false;
      let before = goalRay[RAYS - 1]!;
      for (let k = 0; k < RAYS; k++) {
        const max = (before + goalRay[k === RAYS - 1 ? 0 : k + 1]!) * tip;
        before = goalRay[k]!;
        if (before > max) {
          before = goalRay[k] = max;
          more = true;
        }
      }
    }
    let area = 0;
    let mx = 0;
    let my = 0;
    for (let k = 0; k < RAYS; k++) {
      const j = k === RAYS - 1 ? 0 : k + 1;
      const r0 = goalRay[k]!;
      const r1 = goalRay[j]!;
      area += r0 * r1;
      mx += r0 * r1 * (r0 * RAY_X[k]! + r1 * RAY_X[j]!);
      my += r0 * r1 * (r0 * RAY_Y[k]! + r1 * RAY_Y[j]!);
    }
    const ease = Math.min(1, dt * 18);
    b.midX += (mx / (3 * area) - b.midX) * ease;
    b.midY += (my / (3 * area) - b.midY) * ease;
    area *= 0.5 * Math.sin(TAU / RAYS);
    const share = area / (0.99162 * Math.PI * b.a * b.a);
    // Between two posts nearly every side is taken, so the free ones must give fast and far, or the person seems to shrink.
    b.lam += ((1 / Math.max(share, 0.3) - 1) * swellRate * (1 + 2 * jam) - Math.max(0, b.lam - 1.2) * 1.5 * (1 - jam)) * dt;
    b.lam = Math.min(swellMax + 1.1 * jam, Math.max(0.92, b.lam));

    const w2 = skin * skin;
    const c = 2 * skinDamp * skin;
    const ax = b.ax * slosh;
    const ay = b.ay * slosh;
    const al = Math.sqrt(ax * ax + ay * ay);
    const cap = al > 14000 ? 14000 / al : 1;
    const ia = al > 1 ? cap / al : 0;
    let far = 0;
    let prev = ray[RAYS - 1]! - goalRay[RAYS - 1]!;
    const first = ray[0]! - goalRay[0]!;
    let here = first;
    for (let k = 0; k < RAYS; k++) {
      const next = k === RAYS - 1 ? first : ray[k + 1]! - goalRay[k + 1]!;
      const g = free[k]!;
      const d = RAY_X[k]! * ax + RAY_Y[k]! * ay;
      // Speeding up flattens the body along the push and widens it across.
      const v = rv[k]! + (-w2 * here + 700 * (prev + next - 2 * here) - c * rv[k]! + 0.5 * al * cap - d * d * ia) * dt;
      let r = ray[k]! + v * dt;
      const goal = goalRay[k]!;
      const hold = g * g * 0.55;
      r += (goal - r) * hold;
      rv[k] = v * (1 - 0.45 * g);
      const max = goal * (1 + 0.22 * (1 - g) * (1 - g));
      const min = Math.max(goal * 0.7, least);
      if (r > max) {
        r = max;
        if (rv[k]! > 0) rv[k] = 0;
      } else if (r < min) {
        r = min;
        if (rv[k]! < 0) rv[k] = 0;
      }
      ray[k] = r;
      if (r > far) far = r;
      prev = here;
      here = next;
    }

    b.reach = far;
    const f = Math.min(1, dt * 10);
    const tight = Math.min(1, Math.max(0, (b.lam - 1.02) * 1.5 + (1 - share) * 1.6 + b.pressure * 0.22));
    b.squeeze += (tight - b.squeeze) * f;
    b.wall += (walls / RAYS - b.wall) * f;
    // Pressed people stiffen up for a moment, so the lines between them swing too.
    b.puffV += (-520 * b.puff - 7 * b.puffV + Math.min(60, al * 0.004)) * dt;
    b.puff += b.puffV * dt;
  }
}

/** Flatten the skin along n for a moment. */
function dent(b: Bean, nx: number, ny: number, speed: number): void {
  const s = Math.max(-900, Math.min(900, speed));
  for (let k = 0; k < RAYS; k++) {
    const d = RAY_X[k]! * nx + RAY_Y[k]! * ny;
    b.rv[k]! += s * (0.5 - d * d);
  }
}
