// How the paper lies: what is folded away, and what lies next to what.

import { grid } from './grid.ts';
import type { Sheet, World } from './types.ts';

export interface Lie extends Pick<World, 'near' | 'between' | 'hidden'> {
  gone: Uint8Array; // by edge: strictly inside a closed pleat
  twin: Int16Array; // by edge: on one crease of a closed pleat, the edge on the other crease; -1 none
  point: Int16Array; // by point: the point it lies on; -1 folded away
}

const lies = new WeakMap<Sheet, Lie[]>();

/** Kept for each sheet and set of closed pleats, because it is asked for on every hover. */
export function lie(sheet: Sheet, shut: number): Lie {
  let known = lies.get(sheet);
  if (!known) lies.set(sheet, (known = []));
  return (known[shut] ??= fold(sheet, shut));
}

function fold(sheet: Sheet, shut: number): Lie {
  const { W, H } = sheet;
  const { cells, points, edges, side } = grid(sheet);
  const inStrip = (columns: boolean, i: number) =>
    sheet.pleats.some((p, n) => shut & (1 << n) && p.columns === columns && i >= p.from && i < p.to);
  const column = Array.from({ length: W }, (_, x) => !inStrip(true, x)); // true: to be seen
  const row = Array.from({ length: H }, (_, y) => !inStrip(false, y));

  const hidden = new Uint8Array(cells);
  for (let c = 0; c < cells; c++) hidden[c] = column[c % W] && row[Math.floor(c / W)] ? 0 : 1;

  const near = new Int16Array(cells * 4).fill(-1);
  const between = new Int16Array(cells * 8).fill(-1);
  const twin = new Int16Array(edges.length).fill(-1);
  /** a and b lie side by side now, b in direction d of a, which is east or south. */
  const join = (a: number, b: number, d: 0 | 3) => {
    const back = (d + 2) % 4;
    const first = side[a * 4 + d];
    const last = side[b * 4 + back];
    near[a * 4 + d] = b;
    near[b * 4 + back] = a;
    between[a * 8 + d * 2] = between[b * 8 + back * 2] = first;
    if (last === first) return;
    between[a * 8 + d * 2 + 1] = between[b * 8 + back * 2 + 1] = last;
    twin[first] = last;
    twin[last] = first;
  };
  for (let c = 0; c < cells; c++) {
    if (hidden[c]) continue;
    const x = c % W;
    const y = Math.floor(c / W);
    const east = column.indexOf(true, x + 1);
    const south = row.indexOf(true, y + 1);
    if (east > 0) join(c, y * W + east, 0);
    if (south > 0) join(c, south * W + x, 3);
  }

  const gone = Uint8Array.from(edges, ({ a, b }) => hidden[a] & hidden[b]);

  // A corner of the grid stays if there is something to be seen on one side of it. The second crease lies on the first.
  const onto = (seen: boolean[], i: number) => {
    if (seen[i - 1]) return i;
    if (!seen[i]) return -1;
    return i === 0 ? 0 : seen.lastIndexOf(true, i - 1) + 1 || i;
  };
  const point = new Int16Array(points);
  for (let p = 0; p < points; p++) {
    const x = onto(column, p % (W + 1));
    const y = onto(row, Math.floor(p / (W + 1)));
    point[p] = x < 0 || y < 0 ? -1 : y * (W + 1) + x;
  }
  return { near, between, hidden, gone, twin, point };
}
