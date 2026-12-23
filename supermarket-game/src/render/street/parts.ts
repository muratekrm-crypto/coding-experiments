/** What fronts are made of: windows with what hangs behind them, doors, shopfronts, sills, planks. */
import type { Ink, TownDoor, TownShop, TownWindow } from '../../data/types';
import type { Span } from '../../shared/grid';
import { fieldAt, inkAt, type Paint, type Point, type Range, type Writer } from './writer';
import { nth } from './nth';

/** A window somebody lights in the evening: which points of the mesh shine then, and when. */
export interface LitPane {
  first: number;
  last: number;
  hours: Span;
}

/** One house while it is built. Heights are those of the world. */
export interface Site {
  w: Writer;
  /** Height of its ground. */
  ground: number;
  wall: Paint;
  trim: Ink;
  /** Height in the world from which its side walls are its own. */
  sides: readonly [number, number];
  /** Masonry around openings, in the colour of its base. */
  stone: Ink;
  /** Whether it has brick or boards instead of plaster. */
  isPlain: boolean;
  /** 0 clean, 1 forgotten for years. */
  dirt: number;
  isAwake: boolean;
  lit: LitPane[];
}

export interface Opening {
  a: Range;
  y: Range;
}

/** How deep panes, frames and doors lie in the wall. */
const PANE = -0.15;
const FRAME: Range = [-0.15, -0.07];
const DOOR = -0.2;
const SOFT = 0.012;

const stone = (ink: Ink, dirt = 0): Paint => ({ material: 'stone', ink, second: 'soot', worn: dirt * 0.3 });
const painted = (ink: Ink, dirt = 0): Paint => ({ material: 'wood_paint_milk', ink, second: 'sand', worn: dirt * 0.13 });
const lerp = (from: number, to: number, share: number) => from + (to - from) * share;
/** Always the same number from 0 to 1 for the same place. */
export const dice = (seed: number) => {
  const value = Math.sin(seed * 78.233 + 4.1) * 43758.5453;
  return value - Math.floor(value);
};

/* ------------------------------------------------------------------ windows */

export function openingOf(window: TownWindow, ground: number): Opening {
  const { at, y, w, h } = window;
  return { a: [at - w / 2, at + w / 2], y: [ground + y, ground + y + h] };
}

export function buildWindow(site: Site, window: TownWindow): void {
  const { w, dirt, isAwake } = site;
  const { a, y } = openingOf(window, site.ground);
  const { head = 'flat', style = 'sash', ink = 'milk', shutters, box, lit } = window;
  const behind = isAwake && (window.behind === 'boards' || window.behind === 'dark') ? 'open' : window.behind;
  if (style === 'round') return buildRound(site, a, y);

  const rise = head === 'arch' ? (a[1] - a[0]) * 0.2 : 0;
  const inside: Paint = { ...site.wall, open: (_a, _y, d) => (d < -0.05 ? 0.5 : 0.9) };
  if (rise > 0) buildArch(site, a, y[1], rise, inside);
  const jamb: Range = [y[0], y[1] - rise];
  w.shape([[a[0], jamb[0], 0], [a[0], jamb[0], PANE], [a[0], jamb[1], PANE], [a[0], jamb[1], 0]], { ...inside, grain: 'y' });
  w.shape([[a[1], jamb[0], PANE], [a[1], jamb[0], 0], [a[1], jamb[1], 0], [a[1], jamb[1], PANE]], { ...inside, grain: 'y' });
  if (rise === 0) w.shape([[a[0], y[1], PANE], [a[1], y[1], PANE], [a[1], y[1], 0], [a[0], y[1], 0]], inside);

  // The sill sticks out and throws the rain off.
  w.box([a[0] - 0.09, a[1] + 0.09], [y[0] - 0.1, y[0]], [PANE, 0.09], stone(site.stone, dirt), { chamfer: 0.018 });
  if (head === 'flat' && !site.isPlain) w.ring([a[0] - 0.13, a[1] + 0.13], [y[0], y[1] + 0.13], { d: [0, 0.022], width: [0.13, 0, 0.13, 0.13], noInner: true }, { material: 'plaster', ink: site.trim, second: 'soot', worn: dirt * 0.2 });
  if (head === 'flat' && site.isPlain) w.box([a[0] - 0.1, a[1] + 0.1], [y[1], y[1] + 0.16], [-0.02, 0.012], painted(site.trim, dirt));
  if (head === 'lintel' || head === 'hood') {
    w.box([a[0] - 0.14, a[1] + 0.14], [y[1], y[1] + 0.22], [0, 0.035], stone(site.stone, dirt), { chamfer: SOFT });
    if (head === 'hood') w.profile([[0.03, y[1] + 0.22], [0.1, y[1] + 0.26], [0.15, y[1] + 0.31], [0.15, y[1] + 0.35], [0, y[1] + 0.4]], [a[0] - 0.2, a[1] + 0.2], stone(site.stone, dirt));
  }

  if (behind === 'bricked') {
    w.sheet(a, y, -0.075, { ...site.wall, open: 0.72 });
    return;
  }
  const first = w.vertices;
  drawBehind(w, a, y, behind, ink, dice(a[0] * 3.1 + y[0]), dirt);
  if (lit) site.lit.push({ first, last: w.vertices, hours: lit });
  buildSash(site, a, y, style, rise);
  if (behind === 'boards') buildBoards(w, a, [y[0] + 0.02, y[1]], 0.02, dice(a[0] + y[0]));
  if (shutters) for (const side of [-1, 1] as const) buildShutter(site, a, y, side, shutters, window.isLoose === true && side === 1);
  if (box) buildBox(site, a, y[0]);
}

/** A flat arch: the wall comes down in its corners, and bricks on edge stand around it. */
export function buildArch(site: Pick<Site, 'w' | 'wall' | 'stone' | 'dirt'>, a: Range, top: number, rise: number, inside: Paint): void {
  const { w } = site;
  const middle = (a[0] + a[1]) / 2;
  const half = (a[1] - a[0]) / 2;
  const radius = (half * half + rise * rise) / (2 * rise);
  const heightAt = (x: number) => top - radius + Math.sqrt(radius * radius - (x - middle) ** 2);
  const steps = 8;
  const crown = 0.22;
  for (let i = 0; i < steps; i++) {
    const [x0, x1] = [lerp(a[0], a[1], i / steps), lerp(a[0], a[1], (i + 1) / steps)];
    const [y0, y1] = [heightAt(x0), heightAt(x1)];
    if (Math.max(top - y0, top - y1) > 0.004) w.shape([[x0, y0, 0], [x1, y1, 0], [x1, top, 0], [x0, top, 0]], { ...site.wall, grain: 'a' });
    w.shape([[x0, y0, PANE], [x1, y1, PANE], [x1, y1, 0], [x0, y0, 0]], inside);
    const out = (x: number, y: number): [number, number] => {
      const [dx, dy] = [(x - middle) / radius, (y - (top - radius)) / radius];
      return [x + dx * crown, y + dy * crown];
    };
    const [o0, o1] = [out(x0, y0), out(x1, y1)];
    const own = { ...stone(site.stone, site.dirt), grain: 'y' } as const;
    w.shape([[x0, y0, 0.025], [x1, y1, 0.025], [...o1, 0.025], [...o0, 0.025]], own);
    w.shape([[...o0, 0.025], [...o1, 0.025], [...o1, 0], [...o0, 0]], own);
    w.shape([[x1, y1, 0.025], [x0, y0, 0.025], [x0, y0, 0], [x1, y1, 0]], own);
  }
}

/** Frame, bars and the rail in the middle of a sliding window. */
function buildSash({ w, trim, dirt }: Site, a: Range, y: Range, style: 'sash' | 'casement' | 'cottage', rise: number): void {
  const paint = painted(trim, dirt);
  const wood = 0.06;
  w.ring(a, y, { d: FRAME, width: [wood, wood + 0.02, wood, wood + rise * 0.8], noOuter: true }, paint);
  const [a0, a1, y0, y1] = [a[0] + wood, a[1] - wood, y[0] + wood + 0.02, y[1] - wood - rise * 0.8];
  const middle = (a0 + a1) / 2;
  const bar = (along: Range, up: Range, front = -0.105) => w.box(along, up, [PANE, front], paint, { ends: up[1] - up[0] > along[1] - along[0], top: up[1] - up[0] < along[1] - along[0], bottom: false });
  const thin = 0.013;
  if (style === 'sash') {
    const rail = lerp(y0, y1, 0.5);
    w.box([a0, a1], [rail - 0.028, rail + 0.028], [PANE, -0.085], paint, { ends: false });
    bar([middle - thin, middle + thin], [y0, rail - 0.028]);
    bar([middle - thin, middle + thin], [rail + 0.028, y1]);
    return;
  }
  w.box([middle - 0.04, middle + 0.04], [y0, y1], [PANE, -0.08], paint, { bottom: false, top: false });
  const rows = style === 'cottage' ? [1 / 3, 2 / 3] : [0.36, 0.7];
  for (const share of rows) {
    const at = lerp(y0, y1, share);
    bar([a0, middle - 0.04], [at - thin, at + thin]);
    bar([middle + 0.04, a1], [at - thin, at + thin]);
  }
}

/** Cloth in folds: flat, but its normals turn to and fro. */
function folds(w: Writer, left: (share: number) => number, right: (share: number) => number, y: Range, d: number, paint: Paint, count: number): void {
  if (w.isCoarse) count = Math.ceil(count / 2);
  const rows = [0, 0.35, 0.7, 1];
  w.surface(count + 1, rows.length, (i, j) => {
    const share = nth(rows, j);
    return [lerp(left(share), right(share), i / count), lerp(y[0], y[1], share), d];
  }, paint, {
    normal: (_point, i) => (i % 2 === 0 ? [0.42, 0, 0.907] : [-0.42, 0, 0.907]),
    uv: ([pa, py]) => [pa, py],
  });
}

/** Glass before a dark room. The wind brings salt, and it stays in the corners and along the lower edge. */
function buildPane(w: Writer, a: Range, y: Range, d: number, dirt: number): void {
  const [wide, high] = [a[1] - a[0], y[1] - y[0]];
  const salt = (pa: number, py: number) => {
    const side = Math.max(0, 1 - Math.min(pa - a[0], a[1] - pa) / (0.24 * wide));
    return dirt * Math.min(0.85, 0.08 + 0.75 * Math.max(0, 1 - (py - y[0]) / (0.45 * high)) + 0.35 * side);
  };
  w.sheet(a, y, d, { material: 'pane', ink: 'navy', second: 'ice', worn: salt }, { cuts: { a: [a[0] + 0.24 * wide, a[1] - 0.24 * wide], y: [y[0] + 0.2 * high, y[0] + 0.5 * high] } });
}

/** Everything one sees behind the glass, on the glass itself: nobody comes close enough to see the difference. */
function drawBehind(w: Writer, a: Range, y: Range, behind: TownWindow['behind'], ink: Ink, chance: number, dirt: number): void {
  const wide = a[1] - a[0];
  const high = y[1] - y[0];
  const cloth: Paint = { material: 'pane_curtain', ink, second: 'cocoa', faded: 0.1 + dirt * 0.25, open: (_a, py) => lerp(0.9, 0.55, (py - y[0]) / high) };
  // Dark rooms are not black: from the floor below the window a little light comes back.
  if (behind === 'dark') return buildPane(w, a, y, PANE, dirt);
  w.sheet(a, y, PANE, { material: 'pane', ink: 'navy', second: 'ink', faded: (_a, py) => 0.35 + 0.5 * ((py - y[0]) / high) });
  const front = PANE + 0.006;
  const at = (share: number) => a[0] + wide * share;
  switch (behind) {
    case 'open':
      // Tied back at the height of a hand.
      folds(w, () => at(0), (t) => at(t < 0.2 ? 0.2 : t < 0.5 ? 0.13 : 0.3 + (t - 0.7) * 0.25), y, front, cloth, 5);
      folds(w, (t) => at(t < 0.2 ? 0.8 : t < 0.5 ? 0.87 : 0.7 - (t - 0.7) * 0.25), () => at(1), y, front, cloth, 5);
      break;
    case 'drawn':
      folds(w, () => at(0), (t) => at(0.485 + 0.02 * t), y, front, cloth, 8);
      folds(w, (t) => at(0.525 - 0.02 * t + chance * 0.03), () => at(1), y, front, cloth, 8);
      break;
    case 'half':
      folds(w, () => at(0), (t) => at(0.42 + chance * 0.12 + 0.05 * t), y, front, cloth, 7);
      folds(w, (t) => at(0.86 - 0.04 * t), () => at(1), y, front, cloth, 3);
      break;
    case 'net':
      folds(w, () => at(0), () => at(1), [y[0], lerp(y[0], y[1], 0.94)], front, { ...cloth, ink: 'ice', faded: 0.3 + dirt * 0.2 }, 14);
      break;
    case 'blind': {
      const low = lerp(y[0], y[1], 0.32 + chance * 0.3);
      w.sheet(a, [low, y[1]], front, { ...cloth, open: 0.8 });
      w.box([at(0.02), at(0.98)], [low - 0.03, low], [front - 0.01, front + 0.012], { material: 'wood_pine' });
      break;
    }
    case 'cafe': {
      const rod = lerp(y[0], y[1], 0.55);
      folds(w, () => at(0), () => at(1), [y[0], rod], front, { material: 'pane_curtain', pattern: 'cloth_check', ink: 'milk', second: ink, open: 0.85 }, 10);
      w.box(a, [rod, rod + 0.018], [front - 0.004, front + 0.006], { material: 'brass' }, { ends: false });
      folds(w, () => at(0), () => at(1), [y[1] - 0.16, y[1]], front, { material: 'pane_curtain', pattern: 'cloth_check', ink: 'milk', second: ink, open: 0.6 }, 10);
      break;
    }
    default:
  }
}

/**
 * Planks nailed over an opening, by somebody who was in a hurry to catch the last ferry. The weather has greyed them, they
 * sag, one is split and one has gone; the nails that held it are still there.
 */
export function buildBoards(w: Writer, a: Range, y: Range, d: number, chance: number, count = Math.max(3, Math.round((y[1] - y[0]) / 0.23))): void {
  const pitch = (y[1] - y[0]) / count;
  const roll = (i: number, k: number) => dice(chance * 97 + i * 7.3 + k * 1.9);
  const gone = Math.floor(chance * 7919) % (count + 1);
  const split = (gone + 1 + Math.floor(chance * 503) % (count - 1)) % count;
  for (let i = 0; i < count; i++) {
    const middle = y[0] + (i + 0.5) * pitch + (roll(i, 1) - 0.5) * 0.05;
    const [from, to] = [a[0] - 0.05 - 0.07 * roll(i, 2), a[1] + 0.05 + 0.07 * roll(i, 3)];
    // Those that overlap lie one on the other.
    const front = d + 0.022 + (i % 2 === 0 ? 0 : 0.021) + 0.006 * roll(i, 4);
    const lean = (roll(i, 5) - 0.5) * 0.09;
    const at = (x: number) => middle + (x - (from + to) / 2) * lean * 0.6;
    if (i !== gone) buildPlank(w, [from, to], (x) => at(x) - (0.012 + 0.03 * roll(i, 6)) * Math.sin((Math.PI * (x - from)) / (to - from)), pitch * (0.72 + 0.42 * roll(i, 7)), front, roll(i, 8), i === split);
    for (const x of [a[0] - 0.012, a[1] + 0.012]) for (const up of [-0.045, 0.04]) buildNail(w, [x + 0.012 * roll(i, up), at(x) + up, i === gone ? d - 0.018 : front], i !== gone, 0.6 + 0.5 * roll(i, x));
  }
}

/** One plank along a line that need not be straight, its middle at `at(x)`. */
function buildPlank(w: Writer, [from, to]: Range, at: (x: number) => number, high: number, front: number, chance: number, isSplit: boolean): void {
  const wood: Paint = { material: 'wood_pine', ink: chance < 0.3 ? 'walnut' : chance < 0.62 ? 'oat' : 'sand', second: 'steel', faded: 0.62 + 0.24 * dice(chance * 41), grain: 'a' };
  const thick = 0.021;
  const steps = 5;
  // Saw and frost have nibbled at its edges.
  const shake = (i: number, side: number) => 0.007 * (dice(chance * 300 + i * 3.1 + side) - 0.5);
  const crack = isSplit ? steps - 2 : steps;
  const xs = Array.from({ length: steps + 1 }, (_, i) => lerp(from, to, i / steps));
  const low = xs.map((x, i) => at(x) - high / 2 + shake(i, 1));
  const top = xs.map((x, i) => at(x) + high / 2 + shake(i, 2));
  const strip = (x: Range, l: Range, t: Range) => {
    w.shape([[x[0], l[0], front], [x[1], l[1], front], [x[1], t[1], front], [x[0], t[0], front]], wood);
    w.shape([[x[0], l[0], front - thick], [x[1], l[1], front - thick], [x[1], l[1], front], [x[0], l[0], front]], { ...wood, open: 0.5 });
    w.shape([[x[0], t[0], front], [x[1], t[1], front], [x[1], t[1], front - thick], [x[0], t[0], front - thick]], wood);
  };
  const end = (x: number, l: number, t: number, side: 1 | -1) => {
    const corners: Point[] = [[x, l, front], [x, l, front - thick], [x, t, front - thick], [x, t, front]];
    w.shape(side === 1 ? corners : corners.toReversed(), { ...wood, open: 0.8 });
  };
  for (let i = 0; i < crack; i++) strip([nth(xs, i), nth(xs, i + 1)], [nth(low, i), nth(low, i + 1)], [nth(top, i), nth(top, i + 1)]);
  end(from, nth(low, 0), nth(top, 0), -1);
  if (!isSplit) return end(to, nth(low, steps), nth(top, steps), 1);
  // From the crack on two tongues lean apart, and the lower one has lost its tip.
  const seam = lerp(nth(low, crack), nth(top, crack), 0.56);
  const [tip, stub] = [to, lerp(nth(xs, crack), to, 0.7)];
  const drop = 0.05 + 0.04 * chance;
  strip([nth(xs, crack), tip], [seam, seam + 0.028], [nth(top, crack), nth(top, steps) + 0.012]);
  end(tip, seam + 0.028, nth(top, steps) + 0.012, 1);
  strip([nth(xs, crack), stub], [nth(low, crack), nth(low, steps) - drop], [seam, lerp(nth(low, steps), nth(top, steps), 0.42) - drop]);
  end(stub, nth(low, steps) - drop, lerp(nth(low, steps), nth(top, steps), 0.42) - drop, 1);
}

/** The head of a nail, and the rust that the rain has taken down from it. */
function buildNail(w: Writer, [a, y, d]: Point, runs: boolean, long: number): void {
  const r = 0.0085;
  w.shape([[a - r, y - r, d + 0.003], [a + r, y - r, d + 0.003], [a + r, y + r, d + 0.003], [a - r, y + r, d + 0.003]], { material: 'rust', ink: 'cocoa', second: 'clay', faded: 0.4 });
  if (runs) w.shape([[a, y - 0.055 * long, d + 0.0015], [a + 0.006, y, d + 0.0015], [a - 0.006, y, d + 0.0015]], { material: 'wood_pine', ink: 'clay', second: 'steel', faded: (_a, py) => (py < y - 0.01 ? 0.7 : 0.1) });
}

/** Newspaper pasted on the panes from inside, yellow by now. One sheet has come down at a corner. */
function buildPaper(w: Writer, a: Range, y: Range, d: number, chance: number): void {
  w.sheet(a, y, d, { material: 'pane', ink: 'navy', second: 'ink', faded: 0.7 });
  const columns = Math.max(1, Math.round((a[1] - a[0]) / 0.46));
  const rows = Math.max(1, Math.round((y[1] - y[0]) / 0.68));
  const [wide, high] = [(a[1] - a[0]) / columns, (y[1] - y[0]) / rows];
  const fallen = rows * columns > 1 ? Math.floor(chance * columns) : -1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const roll = (k: number) => dice(chance * 71 + i * 5.1 + j * 13.7 + k);
      const shake = (k: number) => (roll(k) - 0.5) * 0.05;
      const [a0, a1] = [Math.max(a[0], a[0] + i * wide + shake(1)), Math.min(a[1], a[0] + (i + 1) * wide + 0.02 + shake(2))];
      const [y0, y1] = [Math.max(y[0], y[0] + j * high + shake(3)), Math.min(y[1], y[0] + (j + 1) * high + 0.03 + shake(4))];
      const layer = d + 0.004 + 0.0015 * ((i * 2 + j) % 4);
      // Each hangs a little askew, shows one of two pages, and some hang upside down.
      const [page, turned, lean] = [roll(5) < 0.5 ? 0 : 0.4, roll(6) < 0.24, (roll(7) - 0.5) * 0.07];
      const uv = ([pa, py]: Point): [number, number] => {
        const [u, v] = [(pa - a0) / 0.46 + (py - y0) * lean, (py - y0) / 0.74 - (pa - a0) * lean];
        return turned ? [page + 0.4 * (1 - u), 0.8 * (1 - v)] : [page + 0.4 * u, 0.8 * v];
      };
      // The sun of a year gets through to it, most of all below.
      const paper: Paint = { material: 'newsprint', ink: roll(8) < 0.55 ? 'oat' : roll(8) < 0.8 ? 'sand' : 'paper', second: 'soot', open: (_a, py) => 0.72 + 0.28 * ((y1 - py) / (y1 - y0)) };
      if (j === rows - 1 && i === fallen) {
        // Its upper corner has let go and hangs over, the back to the street.
        const [k, l] = [lerp(a0, a1, 0.38), lerp(y0, y1, 0.42)];
        w.shape([[a0, y0, layer], [a1, y0, layer], [a1, l, layer], [k, y1, layer], [a0, y1, layer]], paper, { uv });
        w.shape([[k, y1, layer + 0.004], [lerp(k, a1, 0.12), lerp(l, y1, 0.12) - 0.16, layer + 0.02], [a1, l, layer + 0.004]], { ...paper, open: 0.9 }, { uv: ([pa, py]) => uv([a1 - (pa - a0), py, 0]) });
        continue;
      }
      w.shape([[a0, y0, layer], [a1, y0, layer], [a1, y1, layer], [a0, y1, layer]], paper, { uv });
    }
  }
}

function buildShutter(site: Site, a: Range, y: Range, side: 1 | -1, ink: Ink, isLoose: boolean): void {
  const { w, dirt } = site;
  const wide = (a[1] - a[0]) / 2 + 0.02;
  const high = y[1] - y[0];
  const hinge = side === 1 ? a[1] + 0.03 : a[0] - 0.03;
  const paint: Paint = { material: 'wood_paint_milk', ink, second: 'sand', worn: (_a, py) => dirt * (0.06 + 0.4 * Math.max(0, -py / high)) };
  // It hangs from its hinges; the loose one has lost the upper of them.
  w.turned([hinge, (y[0] + y[1]) / 2, 0.05], [0, side * (isLoose ? -24 : -5), isLoose ? -5 : 0], () => {
    const along: Range = side === 1 ? [0, wide] : [-wide, 0];
    const up: Range = [-high / 2, high / 2];
    w.ring(along, up, { d: [-0.015, 0.02], width: [0.07, 0.1, 0.07, 0.08] }, paint);
    w.box([along[0] + 0.06, along[1] - 0.06], [-0.04, 0.04], [-0.01, 0.018], paint, { ends: false });
    for (const [low, top] of [[up[0] + 0.1, -0.04], [0.04, up[1] - 0.08]] as const) {
      const slats = Math.round((top - low) / 0.075);
      for (let i = 0; i < slats; i++) {
        const [s0, s1] = [lerp(low, top, i / slats), lerp(low, top, (i + 1) / slats)];
        w.shape([[along[0] + 0.07, s0, 0.014], [along[1] - 0.07, s0, 0.014], [along[1] - 0.07, s1, -0.012], [along[0] + 0.07, s1, -0.012]], { ...paint, open: (_a, py) => (py > s0 + 0.01 ? 0.45 : 1) });
      }
    }
  });
}

/** Plants on the sill: green cushions with dots of flowers. */
function buildBox({ w }: Site, a: Range, sill: number): void {
  const middle = (a[0] + a[1]) / 2;
  const half = (a[1] - a[0]) / 2 - 0.06;
  w.box([middle - half, middle + half], [sill, sill + 0.17], [-0.04, 0.15], { material: 'wood_paint_milk', ink: 'clay', second: 'soot', worn: 0.2 }, { chamfer: 0.012 });
  const plants = 7;
  for (let i = 0; i < plants; i++) {
    const at = middle + half * ((i + 0.5) / plants * 2 - 1) * 0.94;
    const size = 0.09 + 0.05 * dice(at * 9);
    leaves(w, [at, sill + 0.17 + size * 0.45, 0.06 + 0.03 * dice(at * 5)], size, 5, i % 3 === 0 ? 'leaf' : 'moss');
    const flower: Ink = i % 2 === 0 ? 'tomato' : 'coral';
    w.block([at + 0.02, sill + 0.2 + size * 1.15, 0.12], [0.045, 0.045, 0.045], [35, 45, 20 * i], { material: 'cotton', ink: flower });
  }
}

/** A bush: a few leaves that lean away from its middle. */
export function leaves(w: Writer, [a, y, d]: Point, size: number, count: number, ink: Ink, blown = 0.05): void {
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * 2 * Math.PI + a * 5;
    const [ca, sa] = [Math.cos(turn), Math.sin(turn)];
    const lean = 0.5 + 0.5 * dice(a * 3 + i);
    const tip: Point = [a + ca * size * lean * 1.1, y + size * (1.3 - 0.6 * lean), d + sa * size * lean];
    const side = 0.42 * size;
    const root: [Point, Point] = [[a - sa * side, y - size * 0.4, d + ca * side], [a + sa * side, y - size * 0.4, d - ca * side]];
    const paint: Paint = { material: 'leaf_dark', ink, blown: (_a, py) => blown * Math.max(0, (py - y + size * 0.4) / size) };
    const up: Point = [ca * 0.5, 0.75, sa * 0.5 + 0.35];
    const normals = [up, up, up];
    w.shape([root[0], root[1], tip], paint, { normals });
    w.shape([root[1], root[0], tip], paint, { normals });
  }
}

function buildRound(site: Site, a: Range, y: Range): void {
  const { w, dirt } = site;
  const middle: [number, number] = [(a[0] + a[1]) / 2, (y[0] + y[1]) / 2];
  const radius = (a[1] - a[0]) / 2;
  const count = 16;
  const on = (k: number, r: number): [number, number] => [middle[0] + r * Math.cos((k / count) * 2 * Math.PI), middle[1] + r * Math.sin((k / count) * 2 * Math.PI)];
  const corner = (k: number): [number, number] => {
    const [ca, sa] = [Math.cos((k / count) * 2 * Math.PI), Math.sin((k / count) * 2 * Math.PI)];
    const far = radius / Math.max(Math.abs(ca), Math.abs(sa));
    return [middle[0] + ca * far, middle[1] + sa * far];
  };
  const [ring, frame] = [stone(site.stone, dirt), painted(site.trim, dirt)];
  for (let k = 0; k < count; k++) {
    const [c0, c1, i0, i1] = [corner(k), corner(k + 1), on(k, radius), on(k + 1, radius)];
    w.shape([[...i0, 0], [...c0, 0], [...c1, 0], [...i1, 0]], { ...site.wall, grain: 'a' });
    const [o0, o1] = [on(k, radius + 0.14), on(k + 1, radius + 0.14)];
    w.shape([[...i0, 0.03], [...o0, 0.03], [...o1, 0.03], [...i1, 0.03]], ring);
    w.shape([[...o0, 0.03], [...o0, 0], [...o1, 0], [...o1, 0.03]], ring);
    w.shape([[...i1, 0.03], [...i1, PANE], [...i0, PANE], [...i0, 0.03]], { ...ring, open: (_a, _y, d) => (d < 0 ? 0.5 : 0.9) });
    const [f0, f1] = [on(k, radius - 0.07), on(k + 1, radius - 0.07)];
    w.shape([[...f0, -0.08], [...i0, -0.08], [...i1, -0.08], [...f1, -0.08]], frame);
    w.shape([[...f1, -0.08], [...f1, PANE], [...f0, PANE], [...f0, -0.08]], frame);
  }
  w.shape(Array.from({ length: count }, (_, k): Point => [...on(k, radius), PANE]), { material: 'pane', ink: 'navy', second: 'ink', faded: 0.4 });
  w.box([middle[0] - 0.018, middle[0] + 0.018], [middle[1] - radius, middle[1] + radius], [PANE, -0.1], frame, { top: false, bottom: false });
  w.box([middle[0] - radius, middle[0] + radius], [middle[1] - 0.018, middle[1] + 0.018], [PANE, -0.102], frame, { ends: false });
}

/* ------------------------------------------------------------------ doors */

const FANLIGHT = 0.42;

/** Paint comes off from the foot of a door upwards, where rain splashes and boots knock. */
const flaking = (up: number) => 0.05 + 0.5 * Math.max(0, 1 - up / 0.5);

export function doorOpening({ at, w, h, fanlight }: TownDoor, ground: number): Opening {
  return { a: [at - w / 2, at + w / 2], y: [ground, ground + h + (fanlight ? FANLIGHT : 0)] };
}

export function buildDoor(site: Site, door: TownDoor): void {
  const { w, ground, dirt } = site;
  const { a, y } = doorOpening(door, ground);
  const { ink, style = 'panels', h } = door;
  const wood: Paint = { material: 'wood_paint_milk', ink, second: 'sand', worn: (_a, py) => dirt * flaking(py - ground) };
  const shade: Paint = { ...site.wall, open: (_a, _y, d) => (d < -0.05 ? 0.5 : 0.9) };
  w.reveal(a, y, [DOOR, 0], shade, stone(site.stone, dirt));
  const top = ground + h;
  const step = 0.1;
  // One worn step, a little wider than the door.
  w.box([a[0] - 0.14, a[1] + 0.14], [ground - 0.6, ground + step], [DOOR, style === 'gate' ? 0.05 : 0.24], stone('sand', dirt), { chamfer: 0.025, bottom: false });
  // Its planks have no point between foot and head, so what the foot has lost reaches up to the middle.
  if (style === 'gate') buildGate(w, a, [ground + 0.04, top], { ...wood, worn: (_a, py) => dirt * (py - ground < 0.6 ? 0.34 : 0.03) });
  else {
    const frame = painted(site.trim, dirt);
    w.ring(a, [ground + step, y[1]], { d: [DOOR, -0.1], width: [0.07, 0, 0.07, 0.07], noOuter: true }, frame);
    const leaf: Opening = { a: [a[0] + 0.07, a[1] - 0.07], y: [ground + step, top] };
    if (style === 'planks') buildPlanks(w, leaf, wood);
    else buildPanels(w, leaf, wood);
    w.block([a[1] - 0.17, ground + 1.05, DOOR + 0.05], [0.06, 0.06, 0.05], [0, 0, 45], { material: 'brass' }, 0.015);
    if (door.fanlight) {
      w.box([a[0] + 0.07, a[1] - 0.07], [top, top + 0.07], [DOOR, -0.1], frame, { ends: false });
      w.sheet([a[0] + 0.07, a[1] - 0.07], [top + 0.07, y[1] - 0.07], DOOR + 0.01, { material: 'pane', ink: 'navy', second: 'ink', faded: 0.5 });
      for (const share of [0.33, 0.67]) {
        const at = lerp(a[0], a[1], share);
        w.box([at - 0.014, at + 0.014], [top + 0.07, y[1] - 0.07], [DOOR, -0.15], frame, { top: false, bottom: false });
      }
    }
  }
  if (!site.isPlain || door.hood) w.ring([a[0] - 0.15, a[1] + 0.15], [ground, y[1] + 0.15], { d: [0, 0.03], width: [0.15, 0, 0.15, 0.15], noInner: true }, { material: site.isPlain ? 'stone' : 'plaster', ink: site.isPlain ? site.stone : site.trim, second: 'soot', worn: (_a, py) => dirt * (py - ground < 0.5 ? 0.5 : 0.2) });
  if (door.hood) buildHood(w, a, y[1] + 0.15, stone(site.stone, dirt));
}

/** A small roof of stone on two brackets. */
function buildHood(w: Writer, a: Range, y: number, paint: Paint): void {
  const wide: Range = [a[0] - 0.3, a[1] + 0.3];
  w.profile([[0, y], [0.3, y + 0.02], [0.4, y + 0.08], [0.42, y + 0.14], [0.4, y + 0.17], [0, y + 0.3]], wide, { ...paint, open: (_a, py, d) => (py < y + 0.05 && d < 0.3 ? 0.55 : 1) });
  for (const at of [a[0] - 0.13, a[1] + 0.13]) {
    w.shape([[at - 0.06, y - 0.38, 0.03], [at + 0.06, y - 0.38, 0.03], [at + 0.06, y - 0.12, 0.14], [at - 0.06, y - 0.12, 0.14]], paint);
    w.shape([[at - 0.06, y - 0.12, 0.14], [at + 0.06, y - 0.12, 0.14], [at + 0.06, y + 0.02, 0.26], [at - 0.06, y + 0.02, 0.26]], paint);
    for (const side of [-1, 1] as const) {
      const x = at + side * 0.06;
      const flank: Point[] = [[x, y - 0.38, 0.03], [x, y - 0.12, 0.14], [x, y + 0.02, 0.26], [x, y + 0.02, 0.0]];
      w.shape(side === 1 ? flank.toReversed() : flank, paint);
    }
  }
}

/** Fields with a slope around them, sunk into a door or a stall riser. */
export function buildFields(w: Writer, leaf: Opening, d: number, paint: Paint, fields: readonly Opening[], deep = 0.022): void {
  w.sheet(leaf.a, leaf.y, d, { ...paint, grain: 'y' }, { holes: fields });
  for (const { a, y } of fields) {
    const s = 0.03;
    const [o, i]: [Point[], Point[]] = [
      [[a[0], y[0], d], [a[1], y[0], d], [a[1], y[1], d], [a[0], y[1], d]],
      [[a[0] + s, y[0] + s, d - deep], [a[1] - s, y[0] + s, d - deep], [a[1] - s, y[1] - s, d - deep], [a[0] + s, y[1] - s, d - deep]],
    ];
    for (let k = 0; k < 4; k++) w.shape([nth(o, k), nth(o, (k + 1) % 4), nth(i, (k + 1) % 4), nth(i, k)], { ...paint, open: 0.8 });
    w.shape(i, { ...paint, grain: 'y', open: 0.9 });
  }
}

function buildPanels(w: Writer, leaf: Opening, paint: Paint): void {
  const { a, y } = leaf;
  const middle = (a[0] + a[1]) / 2;
  const columns: Range[] = [[a[0] + 0.1, middle - 0.045], [middle + 0.045, a[1] - 0.1]];
  const high = y[1] - y[0];
  const rows: Range[] = [[y[0] + 0.2, y[0] + 0.38 * high], [y[0] + 0.38 * high + 0.16, y[1] - 0.12]];
  buildFields(w, leaf, DOOR + 0.045, paint, columns.flatMap((column) => rows.map((row) => ({ a: column, y: row }))));
  w.box([middle - 0.13, middle + 0.13], [y[0] + 0.38 * high + 0.045, y[0] + 0.38 * high + 0.115], [DOOR + 0.045, DOOR + 0.055], { material: 'brass', second: 'soot', worn: 0.3 });
}

function buildPlanks(w: Writer, { a, y }: Opening, paint: Paint): void {
  const count = Math.round((a[1] - a[0]) / 0.15);
  const wide = (a[1] - a[0]) / count;
  for (let i = 0; i < count; i++) w.box([a[0] + i * wide + 0.003, a[0] + (i + 1) * wide - 0.003], y, [DOOR + 0.02, DOOR + 0.045], paint, { chamfer: 0.008, top: false, bottom: false, ends: false });
  for (const share of [0.14, 0.82]) {
    const at = lerp(y[0], y[1], share);
    w.box([a[0], a[1] - 0.18], [at - 0.025, at + 0.025], [DOOR + 0.045, DOOR + 0.055], { material: 'steel_dark' });
  }
}

/** Two wide leaves of planks with braces: for carts. */
function buildGate(w: Writer, a: Range, y: Range, paint: Paint): void {
  const middle = (a[0] + a[1]) / 2;
  const dark: Paint = { material: 'steel_dark' };
  for (const [from, to, hinge] of [[a[0] + 0.02, middle - 0.008, -1], [middle + 0.008, a[1] - 0.02, 1]] as const) {
    const count = Math.max(3, Math.round((to - from) / 0.17));
    const wide = (to - from) / count;
    for (let i = 0; i < count; i++) w.box([from + i * wide + 0.004, from + (i + 1) * wide - 0.004], y, [DOOR, DOOR + 0.03], paint, { chamfer: 0.009, top: false, bottom: false, ends: false });
    const front: Range = [DOOR + 0.03, DOOR + 0.062];
    w.ring([from, to], y, { d: front, width: [0.12, 0.16, 0.12, 0.13] }, paint);
    w.box([from + 0.12, to - 0.12], [lerp(y[0], y[1], 0.5) - 0.065, lerp(y[0], y[1], 0.5) + 0.065], front, paint, { ends: false });
    for (const share of [0.1, 0.9]) {
      const at = lerp(y[0], y[1], share);
      const strap: Range = hinge === -1 ? [from, from + (to - from) * 0.7] : [to - (to - from) * 0.7, to];
      w.box(strap, [at - 0.028, at + 0.028], [front[1], front[1] + 0.01], dark);
    }
  }
  w.box([middle - 0.06, middle + 0.05], [lerp(y[0], y[1], 0.42), lerp(y[0], y[1], 0.42) + 0.13], [DOOR + 0.06, DOOR + 0.095], { material: 'steel', second: 'clay', worn: 0.5 }, { chamfer: 0.01 });
}

/* ------------------------------------------------------------------ shopfronts */

/** The part of the wall that a shopfront takes. */
export function shopOpening({ x, top, fascia }: TownShop, ground: number): Opening {
  return { a: x, y: [ground, ground + top + fascia] };
}

export function buildShop(site: Site, shop: TownShop): void {
  const { w, ground, dirt, isAwake } = site;
  const { x, top, fascia, riser, door, doorWidth, lights, ink, board, tiles, awning } = shop;
  const wood: Paint = { material: 'wood_paint_milk', ink, second: 'sand', worn: (_a, py) => dirt * flaking(py - ground) };
  const pillar = 0.24;
  const head = ground + top;
  const inner: Range = [x[0] + pillar, x[1] - pillar];

  // Two pillars with a foot, two sunk fields and a bracket under the board.
  for (const a of [[x[0], inner[0]], [inner[1], x[1]]] as Range[]) {
    const [foot, face]: [Range, Range] = [[ground - 0.6, ground + 0.32], [-0.12, 0.05]];
    w.box([a[0] - 0.02, a[1] + 0.02], foot, [face[0], 0.075], tiles ? { material: 'tile', ink: tiles, second: 'soot', worn: 0.2 } : wood, { chamfer: SOFT, bottom: false });
    if (tiles) w.box(a, [foot[1], head], face, { material: 'tile', ink: tiles, second: 'soot', worn: dirt * 0.3 }, { chamfer: SOFT, top: false });
    else {
      w.box(a, [foot[1], head], [face[0], face[1] - 0.001], { ...wood, open: 0.9 }, { top: false });
      buildFields(w, { a, y: [foot[1], head] }, face[1], wood, [{ a: [a[0] + 0.05, a[1] - 0.05], y: [foot[1] + 0.08, head - 0.1] }], 0.02);
    }
    w.box([a[0] - 0.015, a[1] + 0.015], [head, head + fascia * 0.9], [0, 0.19], wood, { chamfer: 0.03 });
  }

  // The board leans forward a little, so that one can read it from below.
  const low = head + 0.03;
  const high = head + fascia - 0.1;
  const face: Paint = { material: 'wood_paint_milk', ink: board, second: 'sand', worn: (pa, py) => dirt * (py < low + 0.05 ? 0.2 : 0.03 + 0.12 * dice(Math.round(pa * 2.3) + Math.round(py * 5))), grain: 'a' };
  const steps = 6;
  w.surface(steps + 1, 3, (i, j) => [lerp(inner[0], inner[1], i / steps), lerp(low, high, j / 2), 0.05 + 0.05 * (j / 2)], face, { normal: () => [0, -0.1, 0.995], uv: ([pa, py]) => [pa, py] });
  const line: Paint = painted(site.trim, dirt);
  w.box([inner[0], inner[1]], [head - 0.02, low], [-0.1, 0.075], wood, { chamfer: SOFT, ends: false });
  w.profile([[0.1, high], [0.16, high + 0.03], [0.17, high + 0.06], [0.24, high + 0.09], [0.24, high + 0.13], [0, high + 0.2]], [x[0] - 0.06, x[1] + 0.06], line);

  // Below the window: tiles, or sunk fields of wood.
  const doorway: Range = [door - doorWidth / 2, door + doorWidth / 2];
  const parts = ([[inner[0], doorway[0] - 0.08], [doorway[1] + 0.08, inner[1]]] as Range[]).filter(([from, to]) => to - from > 0.35);
  const sill = ground + riser;
  const glass = -0.1;
  for (const part of parts) {
    const count = Math.max(1, Math.round(lights * ((part[1] - part[0]) / (inner[1] - inner[0] - doorWidth))));
    const wide = (part[1] - part[0]) / count;
    if (tiles) w.sheet(part, [ground, sill - 0.08], 0, { material: 'tile', ink: 'sea', second: 'soot', worn: (_a, py) => dirt * (py - ground < 0.2 ? 0.6 : 0.15) }, { cuts: { y: [ground + 0.2] } });
    else buildFields(w, { a: part, y: [ground, sill - 0.08] }, 0, wood, Array.from({ length: count }, (_, i): Opening => ({ a: [part[0] + i * wide + 0.09, part[0] + (i + 1) * wide - 0.09], y: [ground + 0.16, sill - 0.17] })).filter(({ y }) => y[1] - y[0] > 0.1));
    w.box(part, [sill - 0.08, sill], [glass, 0.09], tiles ? stone('milk', dirt) : wood, { chamfer: 0.015, ends: false });
    w.ring(part, [sill, head - 0.02], { d: [glass, -0.02], width: 0.07, noOuter: true }, wood);
    const pane: Opening = { a: [part[0] + 0.05, part[1] - 0.05], y: [sill + 0.05, head - 0.06] };
    if (isAwake) w.sheet(pane.a, pane.y, glass, { material: 'pane', ink: 'cocoa', second: 'lamp', faded: 0.4 });
    else if (shop.shut === 'paper') buildPaper(w, pane.a, pane.y, glass, dice(part[0] * 1.7));
    else buildPane(w, pane.a, pane.y, glass, dirt);
    for (let i = 1; i < count; i++) {
      const at = part[0] + i * wide;
      w.box([at - 0.028, at + 0.028], [sill + 0.06, head - 0.08], [glass, -0.03], wood, { top: false, bottom: false, chamfer: 0.01 });
    }
    // A row of small panes on top.
    if (top > 2.1 && shop.shut !== 'shutter') {
      const bar = head - 0.48;
      w.box([part[0] + 0.06, part[1] - 0.06], [bar - 0.022, bar + 0.022], [glass, -0.035], wood, { ends: false });
      const small = Math.round((part[1] - part[0]) / 0.36);
      for (let i = 1; i < small; i++) {
        const at = lerp(part[0], part[1], i / small);
        w.box([at - 0.012, at + 0.012], [bar + 0.02, head - 0.08], [glass, -0.05], wood, { top: false, bottom: false });
      }
    }
    if (isAwake) continue;
    if (shop.shut === 'boards') buildBoards(w, [part[0] + 0.02, part[1] - 0.02], [sill + 0.03, head - (top > 2.1 ? 0.5 : 0.1)], 0.02, dice(part[0]), 5);
    if (shop.shut === 'shutter') buildRoller(w, [part[0], part[1]], [sill + 0.02, head], dirt);
  }

  // The door stands a hand deeper than the window.
  const deep = -0.3;
  const leaf: Opening = { a: [doorway[0] + 0.05, doorway[1] - 0.05], y: [ground + 0.08, head - 0.42] };
  w.reveal(doorway, [ground, head - 0.02], [deep, 0.02], { ...wood, open: (_a, _y, d) => (d < -0.1 ? 0.45 : 0.9) }, stone('sand', dirt));
  w.box([doorway[0] - 0.08, doorway[1] + 0.08], [ground - 0.6, ground + 0.08], [deep, 0.1], stone('sand', dirt), { chamfer: 0.02, bottom: false });
  w.ring([doorway[0] - 0.08, doorway[1] + 0.08], [ground + 0.08, head - 0.02], { d: [-0.02, 0.03], width: [0.08, 0, 0.08, 0.05] }, wood);
  const light: Opening = { a: [leaf.a[0] + 0.12, leaf.a[1] - 0.12], y: [ground + 1.0, leaf.y[1] - 0.14] };
  buildFields(w, leaf, deep + 0.03, wood, [{ a: light.a, y: [ground + 0.26, ground + 0.84] }, light], 0.02);
  if (!isAwake && shop.shut !== 'boards') buildPaper(w, [light.a[0] + 0.03, light.a[1] - 0.03], [light.y[0] + 0.03, light.y[1] - 0.03], deep + 0.016, dice(door));
  else buildPane(w, [light.a[0] + 0.03, light.a[1] - 0.03], [light.y[0] + 0.03, light.y[1] - 0.03], deep + 0.014, dirt);
  w.sheet(doorway, [head - 0.42, head - 0.02], deep + 0.01, { material: 'pane', ink: 'navy', second: 'ink', faded: 0.6 });
  w.box(doorway, [head - 0.46, head - 0.4], [deep, deep + 0.08], wood, { ends: false });
  w.block([leaf.a[0] + 0.06, ground + 1.05, deep + 0.07], [0.03, 0.22, 0.035], [0, 0, 0], { material: 'brass', second: 'soot', worn: 0.4 }, 0.008);
  if (!isAwake && shop.shut === 'boards') {
    for (const [i, slope] of [0.6, -0.55].entries()) {
      const half = doorWidth * 0.6;
      const at = (px: number) => ground + 1.12 + (px - door) * slope;
      buildPlank(w, [door - half, door + half], at, 0.19, 0.06 + 0.022 * i, dice(door + i), false);
      for (const px of [door - half + 0.05, door + half - 0.05]) for (const up of [-0.04, 0.04]) buildNail(w, [px, at(px) + up, 0.06 + 0.022 * i], true, 0.7);
    }
  }
  if (awning) buildAwning(w, [x[0] + 0.05, x[1] - 0.05], high + 0.24, awning, isAwake);
}

/** A shutter of slats that has not rolled since the last fish: rust from below, and it hangs a little askew. */
function buildRoller(w: Writer, a: Range, y: Range, dirt: number): void {
  const slats = Math.round((y[1] - y[0]) / 0.095);
  const rows = slats * 3 + 1;
  const columns = 7;
  const paint: Paint = { material: 'steel', ink: 'steel', second: 'clay', worn: (pa, py) => dirt * (0.95 - 0.8 * ((py - y[0]) / (y[1] - y[0])) + 0.4 * (dice(Math.round(pa * 3)) - 0.5)), open: (_a, py) => (py > y[1] - 0.12 ? 0.6 : 1) };
  const slope = 0.05;
  w.surface(columns, rows, (i, j) => {
    const share = i / (columns - 1);
    const bottom = y[0] + slope * share;
    const phase = (j % 3) / 3;
    return [lerp(a[0] + 0.03, a[1] - 0.03, share), lerp(bottom, y[1], j / (rows - 1)), -0.03 + 0.02 * Math.sin(phase * Math.PI)];
  }, paint, { uv: ([pa, py]) => [pa, py] });
  w.box([a[0], a[1]], [y[0] + slope - 0.06, y[0] + slope], [-0.045, 0], { material: 'steel_dark', second: 'clay', worn: 0.4 }, { chamfer: 0.01 });
  for (const at of [a[0] - 0.02, a[1] - 0.05]) w.box([at, at + 0.07], y, [-0.05, 0.02], { material: 'steel_dark', second: 'clay', worn: 0.5 }, { top: false, bottom: false });
}

/**
 * Rolled in three summers ago, but not all the way: the sun has bleached what looks out, and one strip has torn off its hem.
 */
function buildAwning(w: Writer, a: Range, y: number, ink: Ink, isAwake: boolean): void {
  const count = Math.round((a[1] - a[0]) / 0.3);
  const [far, low] = [isAwake ? 0.95 : 0.55, y - (isAwake ? 0.36 : 0.2)];
  const torn = isAwake ? -9 : count - 3;
  // Between its arms the cloth has lost its strength.
  const sag = (x: number) => (isAwake ? 0.02 : 0.07) * Math.sin((Math.PI * (x - a[0])) / (a[1] - a[0])) ** 2;
  for (let i = 0; i < count; i++) {
    const [a0, a1] = [lerp(a[0], a[1], i / count), lerp(a[0], a[1], (i + 1) / count)];
    const stripe: Paint = { material: 'canvas', ink: i % 2 === 0 ? 'oat' : ink, second: 'sand', faded: (_a, _y, d) => (isAwake ? 0.05 : i % 2 === 0 ? 0.35 : 0.3 + 0.35 * (d / far)) };
    w.tube([[a0, y, 0.12], [a1, y, 0.12]], 0.06, 8, stripe);
    const slopeAt = (x: number, t: number): Point => [x, lerp(y + 0.05, low, t) - sag(x) * Math.sin(Math.PI * Math.min(1, t * 0.7)), lerp(0.14, far, t)];
    const isTorn = i === torn || i === torn + 1;
    const loose: Paint = { ...stripe, faded: undefined, worn: undefined };
    if (isTorn) {
      // What is left of it: a triangle at the roller, and a rag that hangs from the seam.
      const [p, q, r] = i === torn ? [slopeAt(a0, 0), slopeAt(a1, 0), slopeAt(a0, 0.95)] : [slopeAt(a0, 0), slopeAt(a1, 0), slopeAt(a1, 0.95)];
      const s = i === torn ? slopeAt(a1, 0.34) : slopeAt(a0, 0.22);
      const sheet = i === torn ? [r, s, q, p] : [s, r, q, p];
      twoSided(w, sheet, stripe);
      if (i === torn) {
        const hang = (x: number, t: number): Point => [x + 0.03 * Math.sin(t * 5), lerp(s[1] + 0.1, s[1] - 0.52, t), s[2] - 0.05 - 0.04 * t];
        const rag: Paint = { ...loose, blown: (_a, py) => Math.max(0, (s[1] - py) * 0.5) };
        for (let k = 0; k < 4; k++) twoSided(w, [hang(a0 + 0.1 + 0.02 * (k + 1), (k + 1) / 4), hang(a1 - 0.05 * (k + 1), (k + 1) / 4), hang(a1 - 0.05 * k, k / 4), hang(a0 + 0.1 + 0.02 * k, k / 4)], rag);
      }
    } else {
      for (let k = 0; k < 2; k++) twoSided(w, [slopeAt(a0, (k + 1) / 2), slopeAt(a1, (k + 1) / 2), slopeAt(a1, k / 2), slopeAt(a0, k / 2)], stripe);
      // The hem in front, cut in a wave.
      const [l, r] = [slopeAt(a0, 1), slopeAt(a1, 1)];
      const middle = (a0 + a1) / 2;
      const hem: Paint = { ...loose, blown: (_a, py) => Math.max(0, (low - py) * 0.35) };
      twoSided(w, [[a0, l[1] - 0.1, far], [middle, lerp(l[1], r[1], 0.5) - 0.17, far], [a1, r[1] - 0.1, far], r, l], hem);
    }
  }
  const iron: Paint = { material: 'steel_dark', second: 'clay', worn: isAwake ? 0.1 : 0.6 };
  w.tube([[a[0], low, far - 0.012], [a[1], low, far - 0.012]], 0.014, 5, iron);
  for (const at of [a[0] + 0.02, a[1] - 0.02]) w.tube([[at, y - 0.42, 0.03], [at, low, far - 0.012]], 0.013, 5, iron);
}

/** Cloth is seen from both sides; its back lies in its own shade. */
function twoSided(w: Writer, corners: readonly Point[], paint: Paint): void {
  w.shape(corners, paint);
  w.shape(corners.map(([pa, py, d]): Point => [pa, py - 0.002, d - 0.002]).toReversed(), { ...paint, open: 0.6 });
}

/* ------------------------------------------------------------------ a year without a broom */

/** A tongue that runs down from iron or from a leak: broad above, gone below. At its borders it is the wall itself. */
export function buildRun(w: Writer, [a, y, d]: Point, wide: number, long: number, wall: Paint, second: Ink, much: number): void {
  const bend = (dice(a * 17 + y) - 0.5) * wide;
  const down = (py: number) => (y - py) / long;
  const isMiddle = (pa: number, py: number) => Math.abs(pa - a - bend * down(py)) < 1e-4 && down(py) < 0.99;
  const paint: Paint = {
    ...wall,
    second: (pa, py, pd) => (isMiddle(pa, py) || !wall.second ? second : inkAt(wall.second, [pa, py, pd])),
    worn: (pa, py, pd) => (isMiddle(pa, py) ? much * (1 - 0.75 * down(py)) : fieldAt(wall.worn, [pa, py, pd], 0)),
    grain: 'a',
  };
  const rows: [t: number, half: number][] = [[0, 0.36], [0.2, 0.5], [0.55, 0.34], [1, 0.1]];
  for (let i = 1; i < rows.length; i++) {
    const [[t0, r0], [t1, r1]] = [nth(rows, i - 1), nth(rows, i)];
    const [m0, m1, y0, y1] = [a + bend * t0, a + bend * t1, y - long * t0, y - long * t1];
    w.shape([[m1, y1, d], [m1 + r1 * wide, y1, d], [m0 + r0 * wide, y0, d], [m0, y0, d]], paint);
    w.shape([[m1 - r1 * wide, y1, d], [m1, y1, d], [m0, y0, d], [m0 - r0 * wide, y0, d]], paint);
  }
}
