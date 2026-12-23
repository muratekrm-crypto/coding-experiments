/** The few number helpers every part of the simulation uses. */

export function clamp(x: number, low = 0, high = 1): number {
  return x < low ? low : x > high ? high : x;
}

export function mix(a: number, b: number, share: number): number {
  return a + (b - a) * share;
}

/** 0 at `from`, 1 at `to`, a straight line between and flat outside. `from` may be the larger one. */
export function line(x: number, from: number, to: number): number {
  return clamp((x - from) / (to - from));
}

/**
 * Moves towards a goal the way a cup of tea cools. Never overshoots, whatever the step, so the same
 * formula serves a step of 8 ms while you listen and one of a minute while a car lives its week.
 */
export function toward(x: number, goal: number, dt: number, tau: number): number {
  return goal + (x - goal) * Math.exp(-dt / tau);
}
