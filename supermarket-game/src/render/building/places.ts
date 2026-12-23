/** Finding places for things on and at walls: boxes of furniture, what is free, and which wall a door stands in. */
import { furniture as specs, rooms, CEILING } from '../../data/index';
import type { RoomId, RoomSpec } from '../../data/types';
import { footprint, type Rect, type Span } from '../../shared/grid';
import type { Piece } from '../../sim/state/shop';
import { isOutside, type Gap, type Side } from './house';
import { PLASTER } from './measures';

/** Room for a thing on a wall: width along it, from which height to which, and how far it stands out. */
export interface Room {
  wide: number;
  up: Span;
  deep: number;
}

export type Box = Rect & { y: Span };

/** Where pieces of furniture are, also those that hang. */
export function boxesOf(pieces: Iterable<Piece>): Box[] {
  return Array.from(pieces, (piece) => {
    const spec = specs.get(piece.kind);
    const low = spec.stands === 'ceiling' ? CEILING - spec.h : (spec.bottom ?? 0);
    return { ...footprint(spec, piece), y: [low, low + spec.h] };
  });
}

export const cuts = (a: Span, b: Span) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.001;
export const isFree = (box: Box, boxes: readonly Box[]) => !boxes.some((other) => cuts(box.x, other.x) && cuts(box.y, other.y) && cuts(box.z, other.z));

/** A place at a wall. `out`: from the plaster to the middle of the thing. */
export function atWall({ axis, sign, at }: Side, along: number, y: number, out = 0): { x: number; y: number; z: number; heading: number } {
  const wall = at + sign * (PLASTER + out);
  const heading = axis === 2 ? (sign === 1 ? 0 : Math.PI) : (sign * Math.PI) / 2;
  return axis === 2 ? { x: along, y, z: wall, heading } : { x: wall, y, z: along, heading };
}

export function boxOnWall({ axis, sign, at }: Side, along: number, { wide, up, deep }: Room): Box {
  const line: Span = [along - wide / 2, along + wide / 2];
  const out: Span = sign === 1 ? [at, at + deep] : [at - deep, at];
  return axis === 2 ? { x: line, z: out, y: up } : { x: out, z: line, y: up };
}

/** What is left of a stretch when others are taken from it, in order. */
export function without([from, to]: Span, taken: readonly Span[]): Span[] {
  const parts: Span[] = [];
  let start = from;
  for (const [a, b] of taken.toSorted((one, other) => one[0] - other[0])) {
    if (a > start) parts.push([start, Math.min(a, to)]);
    start = Math.max(start, b);
    if (start >= to) return parts;
  }
  return [...parts, [start, to]];
}

/** The door from this room to that one, or to the first one of that use. */
export function doorBetween(sides: readonly Side[], here: RoomSpec, there: RoomSpec['use'] | RoomId): [Side, Gap] | null {
  for (const side of sides) {
    for (const gap of side.gaps) if (gap.opening.kind === 'door' && gap.sides.some((room) => room !== here.id && !isOutside(room) && (room === there || rooms.get(room).use === there))) return [side, gap];
  }
  return null;
}
