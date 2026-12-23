/** What closes the holes in the outer walls, and the face of the house towards the street. */
import { CEILING } from '../../data/index';
import type { Ink, RoomId } from '../../data/types';
import type { Span } from '../../shared/grid';
import { blockAt, fromOutside, isOutside, outwards, type Gap, type House } from './house';
import type { Bar, MeshBuilder, Paint } from './mesh';
import { besides, buildFrame, buildReveal, wider } from './rooms';

export interface Shell {
  solid: MeshBuilder;
  glass: MeshBuilder;
  /** Only what stops the sun. */
  casters: MeshBuilder;
}

const TRIM: Paint = { material: 'wood_paint_milk' };
const GLASS: Paint = { material: 'glass_clear' };
/** Depths from the outer face of the wall: the frame sits in the outer half, so that one can lean on the sill inside. */
const FRAME: Span = [0.17, 0.25];
/** Its edges are round, so what lies around it goes on behind them. */
const ROUND = 0.01;
const PANE = 0.21;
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

/** A window with its frame, bars and panes. Behind a room that is not ours hangs a blind. */
export function buildWindow(shell: Shell, gap: Gap, paint: Paint, isOurs: boolean): void {
  const { solid, glass } = shell;
  const { span: [from, to], opening: { sill, top }, through } = gap;
  const depth = fromOutside(gap, ...FRAME);
  const inner = fromOutside(gap, FRAME[1] - ROUND, gap.wall[1] - gap.wall[0]);
  buildReveal(solid, gap, fromOutside(gap, 0, FRAME[0] + ROUND), paint, paint);
  buildBead(solid, gap, paint);
  const post = 0.065;
  const rail = (along: Span, y: Span) => beam(shell, { ...blockAt(gap, along, y, depth), paint, bevel: ROUND });

  const lights = Math.max(1, Math.round((to - from) / 1.4));
  const wide = (to - from - post) / lights;
  for (let i = 0; i <= lights; i++) rail([from + i * wide, from + i * wide + post], [sill, top]);
  const transom = top - 0.52;
  rail([from, to], [sill, sill + 0.09]);
  rail([from, to], [top - post, top]);
  rail([from, to], [transom, transom + post]);
  // Two small lights above every large one.
  const thin = 0.035;
  for (let i = 0; i < lights; i++) {
    const middle = from + (i + 0.5) * wide + post / 2;
    rail([middle - thin / 2, middle + thin / 2], [transom + post, top - post]);
  }
  const { axis, sign } = outwards(gap);
  const pane = fromOutside(gap, PANE, PANE)[0];
  glass.face({ axis, sign, at: pane, ...blockAt(gap, [from, to], [sill, top], [0, 0]), paint: GLASS });

  if (!isOurs) {
    const behind = fromOutside(gap, 0.3, 0.3)[0];
    solid.face({ axis, sign, at: behind, ...blockAt(gap, [from, to], [sill, top], [0, 0]), paint: { material: 'card', ink: 'oat' }, shade: () => 0.45 });
    return;
  }
  buildReveal(solid, gap, inner, TRIM, TRIM);
  buildFrame(solid, gap, isOutside(gap.sides[1]) ? 0 : 1);
  // The inner sill: a thick board that looks out of the wall.
  const nose: Span = sign === 1 ? [gap.wall[0] - 0.05, gap.wall[1] - FRAME[1]] : [gap.wall[0] + FRAME[1], gap.wall[1] + 0.05];
  solid.bar({ ...blockAt(gap, [from - 0.06, to + 0.06], [sill - 0.02, sill + 0.022], nose), paint: { material: 'wood_oak' }, bevel: 0.012, along: through === 2 ? 0 : 2 });
}

/** A plain door that stays shut: glazed towards the street, boarded elsewhere. */
export function buildDoor(shell: Shell, gap: Gap, paint: Paint, isOurs: boolean, hasLeaf: boolean): void {
  const { solid } = shell;
  const [from, to] = gap.span;
  const isGlazed = gap.sides.some((side) => side === 'street' || side === 'side_street');
  const isOuter = gap.sides.some(isOutside);
  const lining = isOurs ? TRIM : paint;
  buildReveal(solid, gap, gap.wall, lining, { material: 'stone', ink: 'sand' });
  if (isOuter) buildBead(solid, gap, lining);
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

/** The row of houses on our side of Lantern Street, from left to right. */
const FRONTS: { x: Span; top: number; ink: Ink; room?: RoomId; windows: number[] }[] = [
  { x: [-8, -0.5], top: 6.5, ink: 'sand', windows: [-6.4, -4.2, -2] },
  { x: [-0.5, 8.25], top: 6.9, ink: 'paper', room: 'shop', windows: [1.3, 3.9, 6.5] },
  { x: [8.25, 14.75], top: 6.4, ink: 'blush', room: 'tailor', windows: [9.9, 13.1] },
  { x: [14.75, 21.5], top: 7.3, ink: 'butter', room: 'corner', windows: [16.4, 18.1, 19.8] },
];
const STREET_SIDE = 0.5;

export function buildFronts(shell: Shell, house: House, gaps: readonly Gap[]): void {
  const { solid } = shell;
  const near = (y: number) => 0.4 + 0.6 * besides(y, 1.2);
  const ours: Paint = { material: house.front.material, ink: house.front.ink };
  const theirs: Paint = { material: house.front.material, ink: 'cocoa' };
  for (const { x, top, ink, room, windows } of FRONTS) {
    const wall: Paint = { material: 'plaster', ink };
    const inFront = gaps.filter((gap) => gap.through === 2 && gap.wall[1] === STREET_SIDE && gap.span[0] >= x[0] && gap.span[1] <= x[1]);
    const upper = windows.map((middle) => ({ x: [middle - 0.48, middle + 0.48] as Span, y: [4.35, 5.85] as Span }));
    solid.face({
      axis: 2, sign: 1, at: STREET_SIDE, x, y: [0, top], paint: wall, cuts: { y: [0.1, 0.3, 0.7, 1.5, CEILING] }, shade: (_x, y) => near(y) * (0.6 + 0.4 * besides(top - y)),
      holes: [...upper, ...inFront.map(holeOf).map(({ along, y }) => ({ x: along, y }))],
    });
    for (const hole of upper) buildUpperWindow(solid, hole.x, hole.y);
    // Cornice, gutter and the roof above.
    solid.bar({ x, y: [top - 0.02, top + 0.2], z: [0.4, 0.74], paint: { material: 'plaster', ink: 'milk' }, bevel: 0.05 });
    solid.panel({ at: [x[0], top + 0.2, 0.66], u: [1, 0, 0], v: [0, 0.46, -0.888], size: [x[1] - x[0], 5], paint: { material: 'roof_tile' } });
    if (room) buildShopfront(shell, inFront, room === 'shop' || house.owned(room) ? ours : theirs);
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

/** Painted woodwork around the windows and doors of a shop: posts, a board for the name, a base under the window. */
function buildShopfront(shell: Shell, gaps: readonly Gap[], paint: Paint): void {
  if (gaps.length === 0) return;
  const { solid } = shell;
  const from = Math.min(...gaps.map(({ span }) => span[0]));
  const to = Math.max(...gaps.map(({ span }) => span[1]));
  const z = (proud: number): Span => [STREET_SIDE - 0.01, STREET_SIDE + proud];
  const bar = (x: Span, y: Span, proud: number, bevel = 0.012) => solid.bar({ x, y, z: z(proud), paint, bevel, shade: (_x, up) => 0.5 + 0.5 * Math.min(1, up / 0.6) });

  for (const side of [from - 0.42, to + 0.12]) {
    bar([side, side + 0.3], [0, 2.74], 0.09, 0.02);
    bar([side - 0.03, side + 0.33], [0, 0.24], 0.13, 0.02);
    bar([side - 0.03, side + 0.33], [2.62, 2.74], 0.14, 0.02);
  }
  bar([from - 0.42, to + 0.42], [2.74, 3.2], 0.11, 0.012);
  bar([from - 0.5, to + 0.5], [3.2, 3.29], 0.26, 0.03);
  bar([from - 0.42, to + 0.42], [2.71, 2.75], 0.15, 0.012);
  for (const { span, opening } of gaps) {
    if (opening.top < 2.6) bar([span[0], span[1]], [opening.top, 2.72], 0.05);
    if (opening.sill === 0) continue;
    bar([span[0] - 0.12, span[1] + 0.12], [0, 0.14], 0.08, 0.015);
    // The sill is one board from the frame to the street, a little higher than the edge of the wall under it.
    solid.bar({
      x: [span[0] - 0.12, span[1] + 0.12], y: [opening.sill - 0.07, opening.sill + 0.014], z: [STREET_SIDE - FRAME[0] - 0.01, STREET_SIDE + 0.1], paint, bevel: 0.018,
    });
    const panels = Math.round((span[1] - span[0]) / 1.4);
    const wide = (span[1] - span[0]) / panels;
    for (let i = 0; i < panels; i++) bar([span[0] + i * wide + 0.06, span[0] + (i + 1) * wide - 0.06], [0.19, opening.sill - 0.11], 0.035);
  }
  // Between window and door, if the shop has both.
  const [first, second] = gaps.toSorted((a, b) => a.span[0] - b.span[0]);
  if (first && second) bar([first.span[1] + 0.12, second.span[0] - 0.12], [0, 2.74], 0.06, 0.015);
}
