import type { Rect } from './kit.ts';

const EDGE = 16;
/** Steps of the search. */
const [DX, DY] = [36, 28];

export const overlapOf = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

/**
 * The nearest place for something of this size that covers nothing: `walls` never if there is any other way, `soft` rather not. (x, y) is where its middle
 * would like to be. Returns its upper left corner, and how much of a wall it covers.
 */
export function placeFor(w: number, h: number, near: { x: number; y: number }, v: Rect, walls: readonly Rect[], soft: readonly Rect[] = []): { x: number; y: number; covers: number } {
  const best = { x: near.x - w / 2, y: near.y - h / 2, covers: 0 };
  const [x0, x1] = [v.x + EDGE, Math.max(v.x + EDGE, v.x + v.width - w - EDGE)];
  const [y0, y1] = [v.y + EDGE, Math.max(v.y + EDGE, v.y + v.height - h - EDGE)];
  const box = { x: 0, y: 0, width: w, height: h };
  let least = Infinity;
  const nx = Math.ceil((x1 - x0) / DX);
  const ny = Math.ceil((y1 - y0) / DY);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    box.x = Math.min(x1, x0 + i * DX);
    box.y = Math.min(y1, y0 + j * DY);
    let cost = Math.hypot(box.x + w / 2 - near.x, box.y + h / 2 - near.y);
    let covers = 0;
    for (const r of walls) covers += overlapOf(box, r);
    if (covers > 0) cost += 5000 + covers;
    for (const r of soft) {
      const o = overlapOf(box, r);
      if (o > 0) cost += 120 + 0.03 * o;
    }
    if (cost >= least) continue;
    least = cost;
    best.x = box.x;
    best.y = box.y;
    best.covers = covers;
  }
  return best;
}
