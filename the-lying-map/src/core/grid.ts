// Numbering. Cells and points are counted row by row. Of the edges the upright ones come first, then the level ones.

import type { Sheet } from './types.ts';

export interface Grid {
  cells: number;
  points: number;
  uprights: number; // edges below this number are upright
  edges: { a: number; b: number; p: number; q: number }[]; // the two cells it parts, the two points it joins
  side: Int16Array; // [c * 4 + d] the edge printed on that side of a cell; -1 at the frame
}

const grids = new Map<number, Grid>();

export function grid({ W, H }: Pick<Sheet, 'W' | 'H'>): Grid {
  const known = grids.get(W * 256 + H);
  if (known) return known;
  const side = new Int16Array(W * H * 4).fill(-1);
  const edges: Grid['edges'] = [];
  const add = (a: number, b: number, p: number, q: number, d: number) => {
    side[a * 4 + d] = side[b * 4 + ((d + 2) % 4)] = edges.length;
    edges.push({ a, b, p, q });
  };
  const corner = (x: number, y: number) => y * (W + 1) + x;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x + 1 < W; x++) add(y * W + x, y * W + x + 1, corner(x + 1, y), corner(x + 1, y + 1), 0);
  }
  const uprights = edges.length;
  for (let y = 0; y + 1 < H; y++) {
    for (let x = 0; x < W; x++) add(y * W + x, (y + 1) * W + x, corner(x, y + 1), corner(x + 1, y + 1), 3);
  }
  const made = { cells: W * H, points: (W + 1) * (H + 1), uprights, edges, side };
  grids.set(W * 256 + H, made);
  return made;
}
