import type { Rect } from '../street/types.ts';

/**
 * What stands where on the screen while one goes through a window. Pure numbers. Distances are measured from the frame; the world behind
 * it lies `DEEP` further, so that it grows more slowly than the frame does: that is what makes it a hole and not a picture on the wall.
 */

/** Half of the window, and the radius of its corners, as it is painted: `HOLE` of render/interior/window.ts, without Pixi. */
export const PANE = { w: 300, h: 190, r: 92 } as const;
/** Where one stands before the first step, in distances of the world inside. */
const FAR = 9;
const DEEP = 0.45;
/** Radius of the corners when one leans in the window: they are the frame of the picture then. In design units. */
const ROUND = 210;
/** What of the picture inside is behind the middle of the window from afar: the small bus, and not the queue. */
const LOOK = { x: 1190, y: 545 } as const;

/** x' = k x + this.x: nothing in here ever turns. */
export interface Move {
  k: number;
  x: number;
  y: number;
}
export const STILL: Move = { k: 1, x: 0, y: 0 };
/** First `b`, then `a`. */
export const after = (a: Move, b: Move): Move => ({ k: a.k * b.k, x: a.k * b.x + a.x, y: a.k * b.y + a.y });
export const undo = (a: Move): Move => ({ k: 1 / a.k, x: -a.x / a.k, y: -a.y / a.k });

/** The window in a bus, in the picture of the world where that bus stands, seen from home. `size` = half its width / PANE.w. */
export interface Place {
  x: number;
  y: number;
  size: number;
  /** It rocks with its bus. */
  turn?: number;
}

export interface Sight {
  /** The hole: its middle, half its size, radius of its corners, turn. */
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  turn: number;
  /** Scale of the frame, and how much thinner the rubber is than it is painted, 1 = not at all. */
  k: number;
  thin: number;
  /** Distance to the frame, and how much larger than at the beginning things in its plane are, for a depth behind it. */
  scaleAt(depth: number): number;
  /** The world with this window in it, and the one behind. The latter as a picture, and the zoom of its own camera, which gives back what the picture lacks. */
  outside: Move;
  inside: Move;
  zoom: number;
}

const mixed = (a: number, b: number, t: number): number => a * Math.pow(b / a, t);
const s3 = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** `at` as in `Gate`; `inset`: so far the rubber comes into the picture when one leans in the window, in units; < 0 = outside of it. */
export function sight(at: number, p: Place, box: Rect, inset: number): Sight {
  const s = Math.max(0, at);
  const [halfW, halfH] = [box.width / 2, box.height / 2];
  const [midX, midY] = [box.x + halfW, box.y + halfH];
  const w0 = PANE.w * p.size;
  const h0 = PANE.h * p.size;
  const w1 = halfW - inset;
  const h1 = halfH - inset;
  // Every moment it grows by the same factor. On the way it takes on the shape of the picture: rubber does that.
  const w = mixed(w0, w1, s);
  const h = mixed(h0, h1, s);
  const grown = Math.sqrt((w / w0) * (h / h0));
  const all = Math.sqrt((w1 / w0) * (h1 / h0));
  const far = FAR / grown;
  const near = FAR / all;
  const e = (1 - 1 / grown) / (1 - 1 / all);
  let x = p.x + (midX - p.x) * e;
  let y = p.y + (midY - p.y) * e;
  // The world outside must reach all edges of the picture.
  x = Math.max(midX + halfW - grown * (box.x + box.width - p.x), Math.min(midX - halfW + grown * (p.x - box.x), x));
  y = Math.max(midY + halfH - grown * (box.y + box.height - p.y), Math.min(midY - halfH + grown * (p.y - box.y), y));

  const true_ = (near + DEEP) / (far + DEEP);
  const lookX = midX + (LOOK.x - 960) * (1 - e);
  const lookY = midY + (LOOK.y - 540) * (1 - e);
  // And the one behind must fill the hole, or as much of it as is in the picture.
  const need = (c: number, half: number, look: number, mid: number, long: number): number =>
    Math.max(Math.min(c - (mid - long), half) / (look - mid + long), Math.min(mid + long - c, half) / (mid + long - look));
  const k = s >= 1 ? true_ : Math.max(true_, need(x, w * 1.05 + 6, lookX, midX, halfW), need(y, h * 1.05 + 6, lookY, midY, halfH));
  const past = near * s3(0.5, 1, s);
  return {
    x, y, w, h,
    r: mixed(PANE.r * p.size, ROUND, s),
    turn: (p.turn ?? 0) * (1 - e),
    k: p.size * grown,
    thin: mixed(1, 0.46, s3(0.2, 1, s)),
    scaleAt: (depth) => (FAR * p.size) / Math.max(1e-3, far - past + depth),
    outside: { k: grown, x: x - grown * p.x, y: y - grown * p.y },
    inside: { k, x: x - k * lookX, y: y - k * lookY },
    zoom: true_ / k,
  };
}

/** How much further than home the camera of a world stands while it swings past its place: at < 0. */
export const backOff = (at: number): number => Math.exp(2.4 * Math.min(0, at));

/** A rounded rectangle as `RIM` points, clockwise from the middle of its right side; each with the way out. */
export const RIM = 64;
export function rim(w: number, h: number, r: number, out: { x: Float32Array; y: Float32Array; nx: Float32Array; ny: Float32Array }): void {
  const [a, b] = [w - r, h - r];
  let n = 0;
  const put = (x: number, y: number, nx: number, ny: number): void => {
    out.x[n] = x;
    out.y[n] = y;
    out.nx[n] = nx;
    out.ny[n++] = ny;
  };
  // Four times: half a side, a corner, half a side.
  const S = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;
  for (let q = 0; q < 4; q++) {
    const [sx, sy] = S[q]!;
    const upright = q % 2 === 0;
    for (let i = 0; i < 4; i++) upright ? put(sx * w, sy * b * (i / 4), sx, 0) : put(sx * a * (i / 4), sy * h, 0, sy);
    for (let i = 0; i < 9; i++) {
      const t = (i / 8) * (Math.PI / 2);
      const [c, s] = upright ? [Math.cos(t), Math.sin(t)] : [Math.sin(t), Math.cos(t)];
      put(sx * (a + r * c), sy * (b + r * s), sx * c, sy * s);
    }
    for (let i = 0; i < 3; i++) upright ? put(sx * a * (1 - (i + 1) / 4), sy * h, 0, sy) : put(sx * w, sy * b * (1 - (i + 1) / 4), sx, 0);
  }
}

/** How far outside of a rounded rectangle a point is; < 0 inside. */
export function beyond(x: number, y: number, w: number, h: number, r: number): number {
  const qx = Math.abs(x) - w + r;
  const qy = Math.abs(y) - h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
