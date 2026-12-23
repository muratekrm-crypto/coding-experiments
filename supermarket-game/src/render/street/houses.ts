/** Puts one house together from its record in data/specs/street.json. */
import type { Ink, TownHouse, TownShop } from '../../data/types';
import { ACROSS, CREST, levelAt, ROWS } from './lie';
import { buildDoor, buildShop, buildWindow, dice, doorOpening, openingOf, shopOpening, type LitPane, type Opening, type Site } from './parts';
import { paintOf } from './paints';
import { buildEdge, buildRoof, stepsOf } from './roofs';
import type { Paint, Point, Range, Stamp, Writer } from './writer';
import { nth } from './nth';

export interface HouseOptions {
  isAwake: boolean;
  /** Collects the windows somebody lights in the evening. */
  lit: LitPane[];
  /** Shapes of the pack `street`, for afar in a simpler version. */
  stampOf: (shape: string, isFar: boolean) => Stamp;
}

/** The board of a shop comes forward by five centimetres from its lower to its upper edge. */
const FASCIA_LEAN = 0.05 * (180 / Math.PI);
const BRICKY = new Set(['brick', 'ashlar', 'clapboard']);
const share = (value: number) => Math.min(1, Math.max(0, value));

export function groundOf({ row, x, ground = 0 }: TownHouse): number {
  return ground + (row === 'far' || row === 'near' ? levelAt((x[0] + x[1]) / 2) : 0);
}

export function buildHouse(w: Writer, house: TownHouse, { isAwake, lit, stampOf }: HouseOptions): void {
  const { row, before = 0, base, windows, doors = [], gaps = [], shop, x } = house;
  const frame = ROWS[row];
  const ground = groundOf(house);
  const top = ground + house.top;
  const isPlain = BRICKY.has(house.wall);
  const dirt = isAwake ? house.dirt * 0.25 : house.dirt;
  w.isCoarse = isRemote(house);

  w.on({ ...frame, at: [0, 1, 2].map((i) => nth(frame.at, i) + nth(frame.d, i) * before) as unknown as Point }, () => {
    const holes: Opening[] = [
      ...windows.map((window) => openingOf(window, ground)),
      ...doors.map((door) => doorOpening(door, ground)),
      ...gaps.map(([at, wide, high]): Opening => ({ a: [at - wide / 2, at + wide / 2], y: [ground, ground + high] })),
      ...(shop ? [shopOpening(shop, ground)] : []),
    ];
    const seed = x[0] * 1.7 + 3;
    const stains = stainsOf(holes, ground, top, dirt, seed);
    // Moss likes the side that the sun never sees.
    const isShady = !isAcross(house);
    const damp = (y: number, dry: Ink): Ink => (isShady && y < ground + 0.8 ? 'moss' : dry);
    const wall: Paint = {
      material: house.wall, ink: house.ink, second: (_a, y) => damp(y, isPlain ? 'soot' : 'cocoa'), worn: stains,
      open: (_a, y) => Math.min(0.6 + 0.4 * share((y - ground) / 0.9), 0.62 + 0.38 * share((top - y) / 0.7)),
      grain: 'a',
    };
    const site: Site = { w, ground, wall, trim: house.trim, sides: [ground + (house.sides?.[0] || -1), ground + (house.sides?.[1] || -1)], stone: isPlain ? house.corners ?? base.ink : house.corners ?? 'oat', isPlain, dirt, isAwake, lit };

    const isGable = house.roof.style === 'gable' || house.roof.style === 'steps';
    const inGable = holes.filter(({ y }) => isGable && y[1] > top);
    const low = holes.filter((hole) => !inGable.includes(hole));
    const patches = isAwake ? [] : (house.patches ?? []).map(([at, y, size]) => ({ at, y: ground + y, size }));
    w.sheet(x, [ground - 0.8, top], 0, wall, { holes: [...low, ...patches.map(patchOpening)], cuts: cutsOf(low, x, ground, top) });
    if (isGable) buildGableWall(site, house, top, inGable);
    buildBase(site, house, low.filter(({ y }) => y[0] < ground + base.h), isShady);
    if (house.corners) buildCorners(site, house, top);
    for (const y of house.bands ?? []) w.profile([[0, ground + y], [0.05, ground + y + 0.02], [0.06, ground + y + 0.07], [0.11, ground + y + 0.1], [0.11, ground + y + 0.15], [0, ground + y + 0.2]], x, { material: isPlain ? 'stone' : 'plaster', ink: house.corners ?? house.trim, second: 'soot', worn: dirt * 0.35 });
    for (const patch of patches) buildPatch(site, patch);

    for (const window of windows) buildWindow(site, window);
    for (const door of doors) buildDoor(site, door);
    if (shop) {
      buildShop(site, shop);
      if (shop.sign) buildSign(site, shop, stampOf(shop.sign, isRemote(house)), paintOf(shop.sign));
    }
    buildEdge(site, house, top);
    buildRoof(site, house);
    for (const { shape, at, y, out = 0, turn = 0, size, inks } of house.fixed ?? []) w.stamp(stampOf(shape, isRemote(house)), [at, ground + y, out], { turn: [0, turn, 0], size, inks: paintOf(shape, inks) });
  });
}

/** The name on the board over the window, in its middle and leaning like the board. */
function buildSign({ w, ground }: Site, { x, top, fascia, signSize = 1 }: TownShop, stamp: Stamp, inks: (Ink | null)[]): void {
  const heights = Array.from(stamp.position).filter((_, i) => i % 3 === 1);
  const middle = ((Math.min(...heights) + Math.max(...heights)) / 2) * signSize;
  w.stamp(stamp, [(x[0] + x[1]) / 2, ground + top + fascia / 2 - 0.035 - middle, 0.077], { turn: [FASCIA_LEAN / (fascia - 0.13), 0, 0], size: signSize, inks });
}

/** Nobody comes near these: the street goes on, but people do not. */
const isRemote = ({ row, x }: TownHouse): boolean => row === 'end' || ((row === 'far' || row === 'near') && (x[1] <= CREST || x[0] > 30));

/** Whether the sun of the far fronts lights it. */
export const isAcross = ({ row }: TownHouse): boolean => ACROSS.has(row);

/** Rain runs down below the ends of every sill, the foot of a wall is damp, and soot sits under the eaves. */
function stainsOf(holes: readonly Opening[], ground: number, top: number, dirt: number, seed: number): (a: number, y: number) => number {
  return (a, y) => {
    let much = 0.1 + 0.12 * dice(Math.round(a * 1.6) * 3.7 + Math.round(y * 1.2) * 1.9 + seed);
    much += 0.5 * share(1 - (y - ground) / 0.8) + 0.22 * share(1 - (top - y) / 1.1);
    for (const hole of holes) {
      const below = hole.y[0] - 0.08 - y;
      if (below < -0.05 || below > 1.6 || hole.y[0] < ground + 0.3) continue;
      const away = Math.min(Math.abs(a - hole.a[0]), Math.abs(a - hole.a[1]));
      if (a < hole.a[0] - 0.3 || a > hole.a[1] + 0.3) continue;
      much += (away < 0.12 ? 0.42 : 0.14) * share(1 - below / (0.8 + 0.8 * dice(hole.a[0] * 5 + (a > hole.a[0] + 0.2 ? 1 : 0))));
    }
    return Math.min(0.75, much) * dirt;
  };
}

function cutsOf(holes: readonly Opening[], x: Range, ground: number, top: number): { a: number[]; y: number[] } {
  const a = holes.flatMap((hole) => (hole.a[1] - hole.a[0] < 3 ? [hole.a[0] - 0.14, hole.a[1] + 0.14] : []));
  for (let at = x[0] + 1.1; at < x[1] - 0.6; at += 2.6) a.push(at);
  const y = [ground, ground + 0.35, ground + 0.9, top - 0.4, top - 1.1, ...holes.flatMap((hole) => (hole.y[0] > ground + 0.3 ? [hole.y[0] - 0.4, hole.y[0] - 1] : []))];
  // Two loops closer together than a hand say the same.
  const fixed = [...x, ...holes.flatMap((hole) => hole.a)];
  const rare = (places: number[], keep: number[]) => places.toSorted((p, q) => p - q).filter((place, i, all) => (i === 0 || place - nth(all, i - 1) > 0.16) && !keep.some((one) => Math.abs(one - place) < 0.07));
  return { a: rare(a, fixed), y: rare(y, holes.flatMap((hole) => hole.y)) };
}

/** The wall between the slopes of a roof whose end looks to the street. */
function buildGableWall({ w, wall }: Site, { x, roof }: TownHouse, top: number, holes: readonly Opening[]): void {
  const middle = (x[0] + x[1]) / 2;
  const half = (x[1] - x[0]) / 2;
  if (roof.style === 'steps') {
    for (const [wide, from, to] of stepsOf(x[1] - x[0], roof.rise)) {
      const y: Range = [top + from, top + to];
      w.sheet([middle - wide, middle + wide], y, 0, wall, { holes: holes.map((hole) => ({ a: hole.a, y: [Math.max(y[0], hole.y[0]), Math.min(y[1], hole.y[1])] as const })).filter((hole) => hole.y[1] > hole.y[0]) });
    }
    return;
  }
  const at = (y: number): Range => {
    const wide = half * (1 - (y - top) / roof.rise);
    return [middle - wide, middle + wide];
  };
  const hole = holes[0];
  const levels = hole ? [top, hole.y[0], hole.y[1], top + roof.rise] : [top, top + roof.rise];
  for (let i = 0; i < levels.length - 1; i++) {
    const [low, high] = [nth(levels, i), nth(levels, i + 1)];
    if (high - low < 1e-3) continue;
    const [l, h] = [at(low), at(high)];
    if (hole && i === 1) {
      w.shape([[l[0], low, 0], [hole.a[0], low, 0], [hole.a[0], high, 0], [h[0], high, 0]], wall);
      w.shape([[hole.a[1], low, 0], [l[1], low, 0], [h[1], high, 0], [hole.a[1], high, 0]], wall);
    } else if (h[1] - h[0] < 1e-3) w.shape([[l[0], low, 0], [l[1], low, 0], [middle, high, 0]], wall);
    else w.shape([[l[0], low, 0], [l[1], low, 0], [h[1], high, 0], [h[0], high, 0]], wall);
  }
}

/** The foot of the wall, a hand thicker, with a slope on top that leads the rain away. */
function buildBase({ w, ground, dirt }: Site, { x, base }: TownHouse, gaps: readonly Opening[], isShady: boolean): void {
  const stops = gaps.map(({ a }) => [a[0] - 0.02, a[1] + 0.02] as const).toSorted((p, q) => p[0] - q[0]);
  const top = ground + base.h;
  const paint: Paint = { material: 'stone', ink: base.ink, second: (_a, y) => (isShady && y < ground + 0.2 ? 'moss' : 'soot'), worn: (_a, y) => dirt * (y < ground + 0.14 ? 0.85 : 0.25), open: (_a, y) => 0.6 + 0.4 * share((y - ground) / 0.4) };
  let at = x[0];
  for (const [from, to] of [...stops, [x[1], x[1]] as const]) {
    if (from - at > 0.05) {
      w.sheet([at, from], [ground - 0.8, top - 0.05], 0.05, paint, { cuts: { y: [ground, ground + 0.12] } });
      w.shape([[at, top - 0.05, 0.05], [from, top - 0.05, 0.05], [from, top, 0], [at, top, 0]], paint);
      for (const [a, side] of [[at, -1], [from, 1]] as const) {
        const end: Point[] = [[a, ground - 0.8, 0.05], [a, ground - 0.8, 0], [a, top - 0.05, 0], [a, top - 0.05, 0.05]];
        w.shape(side === 1 ? end : end.toReversed(), paint);
      }
    }
    at = Math.max(at, to);
  }
}

/** Blocks at the corners, long and short by turns. */
function buildCorners({ w, ground, dirt }: Site, { x, base, corners }: TownHouse, top: number): void {
  const paint: Paint = { material: 'stone', ink: corners, second: 'soot', worn: dirt * 0.3 };
  const high = 0.34;
  const count = Math.floor((top - 0.5 - ground - base.h) / high);
  for (let i = 0; i < count; i++) {
    const y: Range = [ground + base.h + i * high + 0.012, ground + base.h + (i + 1) * high - 0.012];
    const long = i % 2 === 0 ? 0.46 : 0.28;
    w.box([x[0], x[0] + long], y, [0, 0.03], paint);
    w.box([x[1] - long, x[1]], y, [0, 0.03], paint);
  }
}

interface Patch {
  at: number;
  y: number;
  size: number;
}

/** The part of the wall that is built anew around a hole in the plaster. */
export const patchOpening = ({ at, y, size }: Patch): Opening => ({ a: [at - size * 1.15, at + size * 1.15], y: [y - size * 0.95, y + size * 0.95] });

/**
 * Where the plaster has come down one sees the bricks under it. It broke in two coats: first the painted one, then the rough
 * one below. Their edges crumble, and the upper one throws its shade on the bricks.
 */
function buildPatch({ w, wall, dirt }: Site, { at, y, size }: Patch): void {
  const count = 28;
  const [one, two] = [dice(at * 13) * 6, dice(at * 29 + y) * 6];
  const rim = (inwards: number) => Array.from({ length: count }, (_, i): readonly [number, number] => {
    const angle = (i / count) * 2 * Math.PI;
    const jag = dice(at * 7 + i * 2.7) - 0.5;
    const far = size * (0.78 + 0.13 * Math.sin(2 * angle + one) + 0.08 * Math.sin(3 * angle + two) + 0.15 * jag) - inwards * (1 + 0.8 * (dice(at + i * 5.3) - 0.5));
    return [at + Math.cos(angle) * far * 1.02, y + Math.sin(angle) * far * 0.84];
  });
  const next = (i: number) => (i + 1) % count;
  const { a: [a0, a1], y: [y0, y1] } = patchOpening({ at, y, size });
  const corners: Point[] = [[a1, y1, 0], [a0, y1, 0], [a0, y0, 0], [a1, y0, 0]];
  const coat = rim(0);
  coat.forEach(([a, h], i) => {
    const quarter = Math.floor((i / count) * 4);
    if (i % (count / 4) === 0) w.shape([[a, h, 0], nth(corners, (quarter + 3) % 4), nth(corners, quarter)], wall);
    const [b, k] = nth(coat, next(i));
    w.shape([[a, h, 0], nth(corners, quarter), [b, k, 0]], wall);
  });
  /** From one outline to a smaller one, which may lie deeper. */
  const ring = (from: readonly (readonly [number, number])[], d: number, to: readonly (readonly [number, number])[], deep: number, paint: Paint) => {
    from.forEach(([a, h], i) => {
      const [[b, k], [c, l], [e, m]] = [nth(from, next(i)), nth(to, next(i)), nth(to, i)];
      w.shape([[a, h, d], [b, k, d], [c, l, deep], [e, m, deep]], paint);
    });
  };
  const shaded = (above: number) => (_a: number, py: number) => (py > y + size * 0.2 ? above : 0.95);
  const fresh: Paint = { material: 'plaster', ink: 'oat', second: 'soot', worn: dirt * 0.3, open: shaded(0.5) };
  const rough: Paint = { ...fresh, ink: 'sand', open: shaded(0.7) };
  const [bevel, inner, foot] = [rim(0.011), rim(0.045 + size * 0.08), rim(0.06 + size * 0.08)];
  ring(coat, 0, bevel, -0.009, fresh);
  ring(bevel, -0.009, inner, -0.011, rough);
  ring(inner, -0.011, foot, -0.03, { ...rough, open: shaded(0.4) });
  const bricks: Paint = { material: 'brick', ink: 'clay', second: 'soot', worn: 0.15 + dirt * 0.3, grain: 'a', open: (_a, py) => 0.98 - 0.5 * share((py - y) / (size * 0.62)) };
  foot.forEach(([a, h], i) => {
    const [b, k] = nth(foot, next(i));
    w.shape([[at, y, -0.03], [a, h, -0.03], [b, k, -0.03]], bricks);
  });
}
