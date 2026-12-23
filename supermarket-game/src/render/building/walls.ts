/**
 * The inner walls of a room, by rules: boards below with a rail on top, paint above, a picture rail and a cornice.
 * Furniture stands flush against the plane of the wall, so everything lower than character.FREE lies behind it, in the
 * thickness of the wall: plaster deepest, then the boards, then rails, skirting and frames, which just touch the plane.
 */
import { CEILING } from '../../data/index';
import type { Span } from '../../shared/grid';
import type { Character, WallInks } from './character';
import type { Gap, Side } from './house';
import { marksOn, type Mark } from './marks';
import type { MeshBuilder, Paint, Range, Shade, Vec3 } from './mesh';
import type { Surface } from '../writing/onsurface';
import { FRAME_WIDTH, FRONT, LIP, PICTURE_RAIL, PLASTER, TRIM } from './measures';
import { buildNiche, type Niche } from './niches';
import { buildRing } from './plates';
import { buildWallpaper } from './wallpaper';
import { profile, pull, type Course, type Cut, type Profile } from './moulding';

const BOARD = -0.012;
const GROOVE = -0.018;
const SKIRTING = 0.165;

const skirting = profile([[FRONT, 0], [FRONT, 0.118], [-0.006, 0.124], [-0.008, 0.134], [-0.013, 0.146], [-0.017, 0.155], [-0.02, 0.164], [BOARD - 0.012, SKIRTING]]);
const plainSkirting = profile([[FRONT, 0], [FRONT, 0.102], [-0.007, 0.112], [PLASTER - 0.002, 0.114]]);
/** Its upper side slopes, so that nothing stays on it, says the carpenter. */
const boardRail = profile([[GROOVE, 0], [-0.009, 0], [-0.007, 0.008], [-0.004, 0.012], [FRONT, 0.02], [FRONT, 0.034], [-0.004, 0.04], [-0.007, 0.047], [PLASTER - 0.002, 0.054]]);
const RAIL_HEIGHT = 0.054;
const pictureRail = profile([[PLASTER - 0.002, 0], [-0.012, 0.002], [-0.003, 0.009], [0.008, 0.013], [0.016, 0.022], [0.018, 0.032], [0.013, 0.041], [0.002, 0.046], [-0.012, 0.045], [PLASTER - 0.002, 0.041]]);
const cornice = profile([
  [PLASTER - 0.002, -0.15], [-0.014, -0.15], [-0.014, -0.138], [-0.008, -0.132], [-0.004, -0.118], [0.006, -0.093], [0.022, -0.068], [0.044, -0.047], [0.07, -0.033], [0.092, -0.028], [0.092, -0.016], [0.106, -0.012], [0.106, 0.004],
]);

/** Everything that builds a wall needs. */
export interface WallJob {
  side: Side;
  character: Character;
  inks: WallInks;
  /** How the upper part is painted; its inks are `inks.upper`. */
  paint: Paint;
  shade: Shade;
  marks: readonly Mark[];
  niches: readonly Niche[];
}

/** The line at the foot of a wall: mouldings are pulled along it in the direction of x or z. */
export function courseOf({ axis, sign, at }: Side): Course {
  const out: Vec3 = axis === 0 ? [sign, 0, 0] : [0, 0, sign];
  return { at: axis === 0 ? [at, 0, 0] : [0, 0, at], along: axis === 0 ? [0, 0, 1] : [1, 0, 0], out, up: [0, 1, 0] };
}

const raised = (course: Course, height: number): Course => ({ ...course, at: [course.at[0], height, course.at[2]] });

/** Places along a stretch at which the shade of the corners is worked out. */
const RINGS = [0.06, 0.16, 0.36, 0.7, 1.25];

export function buildWall(mesh: MeshBuilder, job: WallJob): void {
  const { side, character: { boards, dado, pictureRail: hasPictureRail, cornice: hasCornice }, inks, paint, shade } = job;
  const { axis, sign, at, span, gaps } = side;
  const course = courseOf(side);
  const upper: Paint = { ...paint, ...inks.upper };
  const lower: Paint = boards > 0 ? { material: 'wood_paint_milk', ...inks.lower } : { ...paint, ...inks.lower };
  const plaster = at + sign * PLASTER;
  const other = axis === 0 ? 'z' : 'x';
  const niches = job.niches.filter((niche) => niche.side.axis === axis && niche.side.sign === sign);
  const cuts = cutsBy(gaps, niches);
  const holes = cuts.map(({ span: hole, sill, top }) => ({ [other]: hole, y: [sill, top] as Range }));
  const across: Range = [span[0] + PLASTER - 0.004, span[1] - PLASTER + 0.004];
  const face = (y: Range, how: Paint, more: readonly { x?: Range; y?: Range; z?: Range }[] = []) =>
    mesh.face({ axis, sign, at: plaster, [other]: across, y, paint: how, rings: RINGS, shade, holes: [...holes, ...more], cuts: { y: heights } });

  const split = boards > 0 ? boards - RAIL_HEIGHT + 0.03 : dado;
  const heights = [0.06, 0.16, 0.36, 0.7, split + 0.05, split + 0.14, 2.3, 2.6, 2.7, CEILING - 0.4, CEILING - 0.2].toSorted((a, b) => a - b);
  const marks = marksOn(side, job.marks);
  const patches = marks.filter((mark) => mark.paint);
  face([split, CEILING + 0.006], upper, patches.map(({ along, up }) => ({ [other]: along, y: up })));
  for (const mark of marks) buildMark(mesh, job, mark, upper);

  if (boards > 0) {
    buildBoards(mesh, job, cuts, lower, boards - RAIL_HEIGHT);
    // Nobody sees the plaster behind the skirting, but without it the sky would shine through the finest seam.
    mesh.face({ axis, sign, at: plaster, [other]: across, y: [0, SKIRTING], paint: { material: 'slate', ink: 'soot' }, holes, shade });
  }
  else if (dado > 0) {
    face([0, dado], lower);
    // The line the painter pulled with a ruler, a finger wide.
    const line: Paint = { ...paint, ink: 'clay' };
    for (const [from, to] of between(span, cuts, dado)) mesh.face({ axis, sign, at: plaster + sign * 0.0008, [other]: [from + PLASTER, to - PLASTER], y: [dado - 0.006, dado + 0.006], paint: line, shade });
  }

  const run = (shape: Profile, height: number, how: Paint, soft: Shade) => {
    for (const [from, to] of between(span, cuts, height)) {
      pull(mesh, shape, { course: raised(course, height), cuts: cutsOf(span, from, to), paint: how, shade: (...p) => shade(...p) * soft(...p) });
    }
  };
  run(boards > 0 ? skirting : plainSkirting, 0, TRIM, (_x, y) => 0.55 + Math.min(0.45, 3.6 * y));
  if (boards > 0) run(boardRail, boards - RAIL_HEIGHT, TRIM, () => 1);
  if (hasPictureRail) run(pictureRail, PICTURE_RAIL, TRIM, (_x, y) => (y < PICTURE_RAIL + 0.012 ? 0.8 : 1));
  if (hasCornice) run(cornice, CEILING, { material: 'plaster_smooth' }, () => 1);
  for (const niche of niches) buildNiche(mesh, niche, shade);
}

/** What is left on a wall: old paper, or the place where a picture kept the paint from the dust, with what it hung on. */
function buildMark(mesh: MeshBuilder, { side: { axis, sign, at }, shade }: WallJob, mark: Mark, upper: Paint): void {
  const plaster = at + sign * PLASTER;
  const [wide, high] = [mark.along[1] - mark.along[0], mark.up[1] - mark.up[0]];
  // Whoever stands before a wall that looks towards +x reads towards -z.
  const way = (axis === 0) === (sign === 1) ? -1 : 1;
  const surface = (along: number, y: number): Surface => ({
    at: axis === 0 ? [plaster, y, along] : [along, y, plaster], along: axis === 0 ? [0, 0, way] : [way, 0, 0], up: [0, 1, 0],
  });
  if (mark.isPaper) buildWallpaper(mesh, surface(mark.along[way === 1 ? 0 : 1], mark.up[0]), [wide, high], shade);
  if (!mark.paint) return;
  mesh.face({ axis, sign, at: plaster, [axis === 0 ? 'z' : 'x']: mark.along, y: mark.up, paint: mark.paint(upper), rings: [0.012, 0.03, 0.08], shade });
  const middle = (mark.along[0] + mark.along[1]) / 2;
  // Dust has drawn the edge of the frame.
  buildRing(mesh, surface(middle, (mark.up[0] + mark.up[1]) / 2), [wide + 0.012, high + 0.012], 0.004, 0.007, 0.0006, { ...upper, second: 'clay', mix: 0.42 }, shade);
  if (!mark.left) return;
  const y = mark.up[1] - 0.075;
  const span = (a: number, b: number): Range => (sign === 1 ? [a, b] : [-b, -a]);
  const deep = span(PLASTER - 0.002, FRONT - 0.002).map((d) => at + d) as unknown as Range;
  const across = (half: number): Range => [middle - half, middle + half];
  const place = (half: number, up: Range, through: Range) => (axis === 0 ? { x: through, y: up, z: across(half) } : { x: across(half), y: up, z: through }) as { x: Span; y: Span; z: Span };
  mesh.bar({ ...place(0.0022, [y, y + 0.0044], deep), paint: { material: 'iron_old' }, bevel: 0.001 });
  if (mark.left !== 'hook') return;
  const [near, far] = span(PLASTER - 0.001, PLASTER + 0.0025).map((d) => at + d) as [number, number];
  const lip = span(PLASTER + 0.007, PLASTER + 0.0095).map((d) => at + d) as unknown as Range;
  const floor = span(PLASTER, PLASTER + 0.0095).map((d) => at + d) as unknown as Range;
  const brass: Paint = { material: 'brass' };
  mesh.bar({ ...place(0.006, [y - 0.034, y + 0.012], [near, far]), paint: brass, bevel: 0.0008 });
  mesh.bar({ ...place(0.006, [y - 0.036, y - 0.0335], floor), paint: brass, bevel: 0.0008 });
  mesh.bar({ ...place(0.006, [y - 0.036, y - 0.02], lip), paint: brass, bevel: 0.0008 });
}

/** From one end to the other. Where a wall ends in a corner of the room, the moulding meets that of its neighbour in a mitre. */
function cutsOf(span: Span, from: number, to: number): Cut[] {
  const start: Cut = from === span[0] ? (out) => from + out : from;
  const end: Cut = to === span[1] ? (out) => to - out : to;
  const inner = [...RINGS.map((ring) => span[0] + ring), ...RINGS.map((ring) => span[1] - ring)]
    .filter((place) => place > from + 0.12 && place < to - 0.12);
  for (let place = from + 1.5; place < to - 1; place += 1.5) inner.push(place);
  return [start, ...inner.toSorted((a, b) => a - b), end];
}

/** Whatever interrupts a wall, with the width of the frame around it. */
interface Interruption {
  span: Span;
  sill: number;
  top: number;
  frame: number;
}

export const cutsBy = (gaps: readonly Gap[], niches: readonly Niche[] = []): Interruption[] => [
  // Mouldings end just under the frame.
  ...gaps.map(({ span, opening: { sill, top } }) => ({ span, sill, top, frame: FRAME_WIDTH - 0.004 })),
  ...niches.map(({ along, top }) => ({ span: along, sill: 0, top, frame: LIP - 0.004 })),
];

/** What is left of a stretch of wall at this height between its openings, each widened by its frame. */
export function between([from, to]: Span, cuts: readonly Interruption[], height: number): Span[] {
  const parts: Span[] = [];
  let start = from;
  for (const { span, sill, top, frame } of cuts.toSorted((a, b) => a.span[0] - b.span[0])) {
    if (height < sill - 0.05 || height > top + frame) continue;
    if (span[0] - frame > start + 0.02) parts.push([start, span[0] - frame]);
    start = Math.max(start, span[1] + frame);
  }
  if (to > start + 0.02) parts.push([start, to]);
  return parts;
}

/** Tongue and groove: a hand wide, a little uneven, each with a soft edge on both sides. */
const WIDE = 0.105;
const EDGE = 0.0055;

function buildBoards(mesh: MeshBuilder, { side, shade }: WallJob, cuts: readonly Interruption[], paint: Paint, top: number): void {
  const { span, gaps } = side;
  const course = courseOf(side);
  /** Boards of a stretch, all of the same width, from one height to another. */
  const cover = (from: number, to: number, high: number) => {
    const count = Math.max(1, Math.round((to - from) / WIDE));
    const wide = (to - from) / count;
    const outline: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      const start = from + i * wide;
      outline.push([GROOVE, start], [BOARD, start + EDGE], [BOARD, start + wide - EDGE]);
    }
    outline.push([GROOVE, to]);
    // They stand upright: the cross-section lies along the wall, and the line goes up.
    const upright: Course = { at: course.at, along: [0, 1, 0], out: course.out, up: course.along };
    const rows = [SKIRTING - 0.012, 0.3, 0.55, high].filter((y, i) => i === 0 || i === 3 || y < high - 0.05);
    pull(mesh, profile(outline), { course: upright, cuts: rows, paint, shade: (x, y, z) => {
      const deep = side.axis === 0 ? (x - side.at) * side.sign : (z - side.at) * side.sign;
      return shade(x, y, z) * (deep < BOARD - 0.004 ? 0.5 : 1) * (y > high - 0.01 ? 0.75 : 1);
    } });
  };
  // The soft edge of the last board lies behind the frame, and its end inside the sill.
  const ends = (from: number, to: number): Span => [from === span[0] ? from + GROOVE - 0.003 : from - 0.012, to === span[1] ? to - GROOVE + 0.003 : to + 0.012];
  for (const [from, to] of between(span, cutsBy(gaps), 1)) cover(...ends(from, to), top);
  // Under the windows, up to their sills.
  for (const { span: hole, opening: { sill } } of gaps) {
    if (sill < 0.25 || sill > top) continue;
    const below: Span = [Math.max(span[0], hole[0] - FRAME_WIDTH), Math.min(span[1], hole[1] + FRAME_WIDTH)];
    for (const [from, to] of between(below, cuts.filter((cut) => cut.sill === 0), 0.1)) cover(...ends(from, to), sill - 0.014);
  }
}
