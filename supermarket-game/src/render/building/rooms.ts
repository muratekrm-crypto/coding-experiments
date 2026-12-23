/** The inside of our rooms: floors, ceilings, walls with their holes, skirting, and the frames of doors and passages. */
import { CEILING } from '../../data/index';
import type { RoomId } from '../../data/types';
import type { Span } from '../../shared/grid';
import { buildMat, buildThreshold } from './doorstep';
import type { Shell } from './front';
import { blockAt, isOutside, type Gap, type OurRoom, type Side } from './house';
import { buildCeiling } from './ceiling';
import { characterOf, inksOf } from './character';
import { buildFloor } from './floor';
import { marksOf } from './marks';
import type { MeshBuilder, Paint, Shade, Vec3 } from './mesh';
import { profile, pull } from './moulding';
import { nichesOf } from './niches';
import { buildPipe } from './pipe';
import { FRAME_WIDTH, FRONT, PLASTER, TRIM } from './measures';
import { buildWall } from './walls';

const SILL: Paint = { material: 'wood_oak' };

/** Surfaces reach a little into their neighbours, or light would shine through the seams. */
const SEAM = 0.006;
export const wider = ([from, to]: Span, by = SEAM): Span => [from - by, to + by];

/** How far a wall darkens the surface next to it. */
const REACH = 0.5;

/** Light that a large surface at this distance leaves over, on a surface that meets it at a right angle. */
export function besides(distance: number, reach = REACH): number {
  const way = Math.max(0, distance);
  return 0.52 + 0.48 * (way / Math.hypot(way, reach));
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
  const { spec } = room;
  const character = characterOf(spec);
  const doors = (axis: 0 | 2) => sides.filter((side) => side.axis !== axis)
    .flatMap(({ gaps }) => gaps.flatMap(({ span }) => [span[0], span[0] + 0.25, span[1] - 0.25, span[1]]));
  buildFloor(mesh, room, sides, shadeOf(sides, 1), { x: doors(0), z: doors(2) });
  buildCeiling(shell, spec, character, shadeOf(sides, 1));
  const paint: Paint = room.wall ? { material: room.wall.material } : { material: 'plaster' };
  const [inks, marks] = [inksOf(room.wall), marksOf(spec.id, room.wall)];
  const niches = nichesOf(spec);
  // The radiator gets its water along the wall at the end of its window.
  const warm = niches.find(({ holds }) => holds === 'radiator');
  const beside = warm && sides.find((side) => side.axis !== warm.side.axis && side.at < warm.along[0]);
  if (beside && character.pictureRail) buildPipe(mesh, beside, shadeOf(sides, beside.axis));
  const street = sides.flatMap(({ gaps }) => gaps).filter((gap) => gap.opening.kind === 'door' && gap.sides.some(isOutside) && spec.use !== 'storage');
  for (const gap of street) buildMat(mesh, shell.alphabet, gap, shadeOf(sides, 1));
  for (const side of sides) buildWall(mesh, { side, character, inks, paint, marks, niches, shade: shadeOf(sides, side.axis) });
}

/**
 * The inner faces of a hole, from one depth of the wall to another: sides, top and what one steps or leans on.
 * Something has to cover its edges: a frame, or a bead out of doors. Without `below`, something else lies there.
 */
export function buildReveal(mesh: MeshBuilder, gap: Gap, through: Span, paint: Paint, below: Paint | null): void {
  const { opening: { sill, top }, span, along } = gap;
  // In a room it ends behind the bead of the frame, which would show its edge otherwise.
  const lining = through.map((deep, i) => (deep === gap.wall[i] && !isOutside(gap.sides[i] as RoomId) ? deep + (i === 0 ? 0.02 : -0.02) : deep)) as unknown as Span;
  const middle = (span[0] + span[1]) / 2;
  const shade: Shade = (x, y, z) => {
    const a = along === 0 ? x : z;
    const nearSide = Math.min(Math.abs(a - span[0]), Math.abs(a - span[1]));
    return 0.92 * (Math.abs(nearSide) < 1e-6 ? besides(y - sill, 0.3) * besides(top - y, 0.3) : besides(nearSide, 0.3));
  };
  const y = wider([sill, top]);
  const spans = (part: Span, deep = lining) => (along === 0 ? { x: part, z: deep } : { z: part, x: deep });
  mesh.face({ axis: along, sign: 1, at: span[0], ...spans([middle, middle]), y, grain: 1, paint, rings: [0.1, 0.35], shade });
  mesh.face({ axis: along, sign: -1, at: span[1], ...spans([middle, middle]), y, grain: 1, paint, rings: [0.1, 0.35], shade });
  mesh.face({ axis: 1, sign: -1, at: top, ...spans(wider(span)), grain: along, paint, rings: [0.1, 0.35], shade });
  // The boards of a floor reach a little way in: this lies on them.
  if (below) mesh.face({ axis: 1, sign: 1, at: sill === 0 ? 0.0015 : sill, ...spans(wider(span), through), grain: along, paint: below, rings: [0.1, 0.35], shade });
}

/** A hole between two of our rooms: painted all the way through, with a flat frame on both sides. */
export function buildPassage(mesh: MeshBuilder, gap: Gap): void {
  buildReveal(mesh, gap, gap.wall, TRIM, SILL);
  buildThreshold(mesh, gap);
  for (const face of [0, 1] as const) {
    if (isOutside(gap.sides[face])) continue;
    buildFrame(mesh, gap, face);
  }
}

/** The boards around a hole, seen across: from its edge outwards, and out of the wall. A bead, a flat, and a raised rim. */
const frame = profile([
  [PLASTER - 0.004, -0.006], [-0.016, -0.006], [-0.011, -0.003], [-0.0085, 0.003], [-0.0085, 0.009], [-0.012, 0.014],
  [-0.0085, 0.018], [-0.0085, 0.068], [FRONT, 0.078], [FRONT, 0.092], [-0.006, FRAME_WIDTH], [PLASTER - 0.004, FRAME_WIDTH],
]);

/** Boards around a hole on one side of the wall, with a block at their feet where one walks through. They stand over its edge, or daylight would shine through the seam. */
export function buildFrame(mesh: MeshBuilder, gap: Gap, face: 0 | 1, paint = TRIM): void {
  const { span: [from, to], opening: { sill, top }, wall, along, through } = gap;
  const sign = face === 0 ? -1 : 1;
  const at = (a: number, y: number): Vec3 => (along === 0 ? [a, y, wall[face]] : [wall[face], y, a]);
  const out: Vec3 = through === 2 ? [0, 0, sign] : [sign, 0, 0];
  const aside = (way: number): Vec3 => (along === 0 ? [way, 0, 0] : [0, 0, way]);
  const block = sill === 0 ? 0.19 : 0;
  const shade: Shade = (_x, y) => 0.62 + 0.38 * Math.min(1, (y - sill) * 3);
  const mitre = (_out: number, away: number) => top - sill + away;
  for (const [edge, way] of [[from, -1], [to, 1]] as const) {
    pull(mesh, frame, { course: { at: at(edge, sill), along: [0, 1, 0], out, up: aside(way) }, cuts: [block, block + 0.3, 1.1, mitre], paint, shade });
    if (block === 0) continue;
    const across: Span = way === 1 ? [edge - 0.006, edge + FRAME_WIDTH + 0.004] : [edge - FRAME_WIDTH - 0.004, edge + 0.006];
    const deep: Span = sign === 1 ? [wall[face] + PLASTER - 0.004, wall[face] + FRONT] : [wall[face] - FRONT, wall[face] - PLASTER + 0.004];
    mesh.bar({ ...blockAt(gap, across, [0, block], deep), paint, bevel: 0.004, shade });
  }
  pull(mesh, frame, {
    course: { at: at((from + to) / 2, top), along: aside(1), out, up: [0, 1, 0] }, paint,
    cuts: [(_out, away) => (from - to) / 2 - away, (_out, away) => (to - from) / 2 + away],
  });
}
