/** Gives every piece of the room a place of its own in one picture of baked light. */
import type { P3, Shape } from '../../world/corner/shape.ts';

/** A flat patch of light that several layers share: a wall with its tiles and pipes. */
export interface Sheet {
  origin: P3;
  right: P3;
  up: P3;
  width: number;
  height: number;
}

export interface Piece {
  shape: Shape;
  sheet?: Sheet;
  /** Metres one pixel stands for. */
  texel?: number;
  /** Lies in the floor and shades nothing. */
  flush?: boolean;
}

/** A sheet and the pixels it got. */
export interface Laid {
  sheet: Sheet;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Chart {
  shape: Shape;
  /** Vertices of a connected piece, or null for all of a sheet. */
  own: number[] | null;
  sheet?: Sheet;
  low: [number, number];
  size: [number, number];
  w: number;
  h: number;
}

const GAP = 2;

/** Vertices that hang together through triangles lie together in `uv` as well. */
function connected(shape: Shape): number[][] {
  const parent = Array.from({ length: shape.count }, (_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root] !== root) root = parent[root] as number;
    while (parent[i] !== root) [parent[i], i] = [root, parent[i] as number];
    return root;
  };
  for (let i = 0; i < shape.index.length; i += 3) {
    const a = find(shape.index[i] as number);
    for (const k of [1, 2]) parent[find(shape.index[i + k] as number)] = a;
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < shape.count; i++) {
    const root = find(i);
    const group = groups.get(root);
    if (group === undefined) groups.set(root, [i]);
    else group.push(i);
  }
  return [...groups.values()];
}

/** Fills in `uv1` of all pieces. Throws when `side` is too small. */
export function layOut(pieces: readonly Piece[], side: number): Laid[] {
  const charts: Chart[] = [];
  for (const { shape, sheet, texel = 0.03 } of pieces) {
    if (sheet !== undefined) {
      if (charts.some((chart) => chart.sheet === sheet)) {
        charts.push({ shape, own: null, sheet, low: [0, 0], size: [sheet.width, sheet.height], w: 0, h: 0 });
        continue;
      }
      charts.push({ shape, own: null, sheet, low: [0, 0], size: [sheet.width, sheet.height],
        w: Math.ceil(sheet.width / texel) + 1, h: Math.ceil(sheet.height / texel) + 1 });
      continue;
    }
    for (const own of connected(shape)) {
      const u = own.map((i) => shape.uv[i * 2] as number);
      const v = own.map((i) => shape.uv[i * 2 + 1] as number);
      const low: [number, number] = [Math.min(...u), Math.min(...v)];
      const size: [number, number] = [Math.max(...u) - low[0], Math.max(...v) - low[1]];
      charts.push({ shape, own, low, size,
        w: Math.max(2, Math.ceil(size[0] / texel) + 1), h: Math.max(2, Math.ceil(size[1] / texel) + 1) });
    }
  }
  // Tall ones first, in rows. Same height keeps the order of the pieces.
  const order = charts.map((chart, i) => ({ chart, i })).filter(({ chart }) => chart.w > 0)
    .sort((a, b) => b.chart.h - a.chart.h || a.i - b.i);
  const place = new Map<Chart, [number, number]>();
  let [x, y, row] = [GAP, GAP, 0];
  for (const { chart } of order) {
    if (x + chart.w + GAP > side) {
      x = GAP;
      y += row + GAP;
      row = 0;
    }
    place.set(chart, [x, y]);
    x += chart.w + GAP;
    row = Math.max(row, chart.h);
  }
  if (y + row + GAP > side) throw new Error(`The light of this room needs ${y + row + GAP} rows of pixels, not ${side}`);

  const laid: Laid[] = [];
  for (const chart of charts) {
    const { shape, own, sheet, low, size } = chart;
    const first = sheet === undefined ? chart : (charts.find((c) => c.sheet === sheet) as Chart);
    const [px, py] = place.get(first) as [number, number];
    if (sheet !== undefined && first === chart) laid.push({ sheet, x: px, y: py, w: chart.w, h: chart.h });
    const vertices = own ?? Array.from({ length: shape.count }, (_, i) => i);
    for (const i of vertices) {
      let [u, v] = [shape.uv[i * 2] as number, shape.uv[i * 2 + 1] as number];
      if (sheet !== undefined) {
        const d = [0, 1, 2].map((k) => (shape.p[i * 3 + k] as number) - (sheet.origin[k] as number));
        const along = (way: P3) => d.reduce((sum, c, k) => sum + c * (way[k] as number), 0);
        [u, v] = [along(sheet.right), along(sheet.up)];
      }
      const at = (x: number, span: number) => (span > 0 ? Math.min(1, Math.max(0, x / span)) : 0);
      shape.uv1[i * 2] = (px + 0.5 + at(u - low[0], size[0]) * (first.w - 1)) / side;
      shape.uv1[i * 2 + 1] = (py + 0.5 + at(v - low[1], size[1]) * (first.h - 1)) / side;
    }
  }
  return laid;
}
