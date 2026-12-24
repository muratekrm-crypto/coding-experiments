/**
 * A round tin dish and the bolts in it, falling, bouncing, rolling and lying as they come to lie.
 * A bolt is a handful of small balls that move as one, which is enough for it to rest on its head
 * and its tip like a real one. Fixed small steps, so the same throw always ends the same way.
 */
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { GRAVITY } from './feel.ts';

/** Half a section of the dish: way from the middle, height. From the middle over the rim to what it stands on. */
export const DISH: readonly (readonly [number, number])[] = [[0, 0], [0.058, 0], [0.066, 0.004], [0.072, 0.021], [0.0742, 0.0214], [0.0755, -0.0016], [0.2, -0.0016]];
export const DISH_RADIUS = 0.072;
const FLOOR = 0.058;
const RIM = 0.0214;
/** So far from the middle of the dish the middle of a bolt may get. */
const KEPT = 0.06;

const STEP = 1 / 240;
const ROUNDS = 8;
const BOUNCE = 0.34;
const FRICTION = 0.32;
/** Slower than this for long enough, and it lies still. */
const STILL = { speed: 0.02, spin: 1.2, for: 0.15 } as const;
/** It's one of those dishes with a magnet under them: things come to rest, and nothing leaves over the rim. */
const MAGNET = { near: 0.035, pull: 5, calm: 5, roll: 11, draws: 0.7 } as const;

interface Ball {
  readonly at: Vector3;
  readonly r: number;
}

/** A bolt whose head is `high` and `wide` and whose shank ends `long` below it. A nut has no shank. */
export function ballsOf(wide: number, high: number, long: number, thick: number): Ball[] {
  const r = high / 2;
  const balls: Ball[] = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return { at: new Vector3(Math.cos(a) * (wide - r), r, Math.sin(a) * (wide - r)), r };
  });
  for (let y = long; long > 0.002 && y > thick; y -= Math.max(0.007, long / 9)) balls.push({ at: new Vector3(0, thick - y, 0), r: thick });
  return balls;
}

export class Loose {
  readonly balls: readonly Ball[];
  readonly at = new Vector3();
  readonly turned = new Quaternion();
  readonly velocity = new Vector3();
  readonly spin = new Vector3();
  readonly middle = new Vector3();
  /** Larger things aren't pushed about by smaller ones. */
  readonly mass: number;
  readonly #inertia: Matrix3;
  readonly inverse = new Matrix3();
  still = 0;
  /** Speed of the hardest blow of the last step. */
  blow = 0;
  touched = false;
  /** Has been over the rim. What comes flying from below must not meet the dish from underneath. */
  #over = false;

  constructor(balls: readonly Ball[]) {
    let mass = 0;
    for (const { at, r } of balls) {
      const m = r ** 3;
      mass += m;
      this.middle.addScaledVector(at, m);
    }
    this.middle.divideScalar(mass);
    this.balls = balls.map(({ at, r }) => ({ at: at.clone().sub(this.middle), r }));
    this.mass = mass;
    const i = [0, 0, 0];
    for (const { at: { x, y, z }, r } of this.balls) {
      const m = r ** 3;
      const own = 0.6 * r * r;
      i[0]! += m * (y * y + z * z + own);
      i[1]! += m * (x * x + z * z + own);
      i[2]! += m * (x * x + y * y + own);
    }
    this.#inertia = new Matrix3().set(1 / i[0]!, 0, 0, 0, 1 / i[1]!, 0, 0, 0, 1 / i[2]!);
  }

  /** Puts its origin there, which is where the head begins. */
  put(at: Vector3, turned: Quaternion): void {
    this.turned.copy(turned);
    this.at.copy(this.middle).applyQuaternion(turned).add(at);
    this.still = 0;
    this.touched = this.#over = false;
  }

  get over(): boolean {
    this.#over ||= this.at.y > RIM + 0.004;
    return this.#over;
  }

  matrix(into: Matrix4): Matrix4 {
    return into.compose(this.middle.clone().applyQuaternion(this.turned).negate().add(this.at), this.turned, new Vector3(1, 1, 1));
  }

  settle(): void {
    const turn = new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(this.turned));
    this.inverse.copy(turn).multiply(this.#inertia).multiply(turn.clone().transpose());
  }

  push(impulse: Vector3, arm: Vector3): void {
    this.velocity.addScaledVector(impulse, 1 / this.mass);
    this.spin.add(arm.clone().cross(impulse).applyMatrix3(this.inverse));
  }

  /** How easily it gives way at `arm` in the direction `n`. */
  ease(arm: Vector3, n: Vector3): number {
    return 1 / this.mass + arm.clone().cross(n).applyMatrix3(this.inverse).cross(arm).dot(n);
  }

  speedAt(arm: Vector3): Vector3 {
    return this.spin.clone().cross(arm).add(this.velocity);
  }

  drift(dt: number): void {
    this.at.addScaledVector(this.velocity, dt);
    const angle = this.spin.length() * dt;
    if (angle > 1e-9) this.turned.premultiply(new Quaternion().setFromAxisAngle(this.spin.clone().normalize(), angle)).normalize();
  }
}

interface Contact {
  a: Loose;
  b: Loose | null;
  armA: Vector3;
  armB: Vector3 | null;
  n: Vector3;
  deep: number;
  /** Speed it should leave with. */
  leave: number;
  pushed: number;
}

/** The nearest point of the dish to a place `out` from its middle and `up` above its floor. */
function nearest(out: number, up: number): { out: number; up: number; far: number } {
  let best = { out: 0, up: 0, far: Infinity };
  for (let i = 1; i < DISH.length; i++) {
    const [[a, b], [c, d]] = [DISH[i - 1]!, DISH[i]!];
    const [x, y] = [c - a, d - b];
    const t = Math.min(1, Math.max(0, ((out - a) * x + (up - b) * y) / (x * x + y * y)));
    const far = Math.hypot(out - a - t * x, up - b - t * y);
    if (far < best.far) best = { out: a + t * x, up: b + t * y, far };
  }
  return best;
}

export class Dish {
  readonly things = new Set<Loose>();
  #rest = 0;

  /** Steps everything. Things on their way in from the air belong in here from the moment they are let go. */
  step(dt: number): void {
    for (const each of this.things) each.blow = 0;
    this.#rest += dt;
    while (this.#rest >= STEP - 1e-9) {
      this.#rest -= STEP;
      this.#once();
    }
  }

  get quiet(): boolean {
    return [...this.things].every(({ still }) => still > STILL.for);
  }

  #once(): void {
    const all = [...this.things];
    const awake = all.filter(({ still }) => still <= STILL.for);
    if (awake.length === 0) return;
    for (const one of awake) {
      one.velocity.y -= GRAVITY * STEP;
      const out = Math.hypot(one.at.x, one.at.z);
      if (one.over && one.at.y < MAGNET.near && out < DISH_RADIUS) {
        const inward = (MAGNET.pull * STEP * (out / FLOOR) ** 4) / Math.max(out, 1e-6);
        one.velocity.add(new Vector3(-one.at.x * inward, -MAGNET.pull * STEP, -one.at.z * inward));
      }
      one.settle();
    }
    const contacts: Contact[] = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (all[i]!.over && all[j]!.over) this.#between(all[i]!, all[j]!, contacts);
    // The tin has the last word, or a heavy bolt would press a light one into it.
    for (const one of awake) this.#onDish(one, contacts);
    for (let round = 0; round < ROUNDS; round++) for (const contact of contacts) this.#answer(contact);
    for (const one of awake) {
      one.drift(STEP);
      const held = one.touched && one.at.y < MAGNET.near;
      if (held) {
        one.velocity.multiplyScalar(1 - MAGNET.calm * STEP);
        one.spin.multiplyScalar(1 - MAGNET.roll * STEP);
      }
      this.#keep(one);
      const slow = one.touched && Math.hypot(one.at.x, one.at.z) < DISH_RADIUS && one.velocity.length() < STILL.speed + (GRAVITY + MAGNET.pull) * STEP && one.spin.length() < STILL.spin;
      // It never lies quite still by itself, so a twitch now and then only sets it back a little.
      one.still = slow ? one.still + STEP : Math.max(0, one.still - 3 * STEP);
      if (one.still > STILL.for) {
        one.velocity.set(0, 0, 0);
        one.spin.set(0, 0, 0);
      }
    }
  }

  /**
   * What has once touched the tin doesn't get away from the magnet: a hop towards the rim ends above
   * the rim, and a long one that hits it from outside is drawn over it.
   */
  #keep(one: Loose): void {
    const out = Math.hypot(one.at.x, one.at.z);
    if (!one.touched || out < KEPT) return;
    const [x, z] = [one.at.x / out, one.at.z / out];
    const much = one.velocity.x * x + one.velocity.z * z + MAGNET.draws * Math.min(1, (out - KEPT) / 0.02);
    if (much > 0) {
      one.velocity.x -= x * much;
      one.velocity.z -= z * much;
    }
    if (out > DISH_RADIUS && one.at.y < RIM + 0.012) one.velocity.y = Math.max(0, one.velocity.y);
  }

  #onDish(one: Loose, contacts: Contact[]): void {
    if (!one.over) return;
    for (const { at, r } of one.balls) {
      const arm = at.clone().applyQuaternion(one.turned);
      const p = arm.clone().add(one.at);
      if (p.y > 0.03) continue;
      const out = Math.hypot(p.x, p.z);
      const near = nearest(out, p.y);
      const under = p.y < 0 && out < FLOOR;
      const deep = under ? r - p.y : r - near.far;
      if (deep <= 0) continue;
      const [no, nu] = under || near.far < 1e-7 ? [0, 1] : [(out - near.out) / near.far, (p.y - near.up) / near.far];
      const n = out < 1e-6 ? new Vector3(0, 1, 0) : new Vector3((p.x / out) * no, nu, (p.z / out) * no);
      arm.addScaledVector(n, -r);
      this.#meet({ a: one, b: null, armA: arm, armB: null, n, deep, leave: 0, pushed: 0 }, contacts);
    }
  }

  #between(a: Loose, b: Loose, contacts: Contact[]): void {
    if (a.still > STILL.for && b.still > STILL.for) return;
    if (a.at.distanceTo(b.at) > 0.13) return;
    for (const p of a.balls) {
      const armA = p.at.clone().applyQuaternion(a.turned);
      const x = armA.clone().add(a.at);
      for (const q of b.balls) {
        const armB = q.at.clone().applyQuaternion(b.turned);
        const n = x.clone().sub(armB).sub(b.at);
        const far = n.length();
        const deep = p.r + q.r - far;
        if (deep <= 0 || far < 1e-7) continue;
        n.divideScalar(far);
        this.#meet({ a, b, armA: armA.clone().addScaledVector(n, -p.r), armB: armB.addScaledVector(n, q.r), n, deep, leave: 0, pushed: 0 }, contacts);
      }
    }
  }

  #meet(contact: Contact, contacts: Contact[]): void {
    const { a, b, armA, armB, n } = contact;
    const speed = a.speedAt(armA);
    if (b !== null) {
      speed.sub(b.speedAt(armB!));
      // Only a real knock wakes what lies still.
      if (b.still > STILL.for && speed.length() > 0.08) b.still = 0;
      if (a.still > STILL.for && speed.length() > 0.08) a.still = 0;
      b.settle();
      a.settle();
    }
    const into = -speed.dot(n);
    a.blow = Math.max(a.blow, into);
    a.touched = true;
    contact.leave = into > 0.12 ? into * BOUNCE : 0;
    contacts.push(contact);
  }

  #answer(contact: Contact): void {
    const { a, b, armA, armB, n, deep, leave } = contact;
    const asleep = (one: Loose | null) => one === null || one.still > STILL.for;
    const speed = () => {
      const s = a.speedAt(armA);
      return b === null ? s : s.sub(b.speedAt(armB!));
    };
    const ease = (way: Vector3) => (asleep(a) ? 0 : a.ease(armA, way)) + (asleep(b) ? 0 : b!.ease(armB!, way));
    const give = (way: Vector3, much: number) => {
      if (!asleep(a)) a.push(way.clone().multiplyScalar(much), armA);
      if (!asleep(b)) b!.push(way.clone().multiplyScalar(-much), armB!);
    };
    const e = ease(n);
    if (e === 0) return;
    const out = Math.min(0.25, Math.max(0, deep - 0.0002) * 0.12 / STEP);
    const wanted = (Math.max(leave, out) - speed().dot(n)) / e;
    const total = Math.max(0, contact.pushed + wanted);
    give(n, total - contact.pushed);
    contact.pushed = total;
    const slide = speed();
    slide.addScaledVector(n, -slide.dot(n));
    const fast = slide.length();
    if (fast < 1e-6) return;
    slide.divideScalar(fast);
    give(slide, -Math.min(FRICTION * total, fast / ease(slide)));
  }
}
