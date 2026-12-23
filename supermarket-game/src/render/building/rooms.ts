/** The inside of our rooms: floors, ceilings, walls with their holes, skirting, and the frames of doors and passages. */
import { CEILING } from '../../data/index';
import type { Span } from '../../shared/grid';
import type { Shell } from './front';
import { blockAt, isOutside, type Gap, type OurRoom, type Side } from './house';
import type { MeshBuilder, Paint, Shade } from './mesh';

const TRIM: Paint = { material: 'wood_paint_milk' };
const PLAIN_WALL: Paint = { material: 'plaster', ink: 'paper' };
const SILL: Paint = { material: 'wood_oak' };

/** Surfaces reach a little into their neighbours, or light would shine through the seams. */
const SEAM = 0.006;
export const wider = ([from, to]: Span, by = SEAM): Span => [from - by, to + by];

/** Where shade is worked out near corners, in metres from the edge. */
const RINGS = [0.05, 0.14, 0.32, 0.65, 1.2];
/** How far a wall darkens the surface next to it. */
const REACH = 0.5;

/** Light that a large surface at this distance leaves over, on a surface that meets it at a right angle. */
export function besides(distance: number, reach = REACH): number {
  return 0.52 + 0.48 * (distance / Math.hypot(distance, reach));
}

/** Openness of the empty room, for surfaces that look along one axis: corners and edges are darker. */
function shadeOf(sides: readonly Side[], axis: 0 | 1 | 2): Shade {
  return (x, y, z) => {
    let open = axis === 1 ? 1 : besides(y) * besides(CEILING - y);
    for (const side of sides) {
      if (side.axis === axis) continue;
      const dark = 1 - besides(Math.abs((side.axis === 0 ? x : z) - side.at));
      const along = side.axis === 0 ? z : x;
      open *= 1 - dark * (axis === 1 && y < 0.01 ? 1 - throughDoor(side.gaps, along) : 1);
    }
    return open;
  };
}

/** 1 in the middle of an opening one can walk through, 0 beside it. */
function throughDoor(gaps: readonly Gap[], along: number): number {
  return gaps.reduce((most, { opening, span }) => {
    const inside = Math.min(along - span[0], span[1] - along);
    return opening.sill === 0 ? Math.max(most, Math.min(1, Math.max(0, inside / 0.25))) : most;
  }, 0);
}

export function buildRoom(shell: Shell, room: OurRoom, sides: readonly Side[]): void {
  const { solid: mesh } = shell;
  const { x, z } = room.spec;
  const floor: Paint = room.floor ?? { material: 'stone' };
  const wall: Paint = room.wall ?? PLAIN_WALL;
  const doors = (axis: 0 | 2) => sides.filter((side) => side.axis !== axis)
    .flatMap(({ gaps }) => gaps.flatMap(({ span }) => [span[0], span[0] + 0.25, span[1] - 0.25, span[1]]));
  mesh.face({ axis: 1, sign: 1, at: 0, x: wider(x), z: wider(z), grain: 2, paint: floor, rings: RINGS, cuts: { x: doors(0), z: doors(2) }, shade: shadeOf(sides, 1) });
  buildRoof(shell, room, shadeOf(sides, 1));

  for (const side of sides) {
    const { axis, sign, at, span, gaps } = side;
    const other = axis === 0 ? 'z' : 'x';
    mesh.face({
      axis, sign, at, [other]: wider(span), y: wider([0, CEILING]), paint: wall, rings: RINGS, shade: shadeOf(sides, axis),
      holes: gaps.map((gap) => ({ [other]: gap.span, y: [gap.opening.sill, gap.opening.top] })),
    });
    // Skirting, a hand's breadth high, between the doors.
    const outer = (thick: number): Span => (sign === 1 ? [at, at + thick] : [at - thick, at]);
    for (const [from, to] of between(span, gaps.filter(({ opening }) => opening.sill === 0), 0.09)) {
      const board = axis === 0 ? { x: outer(0.026), z: [from, to] as Span } : { z: outer(0.026), x: [from, to] as Span };
      mesh.bar({ ...board, y: [0, 0.15], paint: TRIM, bevel: 0.009, shade: (_x, y) => 0.45 + 2.6 * y });
    }
  }
}

/** A flat ceiling, one with beams under it, a barrel of boards, or glass between iron bars. */
function buildRoof({ solid, glass, casters }: Shell, { spec: { roof, x, z } }: OurRoom, shade: Shade): void {
  if (roof === 'glass') {
    const bars = Math.round((x[1] - x[0]) / 1);
    for (let i = 0; i <= bars; i++) {
      const middle = x[0] + ((x[1] - x[0]) * i) / bars;
      const bar = { x: [middle - 0.03, middle + 0.03] as Span, y: [CEILING - 0.1, CEILING] as Span, z, paint: { material: 'wood_paint_milk' } as Paint };
      solid.bar(bar);
      casters.bar(bar);
    }
    glass.face({ axis: 1, sign: 1, at: CEILING - 0.02, x, z, paint: { material: 'glass_clear' } });
    return;
  }
  const paint: Paint = roof === 'ceiling' ? { material: 'plaster', ink: 'milk' } : { material: 'wood_pine' };
  if (roof === 'vault') {
    // Boards on arches: a flat curve from wall to wall, which hides the upper corners of the room.
    const parts = 12;
    const arch = (i: number): [number, number] => {
      const turn = (i / parts - 0.5) * 2;
      return [x[0] + ((x[1] - x[0]) * i) / parts, CEILING - 0.75 * turn * turn];
    };
    for (let i = 0; i < parts; i++) {
      const [a, b] = [arch(i), arch(i + 1)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      solid.panel({ at: [a[0], a[1], z[1]], u: [0, 0, -1], v: [(b[0] - a[0]) / length, (b[1] - a[1]) / length, 0], size: [z[1] - z[0], length], paint, rings: RINGS, shade: (_x, y) => 0.6 + 0.4 * (y - CEILING + 0.75) });
    }
    return;
  }
  solid.face({ axis: 1, sign: -1, at: CEILING, x: wider(x), z: wider(z), grain: 0, paint, rings: RINGS, shade });
  if (roof !== 'beams') return;
  const beams = Math.round((z[1] - z[0]) / 1.3);
  for (let i = 0; i < beams; i++) {
    const middle = z[0] + ((z[1] - z[0]) * (i + 0.5)) / beams;
    solid.bar({ x, y: [CEILING - 0.24, CEILING], z: [middle - 0.09, middle + 0.09], paint: { material: 'wood_oak' }, bevel: 0.02, shade: (_x, y) => 0.6 + 0.4 * Math.min(1, (CEILING - y) / 0.2) });
  }
}

/** What is left of a stretch of wall between its doors, each widened by its frame. */
function between([from, to]: Span, gaps: readonly Gap[], frame: number): Span[] {
  const parts: Span[] = [];
  let start = from;
  for (const { span } of gaps.toSorted((a, b) => a.span[0] - b.span[0])) {
    if (span[0] - frame > start + 0.02) parts.push([start, span[0] - frame]);
    start = Math.max(start, span[1] + frame);
  }
  if (to > start + 0.02) parts.push([start, to]);
  return parts;
}

/**
 * The inner faces of a hole, from one depth of the wall to another: sides, top and what one steps or leans on.
 * Something has to cover its edges: a frame, or a bead out of doors.
 */
export function buildReveal(mesh: MeshBuilder, gap: Gap, through: Span, paint: Paint, below: Paint): void {
  const { opening: { sill, top }, span, along } = gap;
  const middle = (span[0] + span[1]) / 2;
  const shade: Shade = (x, y, z) => {
    const a = along === 0 ? x : z;
    const nearSide = Math.min(Math.abs(a - span[0]), Math.abs(a - span[1]));
    return 0.92 * (Math.abs(nearSide) < 1e-6 ? besides(y - sill, 0.3) * besides(top - y, 0.3) : besides(nearSide, 0.3));
  };
  const y = wider([sill, top]);
  const spans = (part: Span) => (along === 0 ? { x: part, z: through } : { z: part, x: through });
  mesh.face({ axis: along, sign: 1, at: span[0], ...spans([middle, middle]), y, grain: 1, paint, rings: [0.1, 0.35], shade });
  mesh.face({ axis: along, sign: -1, at: span[1], ...spans([middle, middle]), y, grain: 1, paint, rings: [0.1, 0.35], shade });
  mesh.face({ axis: 1, sign: -1, at: top, ...spans(wider(span)), grain: along, paint, rings: [0.1, 0.35], shade });
  mesh.face({ axis: 1, sign: 1, at: sill, ...spans(wider(span)), grain: along, paint: below, rings: [0.1, 0.35], shade });
}

/** A hole between two of our rooms: painted all the way through, with a flat frame on both sides. */
export function buildPassage(mesh: MeshBuilder, gap: Gap): void {
  buildReveal(mesh, gap, gap.wall, TRIM, SILL);
  for (const face of [0, 1] as const) {
    if (isOutside(gap.sides[face])) continue;
    buildFrame(mesh, gap, face);
  }
}

/** Flat boards around a hole on one side of the wall. They stand over its edge, or daylight would shine through the seam. */
export function buildFrame(mesh: MeshBuilder, gap: Gap, face: 0 | 1, paint = TRIM): void {
  const { span, opening: { sill, top }, wall } = gap;
  const through: Span = face === 0 ? [wall[0] - 0.022, wall[0] + 0.004] : [wall[1] - 0.004, wall[1] + 0.022];
  const [wide, over] = [0.09, 0.002];
  const post = (from: number, to: number) => mesh.bar({ ...blockAt(gap, [from, to], [sill, top + wide], through), paint, shade: (_x, y) => 0.55 + 0.45 * Math.min(1, (y - sill) * 4) });
  post(span[0] - wide, span[0] + over);
  post(span[1] - over, span[1] + wide);
  mesh.bar({ ...blockAt(gap, wider(span, -over), [top - over, top + wide], through), paint });
}
