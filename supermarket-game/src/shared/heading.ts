/**
 * Directions people and cameras look in, in radians: 0 is +z (towards the street), and the angle grows
 * counter-clockwise seen from above, like `rotation.y` in three.js and like the quarter turns of furniture.
 */
import * as exact from './exact';
import type { Point, Turn } from './grid';

export function headingOfTurn(rot: Turn): number {
  return (rot * Math.PI) / 2;
}

/** One step of length 1 in this direction. */
export function forward(heading: number): Point {
  return { x: exact.sin(heading), z: exact.cos(heading) };
}

/** The heading in which `to` lies, seen from `from`. */
export function headingTo(from: Point, to: Point): number {
  return exact.atan2(to.x - from.x, to.z - from.z);
}

/** The short way from one heading to another: −π to π, positive is counter-clockwise. */
export function turnBetween(from: number, to: number): number {
  const full = Math.PI * 2;
  const turn = (((to - from) % full) + full) % full;
  return turn > Math.PI ? turn - full : turn;
}

/** Part of the way from one heading to another, the short way round. */
export function mixHeading(from: number, to: number, part: number): number {
  return from + turnBetween(from, to) * part;
}
