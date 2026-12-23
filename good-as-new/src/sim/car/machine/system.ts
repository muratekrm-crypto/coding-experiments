/**
 * The machine is a list of systems. Each is a small model of one thing: the belt, the water, the
 * spark. They don't call each other; they read and write the car's state, in a fixed order.
 */
import type { CarRun } from '../run.ts';
import type { Noise, Signals } from '../signals.ts';

export interface System {
  readonly name: string;
  /**
   * What changes over seconds or longer: heat, wear, dirt. Called ten times a second while a car is
   * live, every few minutes on a long road and every half hour of a night, so it must stand any `dt`.
   */
  slow?(run: CarRun, dt: number): void;
  /** What it gives off. Reads the state, never changes it. */
  show?(run: CarRun, out: Signals): void;
}

/** Adds a noise unless nobody could hear it. */
export function sound(out: Signals, noise: Noise): void {
  if (noise.loud > 0.01) out.noises.push({ ...noise, loud: Math.min(1, noise.loud) });
}

export const TURN = 2 * Math.PI;

/** Radians per second. */
export const omega = (rpm: number): number => (rpm / 60) * TURN;
