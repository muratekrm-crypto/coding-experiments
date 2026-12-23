/** What closes the holes in the outer walls, and the face of the house towards the street. */
import { CEILING } from '../../data/index';
import type { Ink, RoomId } from '../../data/types';
import type { Span } from '../../shared/grid';
import { blockAt, fromOutside, isOutside, outwards, type Gap, type House } from './house';
import type { Bar, MeshBuilder, Paint } from './mesh';
import { buildThreshold } from './doorstep';
import { boardUp, buildShopfront, RECESS, recessOf } from './shopfront';
import type { Alphabet } from '../writing/alphabet';
import { buildGroove, buildUpstairs, grooveOf, holesOf, weatherOf, type Flat } from './upstairs';
import { besides, buildFrame, buildReveal, wider } from './rooms';
import { TRIM } from './measures';

export interface Shell {
  solid: MeshBuilder;
  /** The floor over the shop, whose lamp has a switch of its own. Without it all goes into `solid`. */
  upstairs?: MeshBuilder;
  glass: MeshBuilder;
  /** Only what stops the sun. */
  casters: MeshBuilder;
  /** What is written on the house. Without it the boards stay empty. */
  alphabet?: Alphabet | null;
}

const GLASS: Paint = { material: 'glass_clear' };
/** Its edges are round, so what lies around it goes on behind them. */
const ROUND = 0.01;
const PANE = 0.14;
/** A thin strip covers the edge of every hole towards the street. The wall ends under it. */
const BEAD: Span = [-0.007, 0.01];
const UNDER = 0.004;

/** Fixes a bar to the house where it both shows and throws a shadow. */
function beam({ solid, casters }: Shell, bar: Bar): void {
  solid.bar(bar);
  casters.bar(bar);
}

/** The strip around a hole, where the wall and the inner faces of the hole meet. */
function buildBead(solid: MeshBuilder, gap: Gap, paint: Paint): void {
  const { span: [from, to], opening: { sill, top } } = gap;
  const strip = (along: Span, y: Span) => solid.bar({ ...blockAt(gap, along, y, fromOutside(gap, ...BEAD)), paint, bevel: 0.003 });
  strip([from - 0.012, from + 0.002], [sill, top + 0.012]);
  strip([to - 0.002, to + 0.012], [sill, top + 0.012]);
  strip([from + 0.002, to - 0.002], [top - 0.002, top + 0.012]);
}

/** The hole in the face of the house: its edges lie under the bead. */
function holeOf({ span, opening: { sill, top } }: Gap): { along: Span; y: Span } {
  return { along: wider(span, UNDER), y: [sill, top + UNDER] };
}

/** A plain door that stays shut: glazed towards the street, boarded elsewhere. */
export function buildDoor(shell: Shell, gap: Gap, paint: Paint, isOurs: boolean, hasLeaf: boolean): void {
  const { solid } = shell;
  const [from, to] = gap.span;
  const isGlazed = gap.sides.some((side) => side === 'street' || side === 'side_street');
  const isOuter = gap.sides.some(isOutside);
  const lining = isOurs ? TRIM : paint;
  // Behind a shopfront the wall is thinner.
  const inFront = gap.sides.includes('street');
  const deep: Span = inFront ? fromOutside(gap, RECESS, gap.wall[1] - gap.wall[0]) : gap.wall;
  buildReveal(solid, gap, deep, inFront ? paint : lining, { material: 'stone', ink: 'sand' });
  if (!isOuter) buildThreshold(solid, gap);
  // Nobody has been asked up yet. What shines through the gaps of the door is the lamp on the landing.
  if (gap.sides.includes('flat')) {
    const { axis, sign } = outwards(gap);
    solid.face({ axis, sign: sign === 1 ? -1 : 1, at: fromOutside(gap, 0.03, 0.03)[0], ...blockAt(gap, wider([from, to]), [0, gap.opening.top], [0, 0]), paint: { material: 'wall_paint', ink: 'apricot', isLit: true }, shade: () => 0.12 });
  }
  if (isOuter && !inFront) buildBead(solid, gap, lining);
  if (isOurs) for (const face of [0, 1] as const) if (!isOutside(gap.sides[face])) buildFrame(solid, gap, face);
  if (!hasLeaf) return;

  // Wide ones have two leaves.
  const leaves = to - from > 1.6 ? 2 : 1;
  for (let i = 0; i < leaves; i++) buildLeaf(shell, gap, [from + ((to - from) * i) / leaves, from + ((to - from) * (i + 1)) / leaves], paint, isGlazed);
}

function buildLeaf(shell: Shell, gap: Gap, [from, to]: Span, paint: Paint, isGlazed: boolean): void {
  const { opening: { top } } = gap;
  const post = 0.11;
  const [inner, outer] = [[from + post, to - post], fromOutside(gap, 0.2, 0.25)] as [Span, Span];
  const part = (along: Span, y: Span) => beam(shell, { ...blockAt(gap, along, y, outer), paint, bevel: 0.008 });
  part([from, from + post], [0.01, top]);
  part([to - post, to], [0.01, top]);
  part(inner, [top - 0.12, top]);
  part(inner, [0.01, 0.2]);
  if (isGlazed) part(inner, [0.78, 0.88]);
  // Boards side by side, in a groove of the frame around them.
  const [groove, height, depth] = [wider(inner, ROUND), wider([0.2, isGlazed ? 0.78 : top - 0.12], ROUND), fromOutside(gap, 0.212, 0.238)];
  const boards = Math.max(1, Math.round((inner[1] - inner[0]) / 0.14));
  const wide = (groove[1] - groove[0]) / boards;
  for (let i = 0; i < boards; i++) {
    shell.solid.bar({ ...blockAt(gap, [groove[0] + i * wide, groove[0] + (i + 1) * wide], height, depth), paint, bevel: 0.006, along: 1 });
  }
  shell.casters.bar({ ...blockAt(gap, groove, height, depth), paint });
  if (!isGlazed) return;
  const { axis, sign } = outwards(gap);
  shell.glass.face({ axis, sign, at: fromOutside(gap, PANE, PANE)[0], ...blockAt(gap, inner, [0.88, top - 0.12], [0, 0]), paint: GLASS });
}

/** Our block on Lantern Street, from left to right. Its neighbours belong to street/. */
const FRONTS: { x: Span; top: number; ink: Ink; room?: RoomId; windows: number[] }[] = [
  { x: [-0.5, 8.25], top: 6.9, ink: 'paper', room: 'shop', windows: [1.3, 3.9, 6.5] },
  { x: [8.25, 14.75], top: 6.4, ink: 'blush', room: 'tailor', windows: [9.9, 13.1] },
  { x: [14.75, 21.5], top: 7.3, ink: 'butter', room: 'corner', windows: [16.4, 18.1, 19.8] },
];
const STREET_SIDE = 0.5;
/** What is written over the shops. As the shop grows, the name goes on along the street. */
const NAMES: Partial<Record<RoomId, string>> = { shop: 'DOROTHEA QUILL · PROVISIONS', tailor: '& NEXT DOOR', corner: '& ROUND THE CORNER' };

export function buildFronts(shell: Shell, house: House, gaps: readonly Gap[]): void {
  const { solid } = shell;
  const near = (y: number) => 0.4 + 0.6 * besides(y, 1.2);
  const ours: Paint = { material: house.front.material, ink: house.front.ink };
  const theirs: Paint = { material: house.front.material, ink: 'cocoa' };
  for (const { x, top, ink, room, windows } of FRONTS) {
    const wall: Paint = { material: 'plaster', ink };
    const inFront = gaps.filter((gap) => gap.through === 2 && gap.wall[1] === STREET_SIDE && gap.span[0] >= x[0] && gap.span[1] <= x[1]);
    const recess = recessOf(inFront);
    // Ours is worth a closer look: somebody lives above the shop.
    const flat: Flat | null = room === 'shop' ? { x, top, windows, sill: 4.35, high: 1.5 } : null;
    const upper = flat ? [...holesOf(flat), grooveOf(flat)] : windows.map((middle) => ({ x: [middle - 0.48, middle + 0.48] as Span, y: [4.35, 5.85] as Span }));
    const weather = flat && weatherOf(flat);
    solid.face({
      axis: 2, sign: 1, at: STREET_SIDE, x, y: [0, top], paint: weather ? { ...wall, second: 'clay', isWorn: true } : wall, cuts: weather?.cuts ?? { y: [0.1, 0.3, 0.7, 1.5, CEILING] },
      wear: weather?.wear, shade: (_x, y) => near(y) * (0.6 + 0.4 * besides(top - y)),
      holes: recess ? [...upper, recess] : upper,
    });
    solid.panel({ at: [x[0], top + (flat ? 0.02 : 0.2), 0.66], u: [1, 0, 0], v: [0, 0.46, -0.888], size: [x[1] - x[0], 5], paint: { material: 'roof_tile' } });
    if (flat) {
      buildUpstairs(shell.upstairs ?? solid, shell.glass, flat);
      buildGroove(solid, flat, wall);
    } else {
      for (const hole of upper) buildUpperWindow(solid, hole.x, hole.y);
      solid.bar({ x, y: [top - 0.02, top + 0.2], z: [0.4, 0.74], paint: { material: 'plaster', ink: 'milk' }, bevel: 0.05 });
    }
    if (!room) continue;
    const isOurs = room === 'shop' || house.owned(room);
    buildShopfront(shell, inFront, { isOurs, wall: ink, paint: isOurs ? ours : theirs, name: isOurs ? (NAMES[room] ?? null) : null, number: '17' });
    if (!isOurs) for (const gap of inFront) if (gap.opening.kind === 'window') boardUp(solid, gap);
  }
  // The side towards the side street, and what stops the sun above our ceilings.
  const corner = gaps.filter((gap) => gap.through === 0 && gap.wall[1] === 21.5);
  solid.face({
    axis: 0, sign: 1, at: 21.5, z: [-22, STREET_SIDE], y: [0, 7.3], paint: { material: 'plaster', ink: 'butter' }, cuts: { y: [0.1, 0.3, 0.7, 1.5] }, shade: (_x, y) => near(y),
    holes: corner.map(holeOf).map(({ along, y }) => ({ z: along, y })),
  });
}

function buildUpperWindow(solid: MeshBuilder, x: Span, y: Span): void {
  const depth = 0.13;
  const back = STREET_SIDE - depth;
  const inside = () => 0.75;
  const wall: Paint = { material: 'plaster', ink: 'milk' };
  solid.face({ axis: 0, sign: 1, at: x[0], y, z: [back, STREET_SIDE], paint: wall, shade: inside });
  solid.face({ axis: 0, sign: -1, at: x[1], y, z: [back, STREET_SIDE], paint: wall, shade: inside });
  solid.face({ axis: 1, sign: -1, at: y[1], x, z: [back, STREET_SIDE], paint: wall, shade: () => 0.6 });
  solid.face({ axis: 2, sign: 1, at: back + 0.01, x, y, paint: { material: 'enamel_navy' }, shade: () => 0.7 });
  const frame = (along: Span, up: Span) => solid.bar({ x: along, y: up, z: [back, back + 0.05], paint: TRIM });
  frame([x[0], x[0] + 0.06], y);
  frame([x[1] - 0.06, x[1]], y);
  for (const at of [y[0], (y[0] + y[1]) / 2, y[1] - 0.06]) frame(x, [at, at + 0.06]);
  solid.bar({ x: [x[0] - 0.07, x[1] + 0.07], y: [y[0] - 0.08, y[0]], z: [back, STREET_SIDE + 0.08], paint: { material: 'stone', ink: 'oat' }, bevel: 0.012 });
}
