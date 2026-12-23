/**
 * Places let into the thickness of a wall, so that whatever stands in them is flush with the room and furniture can be
 * pushed along the whole wall. Where they are follows from rooms and openings alone, also from those openings that are
 * still walled up: nothing has to move on the day a passage is broken through.
 */
import { rooms } from '../../data/index';
import type { RoomId, RoomSpec } from '../../data/types';
import type { Span } from '../../shared/grid';
import { gapsOf, sidesOf, type Side } from './house';
import type { MeshBuilder, Paint, Range, Shade } from './mesh';
import { FRONT, LIP, PLASTER, TRIM } from './measures';

export interface Niche {
  side: Side;
  along: Span;
  /** It begins at the floor. */
  top: number;
  deep: number;
  holds: 'radiator' | 'scullery';
}

/** Every opening there will ever be. */
export const allGaps = () => gapsOf(() => true);

const RADIATOR = { wide: 1.12, deep: 0.19, top: 0.476 } as const;
const SCULLERY = { wide: 0.97, deep: 0.32, top: 2.04 } as const;

export function nichesOf(room: RoomSpec): Niche[] {
  if (room.use === 'outside') return [];
  const sides = sidesOf(room, allGaps());
  const niches: Niche[] = [];
  // Under a window one would like to sit at: towards its left end, seen from the room, where the sill is worn.
  for (const side of sides) {
    const window = side.gaps.find(({ opening: { sill }, span }) => sill > RADIATOR.top && span[1] - span[0] > 3);
    if (!window) continue;
    const middle = window.span[0] + 0.45 + RADIATOR.wide / 2;
    niches.push({ side, along: [middle - RADIATOR.wide / 2, middle + RADIATOR.wide / 2], top: RADIATOR.top, deep: RADIATOR.deep, holds: 'radiator' });
    break;
  }
  if (sinkRoom()?.id !== room.id) return niches;
  const place = placeOfSink(sides);
  if (place) niches.push({ ...place, top: SCULLERY.top, deep: SCULLERY.deep, holds: 'scullery' });
  return niches;
}

/** One sink is enough for a house: in the first store room with a door to the yard. */
function sinkRoom(): RoomSpec | undefined {
  return rooms.all.find((room) => room.use === 'storage' && placeOfSink(sidesOf(room, allGaps())) !== null);
}

function placeOfSink(sides: readonly Side[]): { side: Side; along: Span } | null {
  for (const side of sides) {
    const door = side.gaps.find(({ opening: { kind }, sides: beyond }) => kind === 'door' && beyond.includes('yard' as RoomId));
    if (!door) continue;
    // In the middle of the nearest stretch beside it that is wide enough.
    const frame = 0.14;
    const stretches = freeOf(side, frame).filter(([from, to]) => to - from >= SCULLERY.wide);
    const away = ([from, to]: Span) => Math.min(Math.abs(from - door.span[1]), Math.abs(to - door.span[0]));
    const best = stretches.toSorted((a, b) => away(a) - away(b))[0];
    if (!best) continue;
    const middle = Math.min((best[0] + best[1]) / 2, best[0] + SCULLERY.wide / 2 + 0.3);
    return { side, along: [middle - SCULLERY.wide / 2, middle + SCULLERY.wide / 2] };
  }
  return null;
}

/** Stretches of a wall between its openings, which keep a frame of this width. */
export function freeOf({ span, gaps }: Side, frame: number): Span[] {
  const parts: Span[] = [];
  let start = span[0];
  for (const gap of gaps.toSorted((a, b) => a.span[0] - b.span[0])) {
    if (gap.span[0] - frame > start) parts.push([start, gap.span[0] - frame]);
    start = Math.max(start, gap.span[1] + frame);
  }
  if (span[1] > start) parts.push([start, span[1]]);
  return parts;
}

/** The inside of a niche: its floor, sides and back, and a strip around it that covers the ends of the boards. */
export function buildNiche(mesh: MeshBuilder, { side: { axis, sign, at }, along: [from, to], top, deep, holds }: Niche, shade: Shade): void {
  const other = axis === 0 ? 'z' : 'x';
  const own = axis === 0 ? 'x' : 'z';
  const through = (a: number, b: number): Range => (sign === 1 ? [at + a, at + b] : [at - b, at - a]);
  const back = at - sign * deep;
  const isWet = holds === 'scullery';
  const wall: Paint = isWet ? { material: 'tile', ink: 'milk', second: 'mint' } : { material: 'plaster', ink: 'oat' };
  const dark: Shade = (x, y, z) => {
    const a = axis === 0 ? z : x;
    const inwards = Math.min(1, Math.abs((axis === 0 ? x : z) - at) / deep);
    const corner = Math.min(1, Math.min(a - from, to - a) / 0.16 + (Math.abs(inwards - 1) > 0.02 ? 1 : 0));
    return shade(x, y, z) * (1 - (isWet ? 0.3 : 0.62) * inwards) * (0.6 + 0.4 * corner);
  };
  const rings = [0.03, 0.1, 0.25];
  mesh.face({ axis, sign, at: back, [other]: [from, to], y: [0, top], paint: wall, rings, shade: dark });
  const sideways = axis === 0 ? 2 : 0;
  const depth = through(-deep - 0.002, PLASTER + 0.004);
  mesh.face({ axis: sideways, sign: 1, at: from, [own]: depth, y: [0, top], paint: wall, rings, shade: dark });
  mesh.face({ axis: sideways, sign: -1, at: to, [own]: depth, y: [0, top], paint: wall, rings, shade: dark });
  mesh.face({ axis: 1, sign: -1, at: top, [own]: depth, [other]: [from, to], paint: { material: 'plaster', ink: 'oat' }, rings, shade: dark });
  mesh.face({ axis: 1, sign: 1, at: 0.0008, [own]: through(-deep - 0.002, 0.012), [other]: [from, to], paint: isWet ? { material: 'stone', ink: 'sand' } : { material: 'wood_boards', ink: 'oak' }, rings, shade: dark });
  const front = through(PLASTER - 0.004, FRONT);
  const strip = (a: Range, y: Range) => mesh.bar({ [own]: front, [other]: a, y, paint: TRIM, bevel: 0.004, shade } as unknown as Parameters<MeshBuilder['bar']>[0]);
  strip([from - LIP, from + 0.003], [0, isWet ? top + LIP : top + 0.01]);
  strip([to - 0.003, to + LIP], [0, isWet ? top + LIP : top + 0.01]);
  if (isWet) strip([from + 0.003, to - 0.003], [top - 0.003, top + LIP]);
}
