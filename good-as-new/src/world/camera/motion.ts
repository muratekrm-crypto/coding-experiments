/**
 * Movements with an exact formula. Long frames, short frames and a mix of both end at the same
 * place, because nothing is added up in steps.
 */

/** A value that follows a goal without swinging past it, however the goal jumps. */
export class Spring {
  value: number;
  velocity = 0;
  readonly #pace: number;

  /** `settle` is the time in seconds until about 95 % of the way is done. */
  constructor(value: number, settle: number) {
    this.value = value;
    this.#pace = 4.75 / settle;
  }

  step(dt: number, goal: number): number {
    const w = this.#pace;
    const away = this.value - goal;
    const push = this.velocity + w * away;
    const fade = Math.exp(-w * dt);
    this.value = goal + (away + push * dt) * fade;
    this.velocity = (this.velocity - w * push * dt) * fade;
    return this.value;
  }

  /** Comes to rest as soon as it can without a jerk. */
  brake(dt: number): number {
    return this.step(dt, this.value + this.velocity / this.#pace);
  }

  set(value: number): void {
    this.value = value;
    this.velocity = 0;
  }
}

/** A speed that reaches its goal quickly but not at once. `step` returns the way covered meanwhile. */
export class Speed {
  value = 0;
  readonly #rate: number;

  /** `settle` is the time in seconds until about 95 % of the change is done. */
  constructor(settle: number) {
    this.#rate = 3 / settle;
  }

  step(dt: number, goal: number): number {
    const away = this.value - goal;
    const fade = Math.exp(-this.#rate * dt);
    this.value = goal + away * fade;
    return goal * dt + (away * (1 - fade)) / this.#rate;
  }
}

/**
 * From one value to another in a given time, as evenly as an arm moves (least jerk). It begins with
 * the speed and acceleration there already are, which is what makes a camera move interruptible.
 */
export class Reach {
  readonly time: number;
  readonly #c: readonly [number, number, number, number, number, number];

  constructor(from: number, to: number, time: number, velocity = 0, acceleration = 0) {
    this.time = time;
    const [d, v, a, t] = [to - from, velocity * time, acceleration * time * time, time];
    this.#c = [
      from, velocity, acceleration / 2,
      (10 * d - 6 * v - 1.5 * a) / t ** 3,
      (-15 * d + 8 * v + 1.5 * a) / t ** 4,
      (6 * d - 3 * v - 0.5 * a) / t ** 5,
    ];
  }

  at(time: number): number {
    const t = Math.min(this.time, Math.max(0, time));
    const [a, b, c, d, e, f] = this.#c;
    return a + t * (b + t * (c + t * (d + t * (e + t * f))));
  }

  velocity(time: number): number {
    if (time >= this.time) return 0;
    const [, b, c, d, e, f] = this.#c;
    return b + time * (2 * c + time * (3 * d + time * (4 * e + time * 5 * f)));
  }

  acceleration(time: number): number {
    if (time >= this.time) return 0;
    const [, , c, d, e, f] = this.#c;
    return 2 * c + time * (6 * d + time * (12 * e + time * 20 * f));
  }
}

const TAU = Math.PI * 2;

/** `angle`, or the same direction a full turn away, whichever is nearer to `other`. */
export function nearAngle(angle: number, other: number): number {
  return angle - TAU * Math.round((angle - other) / TAU);
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}
