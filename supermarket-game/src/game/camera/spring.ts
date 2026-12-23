/** Springs that come out the same for any number of pictures a second. */

export interface Spring {
  at: number;
  /** Per second. */
  speed: number;
}

/** Towards `goal` as fast as possible without going past it. After 5 / rate seconds it is there. */
export function follow(spring: Spring, goal: number, rate: number, dt: number): number {
  const off = spring.at - goal;
  const pull = spring.speed + rate * off;
  const left = Math.exp(-rate * dt);
  spring.at = goal + (off + pull * dt) * left;
  spring.speed = (spring.speed - rate * pull * dt) * left;
  if (Math.abs(spring.at - goal) < 1e-5 && Math.abs(spring.speed) < 1e-4) [spring.at, spring.speed] = [goal, 0];
  return spring.at;
}

/** The part of the way that is covered in `dt` when it shrinks at `rate` per second. */
export function part(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
