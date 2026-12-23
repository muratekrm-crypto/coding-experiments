import type { Pen } from './pen.ts';
import type { Pt } from './curve.ts';

/** One thing that can be drawn. All measures are hundredths of a map cell, y down, from the spot where it touches the ground. */
export interface Picture {
  /** All its ink stays inside: left, top, right, bottom. */
  box: readonly [number, number, number, number];
  draw(pen: Pen): void;
  /** Spots that others hang something on: a chimney's mouth, a wheel's axle. */
  spots?: Readonly<Record<string, Pt>>;
}
