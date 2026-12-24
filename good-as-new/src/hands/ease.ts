/**
 * Two movements everything here is made of, both exact for any length of frame.
 *
 * `Wobble` is a thing on a spring: a handle, an engine on its rubber. `Carried` goes to a goal that
 * may itself move or be swapped for another at any time: what it still has to go dies away while the
 * goal is followed without delay. That is how a hand can be sent somewhere else in the middle of a
 * movement without a jerk, and still sit exactly on a bolt that moves.
 */
import { Quaternion, Vector3 } from 'three';

export class Wobble {
  value = 0;
  velocity = 0;

  /** `beat` in swings per second. `calm` 0 swings for ever, 1 doesn't swing past at all. */
  step(dt: number, goal: number, beat: number, calm: number): number {
    const w = beat * 2 * Math.PI;
    const z = Math.min(0.9999, calm);
    const wd = w * Math.sqrt(1 - z * z);
    const [x, v] = [this.value - goal, this.velocity];
    const fade = Math.exp(-z * w * dt);
    const [s, c] = [Math.sin(wd * dt), Math.cos(wd * dt)];
    this.value = goal + fade * (x * c + ((v + z * w * x) / wd) * s);
    this.velocity = fade * (v * c - ((w * w * x + z * w * v) / wd) * s);
    return this.value;
  }
}

/** A vector on its way to zero without swinging past, `settle` seconds to 95 %. */
function fade(value: Vector3, velocity: Vector3, dt: number, settle: number): void {
  const w = 4.75 / settle;
  const e = Math.exp(-w * dt);
  for (const k of ['x', 'y', 'z'] as const) {
    const push = velocity[k] + w * value[k];
    value[k] = (value[k] + push * dt) * e;
    velocity[k] = (velocity[k] - w * push * dt) * e;
  }
}

const q = new Quaternion();
const v = new Vector3();
const ZERO = new Vector3();

/** The turn from `b` to `a` as an axis as long as its angle. */
function turnBetween(a: Quaternion, b: Quaternion, into: Vector3): Vector3 {
  q.copy(b).invert().premultiply(a);
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const half = Math.hypot(q.x, q.y, q.z);
  const angle = 2 * Math.atan2(half, q.w);
  return half < 1e-9 ? into.set(0, 0, 0) : into.set(q.x, q.y, q.z).multiplyScalar(angle / half);
}

export class Carried {
  readonly at = new Vector3();
  readonly turned = new Quaternion();
  readonly velocity = new Vector3();
  /** Radians per second, as an axis as long as its speed. */
  readonly spin = new Vector3();
  /** What is still between here and the goal. */
  readonly off = new Vector3();
  readonly #offPace = new Vector3();
  readonly #turnOff = new Vector3();
  readonly #turnPace = new Vector3();
  readonly #leaves = new Vector3();
  readonly #comes = new Vector3();
  #whole = 0;
  #fresh = true;
  #settle = 0.15;
  #turnSettle = 0.15;

  /**
   * From the next step on there is another goal, `settle` seconds away. A hand draws back from where
   * it was before it goes anywhere, and comes in from where there is room: `leaves` and `comes` point
   * out of both places, as far as the way bows out there.
   */
  send(settle: number, leaves: Vector3 | null = null, comes = leaves, turnSettle = settle): void {
    this.#fresh = true;
    this.#settle = settle;
    this.#turnSettle = turnSettle;
    this.#leaves.copy(leaves ?? ZERO);
    this.#comes.copy(comes ?? ZERO);
  }

  /**
   * Places on the way to come, from here to there, if the goal stays where it is. For looking
   * whether there is room before setting out.
   */
  *ahead(at: Vector3, turned: Quaternion, leaves: Vector3, comes: Vector3, steps: number): Generator<{ at: Vector3; turned: Quaternion }> {
    for (let i = 0; i <= steps; i++) {
      const share = 1 - i / steps;
      yield {
        at: at.clone().lerp(this.at, share).addScaledVector(leaves, 3 * share * share * (1 - share)).addScaledVector(comes, 3 * share * (1 - share) ** 2),
        turned: turned.clone().slerp(this.turned, share),
      };
    }
  }

  /** Share of the way that is still ahead. */
  get share(): number {
    return this.#fresh ? 1 : this.#whole < 1e-6 ? 0 : Math.min(1, this.off.length() / this.#whole);
  }

  /** Metres still to go. */
  get left(): number {
    return this.off.length();
  }

  step(dt: number, at: Vector3, turned: Quaternion): void {
    if (this.#fresh) {
      this.#fresh = false;
      this.off.copy(this.at).sub(at);
      this.#whole = this.off.length();
      this.#offPace.copy(this.velocity);
      turnBetween(this.turned, turned, this.#turnOff);
      this.#turnPace.copy(this.spin);
    }
    fade(this.off, this.#offPace, dt, this.#settle);
    fade(this.#turnOff, this.#turnPace, dt, this.#turnSettle);
    const before = v.copy(this.at);
    const { share } = this;
    this.at.copy(at).add(this.off).addScaledVector(this.#leaves, 3 * share * share * (1 - share)).addScaledVector(this.#comes, 3 * share * (1 - share) ** 2);
    if (dt > 0) this.velocity.copy(this.at).sub(before).divideScalar(dt);
    const angle = this.#turnOff.length();
    const now = new Quaternion().copy(turned);
    if (angle > 1e-9) now.premultiply(q.setFromAxisAngle(v.copy(this.#turnOff).divideScalar(angle), angle));
    if (dt > 0) turnBetween(now, this.turned, this.spin).divideScalar(dt);
    this.turned.copy(now);
  }

  /** At once, for the first frame. */
  put(at: Vector3, turned: Quaternion): void {
    this.at.copy(at);
    this.turned.copy(turned);
    for (const each of [this.velocity, this.spin, this.off, this.#offPace, this.#turnOff, this.#turnPace]) each.set(0, 0, 0);
    this.#fresh = false;
  }
}

/** 0 to 1, slow at both ends. */
export function soft(t: number): number {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}
