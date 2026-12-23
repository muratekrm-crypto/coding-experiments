import type { Vector2 } from 'three';
import type { Sample } from './types.ts';

/** Long enough to be steady, short enough that a flick counts and a stop before letting go counts too. */
export const RECENT = 0.06;

/** Remembers the last moments of a movement, for its speed. */
export class Pace {
  #samples: Sample[];

  constructor(first: Sample) {
    this.#samples = [first];
  }

  add(sample: Sample): void {
    this.#samples.push(sample);
    // One older than the window stays, or there would be nothing to measure from.
    while (this.#samples.length > 2 && this.#samples[1]!.t < sample.t - RECENT) this.#samples.shift();
  }

  /** Pixels per second at the time `t`, which may be later than the last movement. */
  velocity(t: number, into: Vector2): Vector2 {
    const last = this.#samples.at(-1)!;
    const first = this.#samples.findLast((sample) => sample.t <= t - RECENT) ?? this.#samples[0]!;
    const time = Math.max(t - first.t, 1 / 240);
    return into.copy(last.at).sub(first.at).divideScalar(time);
  }
}

/** The same for something that adds up, such as an angle. */
export class Rate {
  #values: { t: number; value: number }[] = [];

  constructor(t: number) {
    this.#values.push({ t, value: 0 });
  }

  add(t: number, value: number): void {
    this.#values.push({ t, value });
    while (this.#values.length > 2 && this.#values[1]!.t < t - RECENT) this.#values.shift();
  }

  at(t: number): number {
    const last = this.#values.at(-1)!;
    const first = this.#values.findLast((entry) => entry.t <= t - RECENT) ?? this.#values[0]!;
    return (last.value - first.value) / Math.max(t - first.t, 1 / 240);
  }
}
