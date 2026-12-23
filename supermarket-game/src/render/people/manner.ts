/**
 * What makes one body different from the next one: which foot it starts with, how fast it breathes, how long it looks at
 * something. All of it comes from the number of the body, so that the same shop looks the same twice. No three.js here.
 */
import { hashText } from '../../shared/hash';

export interface Manner {
  /** Seconds by which everything that repeats is moved, so that no two people keep step. */
  offset: number;
  first: 'l' | 'r';
  /** Breaths per second. */
  breath: number;
  /** Takes its time: 0.88 to 1.16. */
  slow: number;
  /** Length of its steps against the usual ones: 0.9 to 1.06. Two people with the same pace do not keep step. */
  long: number;
  /** Seconds between two blinks, on average. */
  blink: number;
  /** Seconds between the eyes and the head. */
  pause: number;
  /** How much of its arms in a walk are those of an ordinary walk: 0 to 0.6. */
  arms: number;
  /** Radians by which the arms hang closer to the body. */
  close: number;
  /** How far the fingers close when they have nothing to do: 0.18 to 0.42. */
  loose: number;
  /** How far it turns to what it looks at: 0.85 to 1.1. */
  keen: number;
  /** Radians the head is always tipped to the side. */
  tip: number;
  seed: number;
}

/** Between 0 and 1, always the same for the same two numbers. */
export function chance(seed: number, count: number): number {
  let a = (seed ^ Math.imul(count + 1, 0x9e3779b1)) | 0;
  a = Math.imul(a ^ (a >>> 16), 0x21f0aaad);
  a = Math.imul(a ^ (a >>> 15), 0x735a2d97);
  return ((a ^ (a >>> 15)) >>> 0) / 4294967296;
}

export function mannerOf(id: number, who: string): Manner {
  const [seed] = hashText(`${id}/${who}`);
  const between = (count: number, from: number, to: number) => from + chance(seed, count) * (to - from);
  return {
    seed,
    offset: between(0, 0, 60),
    first: chance(seed, 1) < 0.5 ? 'l' : 'r',
    breath: between(2, 0.2, 0.29),
    slow: between(3, 0.88, 1.16),
    long: between(11, 0.9, 1.06),
    blink: between(4, 2.4, 5.2),
    pause: between(5, 0.1, 0.19),
    arms: between(6, 0, 0.6),
    close: between(9, 0.02, 0.09),
    loose: between(10, 0.18, 0.42),
    keen: between(7, 0.85, 1.1),
    tip: between(8, -0.05, 0.05),
  };
}
