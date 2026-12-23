/** Roofs with what stands on them: dormers, chimneys, steps of a gable, gutters and the pipes that lead down from them. */
import type { TownHouse } from '../../data/types';
import { buildRun, buildWindow, dice, type Site } from './parts';
import type { Paint, Point, Range } from './writer';
import { nth } from './nth';

const DEPTH = 8;
/** The eaves stick out over the wall. */
const OVER = 0.3;
const lerp = (from: number, to: number, share: number) => from + (to - from) * share;

export function buildRoof(site: Site, house: TownHouse): void {
  const { w, dirt } = site;
  const { x, roof, depth = DEPTH } = house;
  const top = site.ground + house.top;
  const { style, rise, material, ink } = roof;
  const cover: Paint = { material, ink, second: 'moss', worn: (a, y) => dirt * (0.1 + 0.45 * Math.max(0, dice(Math.round(a * 1.1) + Math.round(y * 2.3) * 7) - 0.45)), open: 1 };
  if (style === 'eaves') buildEaves(site, x, top, rise, depth, cover);
  else if (style === 'mansard') buildMansard(site, x, top, rise, depth, cover);
  else if (style === 'gable' || style === 'steps') buildGable(site, x, top, rise, depth, cover, style === 'steps');
  else w.shape([[x[0], top, 0], [x[1], top, 0], [x[1], top, -depth], [x[0], top, -depth]], cover);

  /** Height of the roof above a place behind the front. */
  const heightAt = (d: number) => (style === 'mansard' ? mansardAt(top, rise, d) : top + ((OVER - d) / (OVER + depth / 2)) * rise);
  for (const { at, behind, ink: curtain, lit } of roof.dormers ?? []) buildDormer(site, at, heightAt, behind, curtain, lit, cover, style === 'mansard' ? -0.05 : -0.55);
  for (const { at, back, pots, aerial } of roof.chimneys ?? []) buildChimney(site, at, -back, heightAt(-depth / 2) + 0.55 + 0.25 * dice(at), heightAt(-back) - 0.9, pots, aerial);
}

function buildEaves(site: Site, x: Range, top: number, rise: number, depth: number, cover: Paint): void {
  const { w } = site;
  const [low, high]: [Point, Point] = [[0, top + 0.02, OVER], [0, top + rise, -depth / 2]];
  const slope = Math.hypot(high[1] - low[1], high[2] - low[2]);
  // Old rafters give way a little between the walls.
  const sag = (a: number, share: number) => -0.09 * Math.sin((Math.PI * (a - x[0])) / (x[1] - x[0])) * (0.3 + 0.7 * share);
  const columns = 7;
  w.surface(columns, 5, (i, j) => {
    const [a, share] = [lerp(x[0], x[1], i / (columns - 1)), j / 4];
    return [a, lerp(low[1], high[1], share) + sag(a, share), lerp(low[2], high[2], share)];
  }, cover, { uv: ([a], _i, j) => [a, (j / 4) * slope] });
  // Behind the ridge nobody looks, but between two chimneys the sky must not come up from below.
  w.shape([[x[1], top + rise, -depth / 2], [x[0], top + rise, -depth / 2], [x[0], top + rise * 0.4, -depth], [x[1], top + rise * 0.4, -depth]], cover);
  tileEnds(site, x, (a) => top + 0.02 + sag(a, 0), OVER, cover);
  const ridge = Array.from({ length: columns }, (_, i): Point => {
    const a = lerp(x[0] - 0.02, x[1] + 0.02, i / (columns - 1));
    return [a, top + rise + 0.01 + sag(a, 1), -depth / 2];
  });
  w.tube(ridge, 0.11, 6, { ...cover, material: 'stone', open: 1 });
  buildFlanks(site, x, [[OVER * 0.2, top], [-depth / 2, top + rise], [-depth, top + rise * 0.4]], depth);
}

/** The lowest row of tiles shows its round ends. */
function tileEnds({ w }: Site, x: Range, heightAt: (a: number) => number, d: number, cover: Paint): void {
  if (cover.material !== 'roof_tile') {
    w.surface(2, 2, (i, j) => [nth(x, i), heightAt(nth(x, i)) - 0.03 * (1 - j), d + 0.002], { ...cover, open: 0.8 }, { normal: () => [0, 0, 1] });
    return;
  }
  const count = Math.round((x[1] - x[0]) / 0.2);
  for (let i = 0; i < count; i++) {
    const [a0, a1] = [lerp(x[0], x[1], i / count), lerp(x[0], x[1], (i + 1) / count)];
    const middle = (a0 + a1) / 2;
    const y = heightAt(middle);
    const own: Paint = { ...cover, material: 'stone', worn: 0.15 * dice(a0 * 9), open: 0.85 };
    w.shape([[a0, y - 0.035, d + 0.02], [a1, y - 0.035, d + 0.02], [lerp(a0, a1, 0.8), y + 0.03, d + 0.02], [lerp(a0, a1, 0.2), y + 0.03, d + 0.02]], own, { normals: [[-0.6, 0, 0.8], [0.6, 0, 0.8], [0.4, 0.5, 0.77], [-0.4, 0.5, 0.77]] });
    w.shape([[lerp(a0, a1, 0.2), y + 0.03, d + 0.02], [lerp(a0, a1, 0.8), y + 0.03, d + 0.02], [lerp(a0, a1, 0.7), y + 0.06, d - 0.1], [lerp(a0, a1, 0.3), y + 0.06, d - 0.1]], own);
  }
}

/** The side walls: under a roof whose outline is given by depth and height, from the front to the back. */
function buildFlanks(site: Site, x: Range, outline: readonly (readonly [d: number, y: number])[], depth: number): void {
  const { w, wall, ground, sides } = site;
  const paint: Paint = { ...wall, open: (_a, y) => 0.6 + 0.4 * Math.min(1, Math.max(0, (y - ground) / 1.5)), grain: 'd' };
  const upper = [...outline].filter(([d]) => d <= 0.1);
  for (let i = 0; i < upper.length - 1; i++) {
    const [[d0, y0], [d1, y1]] = [nth(upper, i), nth(upper, i + 1)];
    const [f, b] = [Math.min(0, d0), Math.max(-depth, d1)];
    for (const [a, side] of [[x[0], 0], [x[1], 1]] as const) {
      const floor = sides[side];
      if (Math.max(y0, y1) <= floor) continue;
      // Where the slope of the roof comes down below that height, the wall ends in a point.
      const at = lerp(f, b, (floor - y0) / (y1 - y0));
      const draw = (corners: Point[]) => w.shape(side === 1 ? corners : corners.toReversed(), paint);
      if (y0 < floor) draw([[a, floor, at], [a, floor, b], [a, y1, b]]);
      else if (y1 < floor) draw([[a, floor, f], [a, floor, at], [a, y0, f]]);
      else {
        // The damp stays at the foot.
        const damp = ground + 0.9;
        const from = floor < ground && Math.min(y0, y1) > damp ? damp : floor;
        if (from > floor) draw([[a, floor, f], [a, floor, b], [a, from, b], [a, from, f]]);
        draw([[a, from, f], [a, from, b], [a, y1, b], [a, y0, f]]);
      }
    }
  }
}

function buildGable(site: Site, x: Range, top: number, rise: number, depth: number, cover: Paint, isStepped: boolean): void {
  const { w, dirt } = site;
  const middle = (x[0] + x[1]) / 2;
  const half = (x[1] - x[0]) / 2;
  const front = isStepped ? -0.3 : 0.22;
  const slope = Math.hypot(half, rise);
  const over = isStepped ? 0 : 0.2;
  for (const side of [-1, 1] as const) {
    const eave = middle + side * (half + over);
    const low = top - (over * rise) / half;
    w.surface(2, 5, (i, j) => {
      const share = j / 4;
      const d = side === 1 ? (i === 0 ? front : -depth) : i === 0 ? -depth : front;
      return [lerp(eave, middle, share), lerp(low, top + rise, share), d];
    }, { ...cover, grain: 'd' }, { uv: ([, , d], _i, j) => [d, (j / 4) * slope] });
    if (isStepped) continue;
    // Boards along the edge of the roof.
    const board: Paint = { material: 'wood_paint_milk', ink: site.trim, second: 'sand', worn: dirt * 0.16 };
    const edge = (a: number, y: number, drop: number, d: number): Point => [a, y - drop, d];
    const face: Point[] = [edge(eave, low, 0.2, front), edge(middle, top + rise, 0.2, front), edge(middle, top + rise, -0.03, front), edge(eave, low, -0.03, front)];
    w.shape(side === -1 ? face : face.toReversed(), board);
    const under: Point[] = [edge(eave, low, 0.2, front), edge(eave, low, 0.2, front - 0.22), edge(middle, top + rise, 0.2, front - 0.22), edge(middle, top + rise, 0.2, front)];
    w.shape(side === -1 ? under : under.toReversed(), { ...board, open: 0.5 });
  }
  if (isStepped) buildSteps(site, x, top, rise);
  buildFlanks(site, x, [[0, top], [-depth, top]], depth);
  w.shape([[x[1], top, -depth], [x[0], top, -depth], [middle, top + rise, -depth]], site.wall);
}

/** The outline of the wall above the eaves: [half its width, height] from the lowest step to the highest. */
export function stepsOf(width: number, rise: number): [half: number, from: number, to: number][] {
  const count = 5;
  const high = (rise + 0.45) / count;
  return Array.from({ length: count }, (_, i) => [(width / 2) * (1 - (i * 0.86) / count), i * high, (i + 1) * high]);
}

function buildSteps(site: Site, x: Range, top: number, rise: number): void {
  const { w, dirt } = site;
  const middle = (x[0] + x[1]) / 2;
  const back = -0.3;
  const stone: Paint = { material: 'stone', ink: site.stone, second: 'soot', worn: dirt * 0.4 };
  for (const [half, from, to] of stepsOf(x[1] - x[0], rise)) {
    const [low, high] = [top + from, top + to];
    for (const side of [-1, 1] as const) {
      const a = middle + side * half;
      const flank: Point[] = [[a, low, 0], [a, low, back], [a, high, back], [a, high, 0]];
      w.shape(side === 1 ? flank : flank.toReversed(), site.wall);
    }
    w.box([middle - half - 0.04, middle + half + 0.04], [high, high + 0.09], [back - 0.05, 0.05], stone, { chamfer: 0.015, back: true });
  }
}

const STEEP = 0.72;
function mansardAt(top: number, rise: number, d: number): number {
  const back = 0.75;
  return d > -back ? top + ((0.1 - d) / (back + 0.1)) * rise * STEEP : top + rise * STEEP + ((-back - d) / 3.2) * rise * (1 - STEEP);
}

function buildMansard(site: Site, x: Range, top: number, rise: number, depth: number, cover: Paint): void {
  const { w } = site;
  const knee = top + rise * STEEP;
  const own = { ...cover, worn: site.dirt * 0.12 };
  const steep = Math.hypot(rise * STEEP, 0.85);
  w.surface(5, 4, (i, j) => [lerp(x[0], x[1], i / 4), lerp(top, knee, j / 3), lerp(0.1, -0.75, j / 3)], own, { uv: ([a], _i, j) => [a, (j / 3) * steep] });
  w.surface(5, 2, (i, j) => [lerp(x[0], x[1], i / 4), lerp(knee, top + rise, j), lerp(-0.75, -depth / 2, j)], own, { uv: ([a], _i, j) => [a, steep + j * 3.3] });
  w.profile([[-0.72, knee - 0.06], [-0.6, knee - 0.04], [-0.6, knee + 0.03], [-0.8, knee + 0.05]], x, { material: 'stone', ink: 'steel' });
  buildFlanks(site, x, [[0, top], [-0.75, knee], [-depth / 2, top + rise], [-depth, knee]], depth);
}

function buildDormer(site: Site, at: number, heightAt: (d: number) => number, behind: 'dark' | string, ink: Parameters<typeof buildWindow>[1]['ink'], lit: Range | undefined, cover: Paint, front: number): void {
  const { w } = site;
  const [half, high] = [0.6, 1.2];
  const low = heightAt(front) - 0.05;
  const top = low + high;
  /** How far behind the front the roof has reached this height. */
  const reach = (y: number): number => {
    let d = front;
    while (heightAt(d) < y && d > -6) d -= 0.05;
    return d;
  };
  const wood: Paint = { material: 'wood_paint_milk', ink: site.trim, second: 'sand', worn: site.dirt * 0.16 };
  const cheek: Paint = { ...cover, material: 'roof_slate', ink: 'steel' };
  w.turned([0, 0, front], [0, 0, 0], () => {
    const opening = { a: [at - 0.38, at + 0.38] as const, y: [low + 0.2, top - 0.08] as const };
    w.sheet([at - half, at + half], [low, top], 0, wood, { holes: [opening] });
    const window = { at, y: 0.2, w: 0.76, h: high - 0.28, style: 'cottage', behind, ink, lit } as Parameters<typeof buildWindow>[1];
    buildWindow({ ...site, ground: low, isPlain: true, wall: wood }, { ...window, head: 'lintel' });
  });
  const back = reach(top);
  for (const side of [-1, 1] as const) {
    const a = at + side * half;
    const corners: Point[] = [[a, low, front], [a, top, back], [a, top, front]];
    w.shape(side === 1 ? corners : corners.toReversed(), { ...cheek, open: 0.75 });
  }
  const ridge = top + 0.5;
  const [ahead, behindRidge] = [front + 0.14, reach(ridge)];
  for (const side of [-1, 1] as const) {
    const eave = at + side * (half + 0.12);
    const corners: Point[] = [[eave, top - 0.05, ahead], [eave, top - 0.05, reach(top - 0.05)], [at, ridge, behindRidge], [at, ridge, ahead]];
    w.shape(side === 1 ? corners : corners.toReversed(), { ...cover, grain: 'd' });
    const edge: Point[] = [[eave, top - 0.13, ahead], [at, ridge - 0.1, ahead], [at, ridge + 0.02, ahead], [eave, top - 0.03, ahead]];
    w.shape(side === -1 ? edge : edge.toReversed(), wood);
  }
  w.shape([[at - half, top, front + 0.01], [at + half, top, front + 0.01], [at, ridge - 0.06, front + 0.01]], { ...wood, open: 0.7 });
}

export function buildChimney({ w, dirt }: Site, at: number, d: number, top: number, foot: number, pots: number, aerial = false): void {
  const wide = 0.34 + 0.27 * pots;
  const brick: Paint = { material: 'brick', ink: 'clay', second: 'soot', worn: (_a, y) => dirt * 0.35 + 0.5 * Math.max(0, 1 - (top - y) / 0.6) };
  const body: Range = [d - 0.28, d + 0.28];
  w.box([at - wide / 2, at + wide / 2], [foot, top], body, brick, { back: true, bottom: false, top: false });
  w.box([at - wide / 2 - 0.05, at + wide / 2 + 0.05], [top - 0.24, top - 0.13], [body[0] - 0.05, body[1] + 0.05], brick, { back: true });
  w.box([at - wide / 2 - 0.07, at + wide / 2 + 0.07], [top, top + 0.07], [body[0] - 0.07, body[1] + 0.07], { material: 'stone', ink: 'steel' }, { back: true });
  for (let i = 0; i < pots; i++) {
    const a = at + (i - (pots - 1) / 2) * 0.27;
    const high = 0.3 + 0.12 * dice(a * 3);
    w.tube([[a, top + 0.05, d], [a, top + high, d], [a, top + high + 0.03, d], [a, top + high + 0.06, d]], [0.1, 0.082, 0.105, 0.105], 8, { material: 'stone', ink: i % 2 === 0 ? 'clay' : 'sand', second: 'soot', worn: (_a, y) => 0.5 * Math.max(0, (y - top - 0.1) / high) }, true);
  }
  if (!aerial) return;
  const mast = top + 1.5;
  const steel: Paint = { material: 'steel_dark' };
  w.tube([[at + wide / 2, top - 0.4, d], [at + wide / 2, mast, d]], 0.014, 4, steel);
  w.tube([[at + wide / 2 - 0.5, mast - 0.05, d], [at + wide / 2 + 0.4, mast - 0.05, d]], 0.011, 4, steel);
  for (const [shift, long] of [[-0.45, 0.34], [-0.2, 0.3], [0.05, 0.27], [0.3, 0.22]] as const) w.tube([[at + wide / 2 + shift, mast - 0.05, d - long], [at + wide / 2 + shift, mast - 0.05, d + long]], 0.009, 3, steel);
}

/** What closes the wall under the roof. */
export function buildEdge(site: Site, { x, edge, pipes = [] }: TownHouse, top: number): void {
  const { w, dirt, ground } = site;
  const line: Paint = { material: 'plaster', ink: site.trim, second: 'soot', worn: dirt * 0.3, open: (_a, y, d) => (d < 0.04 ? 0.6 : y < top - 0.2 ? 0.8 : 1) };
  const wide: Range = [x[0], x[1]];
  if (edge === 'cornice') {
    w.profile([[0, top - 0.42], [0.05, top - 0.4], [0.05, top - 0.3], [0.1, top - 0.26], [0.13, top - 0.2], [0.2, top - 0.17], [0.27, top - 0.12], [0.29, top - 0.04], [0.29, top + 0.02], [0, top + 0.1]], wide, line);
    const count = Math.round((x[1] - x[0]) / 0.42);
    for (let i = 0; i < count; i++) {
      const at = lerp(x[0], x[1], (i + 0.5) / count);
      w.box([at - 0.06, at + 0.06], [top - 0.29, top - 0.17], [0.05, 0.19], { ...line, open: 0.9 }, { top: false });
    }
  } else if (edge === 'parapet') {
    w.profile([[0, top - 0.75], [0.06, top - 0.72], [0.1, top - 0.64], [0.2, top - 0.6], [0.22, top - 0.52], [0.04, top - 0.46], [0.04, top - 0.03]], wide, { ...line, material: 'stone' });
    w.box([x[0] - 0.02, x[1] + 0.02], [top - 0.03, top + 0.1], [-0.35, 0.1], { ...line, material: 'stone', open: 1 }, { chamfer: 0.02, back: true });
  } else if (edge === 'gutter') {
    w.box(wide, [top - 0.2, top], [0, 0.04], { material: 'wood_paint_milk', ink: site.trim, second: 'sand', worn: dirt * 0.2, open: 0.7 }, { top: false });
    const iron: Paint = { material: 'steel_dark', second: 'clay', worn: dirt * 0.4 };
    w.profile([[0.2, top - 0.02], [0.21, top - 0.09], [0.27, top - 0.13], [0.34, top - 0.11], [0.38, top - 0.05], [0.38, top + 0.0], [0.36, top + 0.0]], wide, iron, { round: true });
  } else w.box(wide, [top - 0.16, top], [0, 0.05], { material: 'wood_paint_milk', ink: site.trim, second: 'sand', worn: dirt * 0.2 }, { top: false });
  for (const at of pipes) {
    const iron: Paint = { material: 'wood_paint_milk', ink: 'bottle', second: 'clay', worn: (_a, y) => dirt * (y < ground + 0.6 ? 0.55 : 0.1) };
    const start = edge === 'cornice' || edge === 'parapet' ? top - 0.8 : top - 0.12;
    const mouth = edge === 'gutter' ? 0.29 : 0.09;
    w.tube([[at, start, mouth], [at, start - 0.12, mouth], [at, start - 0.42, 0.085], [at, ground + 0.32, 0.085], [at, ground + 0.16, 0.12], [at, ground + 0.1, 0.24]], 0.042, 7, iron);
    if (edge !== 'gutter') w.box([at - 0.13, at + 0.13], [start - 0.05, start + 0.18], [0, 0.18], iron, { chamfer: 0.02 });
    for (let y = ground + 0.9; y < start - 0.5; y += 1.7) {
      w.box([at - 0.075, at + 0.075], [y, y + 0.05], [0, 0.135], { material: 'steel_dark', second: 'clay', worn: 0.4 });
      if (dirt > 0.3) for (const side of [-0.06, 0.06]) buildRun(w, [at + side, y, 0.003], 0.07 + 0.05 * dirt, (0.35 + 0.7 * dice(at + y + side)) * dirt * 1.4, site.wall, 'clay', dirt);
    }
  }
}
