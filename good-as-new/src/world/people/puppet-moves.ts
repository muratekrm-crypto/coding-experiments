/**
 * Walking, turning round, sitting down and standing up. It decides where the feet stand, where the
 * hips are and how trunk and arms go along; puppet.ts bends the legs until that is true. A foot that
 * stands on the ground stays there to the millimetre: everything else follows from the feet.
 *
 * Time is counted in poses, twelve to the second. On twos `advance(1)` is called for each of them,
 * a smooth puppet is given fractions. Metres and degrees, in the space the puppet stands in.
 */
import { Vector3 } from 'three';
import { SIDES, way } from './puppet-rig.ts';
import type { Side } from './puppet-rig.ts';

const DEG = 180 / Math.PI;

/** How somebody walks. Small numbers, but nobody is recognised by anything sooner. */
export interface Gait {
  /** Length of a step as a share of the leg. */
  step: number;
  /** Poses for one step: five hurries, six walks, eight is old. */
  poses: number;
  /** Centimetres that the hips go to the side over the standing leg, and down when the weight arrives. */
  sway: number;
  bob: number;
  /** Degrees that the hips turn with the legs, and the chest against them. */
  twist: number;
  /** Degrees that the arms swing. */
  swing: number;
  /** Degrees that the trunk leans forward while walking, and always. */
  lean: number;
  stoop: number;
  /** Degrees that the feet point outwards, more than they were modelled. */
  turnout: number;
  /** Centimetres that a foot is lifted, and how much it rolls from the heel over the toes, 0 to 1. */
  lift: number;
  roll: number;
  /** How far the feet are apart while walking, as a share of how they stand. */
  wide: number;
  /** How far apart they are when he stands, 1 as he was made; and how much one leg is let go meanwhile: 0 is attention,
   * 1 anybody, and below zero that foot is before him and not behind. */
  stand: number;
  loose: number;
  /** One leg is slower than the other, 0 to 0.3. */
  limp: number;
  /** Poses to sit down; to get up it is a little less. */
  sit: number;
}

export const GAIT: Gait = {
  step: 0.72, poses: 6, sway: 2.2, bob: 1.4, twist: 5, swing: 22, lean: 2.5, stoop: 0, turnout: 0, lift: 4, roll: 1, wide: 0.55, stand: 1, loose: 1, limp: 0, sit: 15,
};

/** Measures of the body that the movement needs. Metres. */
export interface Measures {
  /** Height of the hip joints when standing, and how far they are from the ankles at most. */
  hip: number;
  leg: number;
  thigh: number;
  /** Ankle above the ground, half the distance between the feet. */
  ankle: number;
  half: number;
  /** From the ankle to the ball of the foot and to the end of the heel. */
  ball: number;
  ballHigh: number;
  heel: number;
  /** From the hip joints down to what one sits on. */
  flesh: number;
}

export interface Plant {
  /** On the ground, below the ankle. */
  readonly at: Vector3;
  /** Degrees; plus is to the left. */
  yaw: number;
}

export interface Seat {
  /** Where the middle of whoever sits there is, at the height of the seat. */
  at: Vector3;
  /** Which way one looks from there, degrees. */
  yaw: number;
}

/** Where a foot is right now. */
export interface FootNow {
  readonly at: Vector3;
  yaw: number;
  /** Degrees that the heel is lifted, or the toes below zero. */
  pitch: number;
  /** Above the ground. */
  high: number;
  /** 1 when the toes lie flat although the heel is lifted. */
  flat: number;
  planted: boolean;
}

type Task =
  | { kind: 'walk'; path: Path; yaw: number | null; far: number; every: number; begun: boolean; backs?: boolean }
  | { kind: 'sit'; seat: Seat }
  | { kind: 'stand' };

interface Sitting {
  seat: Seat;
  /** 0 to 1 on the way down, or up again. */
  t: number;
  up: boolean;
}

interface Step {
  side: Side;
  from: Plant;
  to: Plant;
  t: number;
  poses: number;
  /** Speed at the beginning and at the end, against the middle of the step. */
  start: number;
  end: number;
  /** The heel was already lifted this much. */
  pitch: number;
  /** Until when both feet stand. */
  leave: number;
  goesOn: boolean;
  long: number;
}

export const flat = (yaw: number, x: number, z: number, to = new Vector3()): Vector3 => {
  const [c, s] = [Math.cos(yaw / DEG), Math.sin(yaw / DEG)];
  return to.set(c * x + s * z, 0, c * z - s * x);
};
/** The way somebody looks who has turned by `yaw`, and the other way round. */
export const ahead = (yaw: number, far = 1): Vector3 => flat(yaw, 0, -far);
export const yawOf = (v: Vector3): number => Math.atan2(-v.x, -v.z) * DEG;
/** The short way round from one angle to another. */
export const between = (a: number, b: number): number => ((((b - a) % 360) + 540) % 360) - 180;
export const ease = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A line over the floor with its corners rounded, asked by how far one has come. */
export class Path {
  readonly #points: Vector3[] = [];
  readonly #far: number[] = [0];

  constructor(points: readonly Vector3[], round = 0.45) {
    const p = points.filter((q, i) => i === 0 || q.distanceTo(points[i - 1] as Vector3) > 0.02);
    p.forEach((q, i) => {
      const [a, b] = [p[i - 1], p[i + 1]];
      if (a === undefined || b === undefined) {
        this.#points.push(q.clone());
        return;
      }
      const r = Math.min(round, q.distanceTo(a) / 2, q.distanceTo(b) / 2);
      const [one, two] = [q.clone().lerp(a, r / q.distanceTo(a)), q.clone().lerp(b, r / q.distanceTo(b))];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        this.#points.push(one.clone().multiplyScalar((1 - t) ** 2).addScaledVector(q, 2 * t * (1 - t)).addScaledVector(two, t * t));
      }
    });
    for (let i = 1; i < this.#points.length; i++) {
      this.#far.push((this.#far[i - 1] as number) + (this.#points[i] as Vector3).distanceTo(this.#points[i - 1] as Vector3));
    }
  }

  get length(): number {
    return this.#far.at(-1) as number;
  }

  at(far: number): Vector3 {
    if (this.length === 0) return (this.#points[0] as Vector3).clone();
    const s = clamp(far, 0, this.length);
    let i = 1;
    while ((this.#far[i] as number) < s && i < this.#far.length - 1) i++;
    const [a, b] = [this.#far[i - 1] as number, this.#far[i] as number];
    return (this.#points[i - 1] as Vector3).clone().lerp(this.#points[i] as Vector3, (s - a) / Math.max(b - a, 1e-6));
  }

  yaw(far: number): number {
    const reach = Math.min(0.2, this.length / 2);
    const s = clamp(far, reach, this.length - reach);
    return yawOf(this.at(s + reach).sub(this.at(s - reach)));
  }
}

/** How sitting down goes: when, how far down, how far back, degrees that the trunk leans, hands on the knees. */
type Key = readonly [t: number, down: number, back: number, lean: number, hands: number];
const DOWN: readonly Key[] = [[0, 0, 0, 0, 0], [0.14, 0.03, 0.05, 9, 0.1], [0.45, 0.4, 0.55, 33, 0.8], [0.74, 0.93, 0.96, 31, 1], [0.84, 1.035, 1, 20, 1], [0.93, 0.99, 1, 6, 0.9], [1, 1, 1, 3, 0.8]];
const UP: readonly Key[] = [[0, 1, 1, 3, 0.8], [0.12, 1.01, 1.03, -4, 1], [0.4, 1.02, 0.93, 40, 1], [0.62, 0.62, 0.5, 38, 0.9], [0.82, 0.12, 0.08, 14, 0.2], [0.92, -0.004, -0.03, -2, 0], [1, 0, 0, 0, 0]];

function between5(keys: readonly Key[], t: number): Key {
  let i = 1;
  while ((keys[i] as Key)[0] < t && i < keys.length - 1) i++;
  const [p, a, b, n] = [keys[Math.max(0, i - 2)], keys[i - 1], keys[i], keys[Math.min(keys.length - 1, i + 1)]] as [Key, Key, Key, Key];
  const wide = b[0] - a[0];
  const s = clamp((t - a[0]) / wide, 0, 1);
  const of = (k: 1 | 2 | 3 | 4): number => {
    // No swinging past a key: where it turns round, it stops for a moment.
    const slope = (u: Key, v: Key, w: Key) => ((v[k] - u[k]) * (w[k] - v[k]) <= 0 ? 0 : (w[k] - u[k]) / (w[0] - u[0]));
    const [m0, m1] = [slope(p, a, b) * wide, slope(a, b, n) * wide];
    return a[k] * (2 * s ** 3 - 3 * s * s + 1) + m0 * (s ** 3 - 2 * s * s + s) + b[k] * (3 * s * s - 2 * s ** 3) + m1 * (s ** 3 - s * s);
  };
  return [t, of(1), of(2), of(3), of(4)];
}

/** What the trunk does later than the hips: it hangs on them like on a spring. */
export class Late {
  now = 0;
  #speed = 0;
  readonly #stiff: number;
  readonly #loss: number;

  constructor(stiff: number, loss: number) {
    this.#stiff = stiff;
    this.#loss = loss;
  }

  follow(to: number, poses: number): number {
    const parts = Math.max(1, Math.ceil(poses * 4));
    for (let i = 0; i < parts; i++) {
      this.#speed += ((to - this.now) * this.#stiff - this.#speed * this.#loss) * (poses / parts);
      this.now += this.#speed * (poses / parts);
    }
    return this.now;
  }
}

export class Moves {
  readonly gait: Gait;
  readonly #size: Measures;
  readonly #ground: (x: number, z: number) => number;

  // ---- Where everything is, for puppet.ts
  /** Middle between the feet, on the ground, and the way he faces. */
  readonly root = new Vector3();
  yaw = 0;
  /** The middle between the hip joints, and how the hips are turned against `yaw`. */
  readonly hips = new Vector3();
  readonly hipsTurn: [number, number, number] = [0, 0, 0];
  readonly trunk: { waist: [number, number, number]; chest: [number, number, number]; neck: [number, number, number] } = {
    waist: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0],
  };
  readonly arms: Record<Side, { swing: number; bend: number }> = { r: { swing: 0, bend: 0 }, l: { swing: 0, bend: 0 } };
  readonly feet: Record<Side, FootNow>;
  /** 0 to 1: the hands are on the knees. */
  hands = 0;
  /** 0 stands, 1 sits. */
  seated = 0;
  /** 0 stands still, 1 walks as fast as he does. */
  drive = 0;

  readonly #plants: Record<Side, Plant>;
  readonly #tasks: Task[] = [];
  #step: Step | null = null;
  #last: Side = 'l';
  #speed = 0;
  /** How far the toes were up when the foot landed that now carries him. */
  #landed = 0;
  /** The turn of the hips with the legs, which needs a moment to begin and to end. */
  #turned = 0;
  #sitting: Sitting | null = null;
  readonly #bow = new Late(0.32, 0.72);
  /** How much of him stands on one leg, 1 his right and -1 his left. The other foot is a little before it. */
  #rest: { on: number; to: number; left: number };
  readonly #free: Side;
  readonly #luck: () => number;

  constructor(size: Measures, { gait = {}, ground = () => 0, luck }: { gait?: Partial<Gait>; ground?: (x: number, z: number) => number; luck: () => number }) {
    this.gait = { ...GAIT, ...gait };
    this.#size = size;
    this.#ground = ground;
    this.#luck = luck;
    this.#free = luck() < 0.5 ? 'l' : 'r';
    const on = -way(this.#free) * mix(0.75, 1, luck());
    this.#rest = { on, to: on, left: 40 };
    const plant = (): Plant => ({ at: new Vector3(), yaw: 0 });
    const foot = (): FootNow => ({ at: new Vector3(), yaw: 0, pitch: 0, high: 0, flat: 1, planted: true });
    this.#plants = { r: plant(), l: plant() };
    this.feet = { r: foot(), l: foot() };
    this.place(new Vector3(), 0);
  }

  /** Puts him somewhere at once. */
  place(at: Vector3, yaw: number): void {
    this.#tasks.length = 0;
    this.#step = this.#sitting = null;
    this.seated = this.hands = this.drive = this.#speed = 0;
    for (const side of SIDES) this.#plants[side] = this.#stance(at, yaw, side);
    this.advance(0);
  }

  /** Sits there from the beginning. */
  placeSeated(seat: Seat): void {
    this.place(this.#before(seat), seat.yaw);
    this.#sitting = { seat, t: 1, up: false };
    this.advance(0);
  }

  get still(): boolean {
    return this.#step === null && this.#tasks.length === 0 && (this.#sitting === null || (this.#sitting.t >= 1 && !this.#sitting.up));
  }

  /** The foot in the air, and how much of its step is done, 0 to 1. */
  get stepping(): { side: Side; t: number } | null {
    return this.#step;
  }

  get sits(): boolean {
    return this.#sitting !== null;
  }

  /** Whatever he was going to do he isn't any more. The step that has begun is his last one there. */
  forget(): void {
    this.#tasks.length = 0;
  }

  /** Walks along the points; `yaw` is how he stands at the end. Things to do are done one after the other. */
  walk(points: readonly Vector3[], yaw: number | null = null, backs = false): void {
    if (this.#sitting !== null && !this.#tasks.some(({ kind }) => kind === 'stand')) this.stand();
    const path = new Path([this.#end(), ...points].map((p) => new Vector3(p.x, 0, p.z)));
    this.#tasks.push({ kind: 'walk', path, yaw, far: 0, every: 0, begun: false, backs });
  }

  turn(yaw: number): void {
    this.walk([this.#end()], yaw);
  }

  sit(seat: Seat): void {
    this.walk([this.#before(seat)], seat.yaw);
    this.#tasks.push({ kind: 'sit', seat });
  }

  stand(): void {
    this.#tasks.push({ kind: 'stand' });
  }

  /** Stops after the step that has begun. */
  stop(): void {
    this.#tasks.length = 0;
    if (this.#step !== null) {
      const middle = this.#lands(this.#step);
      this.#tasks.push({ kind: 'walk', path: new Path([middle, middle]), yaw: this.#step.to.yaw + way(this.#step.side) * this.gait.turnout, far: 0, every: 0, begun: false });
    }
  }

  /** Under the middle of him when this step is done. */
  #lands({ to, side }: Step): Vector3 {
    return to.at.clone().sub(flat(to.yaw + way(side) * this.gait.turnout, way(side) * this.#size.half, 0));
  }

  /** Where he will be when everything planned is done. */
  #end(): Vector3 {
    for (let i = this.#tasks.length - 1; i >= 0; i--) {
      const task = this.#tasks[i] as Task;
      if (task.kind === 'walk') return task.path.at(Infinity);
      if (task.kind === 'sit') return this.#before(task.seat);
    }
    if (this.#step !== null) return this.#lands(this.#step);
    return this.#plants.r.at.clone().add(this.#plants.l.at).multiplyScalar(0.5);
  }

  /** Where one stands to sit down there. */
  #before({ at, yaw }: Seat): Vector3 {
    return at.clone().setY(0).add(ahead(yaw, this.#size.thigh * 0.93));
  }

  #stance(at: Vector3, yaw: number, side: Side, wide?: number): Plant {
    // Hardly anybody stands to attention: the leg that has nothing to carry goes its own way.
    // Who lets it go far does it with both, half each way: the middle of him is still where he was sent.
    const { loose } = this.gait;
    const shared = Math.abs(loose) > 1 ? loose / 2 : 0;
    const lazy = wide === undefined ? 0.01 * (side === this.#free ? loose - shared : -shared) : 0;
    const p = at.clone().add(flat(yaw, way(side) * (this.#size.half * (wide ?? this.gait.stand) + Math.abs(lazy) * 2), lazy * 5));
    p.y = this.#ground(p.x, p.z);
    return { at: p, yaw: yaw - way(side) * this.gait.turnout };
  }

  // ---- Which foot goes where next

  #next(side: Side): { to: Plant; walking: boolean } | null {
    const task = this.#tasks[0];
    if (task?.kind !== 'walk') return null;
    const { path } = task;
    const other: Side = side === 'r' ? 'l' : 'r';
    const now = this.#plants[other].yaw + way(other) * this.gait.turnout;
    // Half a metre back or to the side: nobody turns round for that.
    const near = path.length < NEAR || task.backs === true;
    const last = task.yaw ?? (near ? this.yaw : path.yaw(path.length));
    if (path.length > 0.02) {
      const long = this.gait.step * this.#size.leg * (task.backs === true ? 0.8 : near ? 0.55 : 1);
      if (task.every === 0) task.every = path.length / Math.max(1, Math.round(path.length / long));
      const off = near ? 0 : between(now, path.yaw(task.far));
      if (task.far === 0 && Math.abs(off) > 52) {
        const yaw = now + clamp(off, -48, 48);
        return { to: this.#stance(path.at(0), yaw, side), walking: false };
      }
      const far = task.far + task.every;
      if (far < path.length - 0.01) {
        const yaw = near ? last : path.yaw(far);
        return { to: this.#stance(path.at(far), now + clamp(between(now, yaw), -48, 48), side, near ? 0.9 : this.gait.wide), walking: true };
      }
    }
    // The last steps: on the spot, until both feet stand as they should.
    const to = this.#stance(path.at(path.length), now + clamp(between(now, last), -48, 48), side);
    const { at, yaw } = this.#plants[side];
    if (at.distanceTo(to.at) < 0.012 && Math.abs(between(yaw, to.yaw)) < 3) return null;
    return { to, walking: task.far < path.length - 0.01 };
  }

  #begin(): void {
    for (;;) {
      const task = this.#tasks[0];
      if (task === undefined) return;
      if (task.kind === 'sit') {
        this.#tasks.shift();
        this.#sitting = { seat: task.seat, t: 0, up: false };
        return;
      }
      if (task.kind === 'stand') {
        this.#tasks.shift();
        if (this.#sitting === null) continue;
        this.#sitting.t = 0;
        this.#sitting.up = true;
        return;
      }
      if (this.#stepOff(task)) return;
      this.#tasks.shift();
    }
  }

  #stepOff(task: Task & { kind: 'walk' }): boolean {
    let side: Side = this.#last === 'r' ? 'l' : 'r';
    if (!task.begun) {
      task.begun = true;
      // Whoever turns opens with the foot on that side, or he would stand in his own way.
      const goal = task.path.length > NEAR && task.backs !== true ? task.path.yaw(0) : task.yaw ?? this.yaw;
      const off = between(this.yaw, goal);
      if (Math.abs(off) > 12) side = off > 0 ? 'l' : 'r';
    }
    let next = this.#next(side);
    if (next === null) {
      side = side === 'r' ? 'l' : 'r';
      next = this.#next(side);
      if (next === null) return false;
    }
    const { to, walking } = next;
    const from = this.#plants[side];
    if (walking) task.far = Math.min(task.path.length, task.far + task.every);
    const long = from.at.distanceTo(to.at);
    const full = 2 * this.gait.step * this.#size.leg;
    const limps = this.gait.limp > 0 && side === 'l' ? 1 : 0;
    const poses = Math.max(4, Math.round(this.gait.poses * mix(0.8, 1, clamp(long / full, 0, 1))) - limps);
    // Looking one step further tells how fast he has to be at the end of this one.
    this.#plants[side] = to;
    const after = this.#next(side === 'r' ? 'l' : 'r');
    this.#plants[side] = from;
    const other = this.#plants[side === 'r' ? 'l' : 'r'];
    const goes = to.at.clone().sub(from.at).multiplyScalar(0.5);
    const goesNext = after === null ? new Vector3() : after.to.at.clone().sub(other.at).multiplyScalar(0.5);
    const far = Math.max(goes.length(), 1e-4);
    const along = goes.clone().divideScalar(far);
    this.#step = {
      side, from, to, t: 0, poses, long: clamp(long / full, 0, 1),
      start: clamp((this.#speed * poses) / far, 0, 2.6),
      end: clamp(goesNext.dot(along) / far, 0, 2.6),
      pitch: Math.max(0, this.feet[side].pitch),
      leave: this.#speed > 0.002 ? 0.17 : 0.28,
      goesOn: goesNext.length() > this.#size.half * 1.2,
    };
    return true;
  }

  // ---- Time

  /** Lets time pass, counted in poses, and works out everything. */
  advance(poses: number): void {
    let left = poses;
    if (this.#sitting !== null && (this.#sitting.t < 1 || this.#sitting.up)) this.#seat(left);
    else {
      if (this.#step === null && left > 0) this.#begin();
      while (this.#step !== null && left > 0) {
        const step = this.#step;
        const need = (1 - step.t) * step.poses;
        if (left < need - 1e-6) {
          step.t += left / step.poses;
          left = 0;
        } else {
          left -= need;
          this.#land(step);
          this.#begin();
        }
      }
    }
    const want = this.#step === null ? 0 : clamp(this.#step.long * 1.1, 0.12, 1);
    this.drive += (want - this.drive) * (1 - 0.72 ** poses);
    this.#idle(poses);
    this.#work(poses);
  }

  #land(step: Step): void {
    this.#plants[step.side] = step.to;
    this.#last = step.side;
    this.#speed = (step.end * step.from.at.distanceTo(step.to.at) * 0.5) / step.poses;
    this.#landed = step.goesOn ? -TOES_UP * this.gait.roll * step.long : 0;
    const other = this.feet[step.side === 'r' ? 'l' : 'r'];
    other.pitch = step.goesOn ? HEEL_UP * this.gait.roll * step.long : 0;
    this.#step = null;
  }

  #seat(poses: number): void {
    const s = this.#sitting as Sitting;
    s.t = Math.min(1, s.t + poses / Math.round(this.gait.sit * (s.up ? 0.92 : 1)));
    if (s.up && s.t >= 1) {
      this.#sitting = null;
      this.seated = this.hands = 0;
    }
  }

  /** Whoever stands, stands on one leg more than on the other, and now and then changes his mind. */
  #idle(poses: number): void {
    const rest = this.#rest;
    rest.left -= poses;
    if (rest.left < 0) {
      // Mostly back onto the same one; for a while on both.
      rest.to = -way(this.#free) * (Math.abs(rest.to) > 0.5 && this.#luck() < 0.4 ? mix(-0.2, 0.3, this.#luck()) : mix(0.7, 1, this.#luck()));
      rest.left = mix(50, 170, this.#luck());
    }
    rest.on += (rest.to - rest.on) * (1 - 0.86 ** poses);
  }

  // ---- What that means for the body

  #work(poses: number): void {
    const { gait, feet } = this;
    const { half, hip } = this.#size;
    for (const side of SIDES) {
      const { at, yaw } = this.#plants[side];
      const foot = feet[side];
      foot.at.copy(at);
      foot.yaw = yaw;
      foot.high = 0;
      foot.flat = 1;
      foot.planted = true;
      if (this.#step === null) foot.pitch = 0;
    }
    const middle = new Vector3().addVectors(feet.r.at, feet.l.at).multiplyScalar(0.5);
    const straight = (side: Side) => this.#plants[side].yaw + way(side) * gait.turnout;
    let yaw = straight('r') + between(straight('r'), straight('l')) / 2;
    let [side, bob, turn, lean] = [0, 0, 0, 0];
    const still = 1 - Math.min(1, this.drive * 2.5);
    const step = this.#step;
    if (step !== null) {
      const { t, to, long } = step;
      const stands: Side = step.side === 'r' ? 'l' : 'r';
      const e = hermite(t, step.start, step.end);
      const was = middle.clone();
      const becomes = feet[stands].at.clone().add(to.at).multiplyScalar(0.5);
      middle.lerpVectors(was, becomes, e);
      const [y0, y1] = [yaw, straight(stands) + between(straight(stands), to.yaw + way(step.side) * gait.turnout) / 2];
      yaw = y0 + between(y0, y1) * ease(t);
      this.#swing(step, feet[step.side]);
      this.#bear(step, feet[stands]);
      const s = Math.sin(Math.PI * t);
      // Slowly, the whole weight has to be over one foot before the other can leave the ground.
      side = way(stands) * s * (gait.sway * 0.01 + (1 - long) * half * 0.5);
      bob = gait.bob * 0.01 * this.drive * (Math.cos(2 * Math.PI * (t - 0.12)) * 0.5 + 0.5);
      turn = way(stands) * Math.cos(Math.PI * t) * long;
      lean = gait.lean * this.drive;
    }
    this.#turned += (turn - this.#turned) * (1 - 0.35 ** poses);
    for (const arm of SIDES) {
      const now = this.arms[arm];
      const back = step === null ? 0 : arm === step.side ? 1 : -1;
      const swing = back * Math.cos(Math.PI * (step?.t ?? 0) - 0.2) * gait.swing * Math.min(1, (step?.long ?? 0) * 1.15);
      now.swing += (swing - now.swing) * (1 - 0.4 ** poses);
      now.bend += ((8 + 0.6 * Math.max(0, now.swing)) * Math.min(1, this.drive * 1.4) - now.bend) * (1 - 0.5 ** poses);
    }
    this.root.copy(middle);
    this.yaw = yaw;
    const { on } = this.#rest;
    const stand = still * (1 - this.seated);
    const eased = on * Math.min(1.35, Math.abs(this.gait.loose));
    side += eased * 0.028 * stand;
    let roll = -eased * 4.4 * stand;                                          // the hip of the free leg hangs
    if (step !== null) roll = -Math.sign(side) * Math.abs(Math.sin(Math.PI * step.t)) * gait.sway * 1.15 * Math.max(step.long, 0.3);
    this.hips.copy(middle).add(flat(yaw, side, 0));
    this.hips.y = middle.y + hip - 0.002 - 0.003 * this.drive - bob - Math.abs(eased) * 0.006 * stand;
    const pelvis = this.#turned * gait.twist;

    let bow = lean + gait.stoop;
    if (this.#sitting !== null) {
      const { seat, t, up } = this.#sitting;
      const [, down, back, over, hands] = between5(up ? UP : DOWN, t);
      this.seated = clamp(down, 0, 1);
      this.hands = hands;
      const low = seat.at.y + this.#size.flesh;
      this.hips.lerp(new Vector3(seat.at.x, this.hips.y, seat.at.z), back);
      this.hips.y = mix(this.hips.y, low, down);
      this.root.lerp(seat.at.clone().setY(middle.y), back);
      bow += over;
    }
    // The trunk arrives a little later than the feet, and sways on when they stop.
    const late = this.#bow.follow(bow, poses);
    if (poses === 0) this.#bow.now = bow;
    const share = this.seated > 0 ? 0.55 : 0.25;
    this.hipsTurn[0] = -late * share;
    this.hipsTurn[1] = pelvis;
    this.hipsTurn[2] = roll;
    this.trunk.waist[0] = -late * (1 - share) * 0.45;
    this.trunk.chest[0] = -late * (1 - share) * 0.55;
    this.trunk.waist[1] = -pelvis * 0.9;
    this.trunk.chest[1] = -pelvis * 0.9;
    this.trunk.waist[2] = -roll * 0.75;
    this.trunk.chest[2] = -roll * (step === null ? 0.8 : 0.5);
    this.trunk.neck[0] = late * 0.55;                                      // the eyes stay level
    this.trunk.neck[1] = pelvis * 0.6;
    this.trunk.neck[2] = roll * 0.2;
  }

  /** The foot in the air: off over the toes, down on the heel. */
  #swing(step: Step, foot: FootNow): void {
    const { gait } = this;
    const { t, leave, from, to, long } = step;
    const heel = HEEL_UP * gait.roll * long * 1.5 + 6;
    if (t <= leave) {
      foot.at.copy(from.at);
      foot.yaw = from.yaw;
      foot.pitch = mix(step.pitch, Math.max(heel, step.pitch), ease(t / leave));
      return;
    }
    const u = (t - leave) / (1 - leave);
    const s = u * u * (3 - 2 * u);
    foot.planted = u >= 1;
    foot.at.lerpVectors(from.at, to.at, s);
    foot.yaw = from.yaw + between(from.yaw, to.yaw) * s;
    const highest = Math.max(this.#ground(foot.at.x, foot.at.z), mix(from.at.y, to.at.y, s));
    const over = Math.abs(to.at.y - from.at.y) * 0.6;
    foot.high = highest - foot.at.y + (gait.lift * 0.01 * (0.55 + 0.45 * long) + over) * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 1.2 * (u < 1 ? 1 : 0);
    const toes = step.goesOn ? -TOES_UP * gait.roll * long : 0;
    foot.pitch = u < 0.5 ? mix(heel, 4, ease(u / 0.5)) : mix(4, toes, ease((u - 0.5) / 0.45));
    foot.flat = 1 - ease(u / 0.35);
  }

  /** The foot that carries him: lands on the heel, lies flat, leaves over the toes. */
  #bear(step: Step, foot: FootNow): void {
    const { t, long } = step;
    if (t < 0.2) foot.pitch = this.#landed * (1 - ease(t / 0.2));
    else foot.pitch = step.goesOn ? HEEL_UP * this.gait.roll * long * ease((t - 0.62) / 0.38) : 0;
  }
}

/** Metres that are gone sideways or backwards instead of turning. */
const NEAR = 0.7;
const HEEL_UP = 26;
const TOES_UP = 17;

/** From 0 to 1 in time 0 to 1, with a speed to begin and one to end with. */
function hermite(t: number, m0: number, m1: number): number {
  return m0 * (t ** 3 - 2 * t * t + t) + (3 * t * t - 2 * t ** 3) + m1 * (t ** 3 - t * t);
}
