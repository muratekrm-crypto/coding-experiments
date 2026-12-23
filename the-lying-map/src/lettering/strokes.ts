// A stroke of a letter: two edges side by side, and the way the nib went between them.
//
// Every piece of every letter is one of these, whether an engraver cut it as a contour or a pen left it behind a
// moving nib. That is what lets any word be drawn up to any moment of its own writing.
import { track, knotsOf, type Track } from './spline.ts';

export interface Stroke {
  /** x, y, x, y, ... of the one edge */
  a: number[];
  /** and of the other, point beside point */
  b: number[];
  /** Round nose where the pen came down (1), where it went up (2), both (3). An engraver's cut has none. */
  nose?: number;
  /** Where the plain stroke lies between edges that spread into serifs, as shares of the way from `a` to `b`, by point. */
  core?: (readonly [number, number])[];
  /** Channels left open inside the stroke, for letters cut as outlines: each its own two edges, beside points `from` on. */
  open?: { from: number; a: number[]; b: number[] }[];
  /** It begins (1) or ends (2) inside another stroke that carries it on: no wall there when letters are cut as outlines. */
  runs?: number;
  /** which layer of ink it belongs to; most letters have only layer 0 */
  layer?: number;
  /** a second pass over the same line, or shade: it takes no time of its own to speak of */
  quick?: number;
}

/** Edges must all run the same way round, or two strokes that cross would cut holes into each other. */
export function wound(stroke: Stroke): Stroke {
  const { a, b } = stroke;
  let area = 0;
  for (let i = 0; i + 3 < a.length; i += 2) {
    // twice the area of the patch between two neighbouring rungs
    area += (a[i + 2] - b[i]) * (b[i + 3] - a[i + 1]) - (b[i + 2] - a[i]) * (a[i + 3] - b[i + 1]);
  }
  if (area < 0) {
    stroke.a = b;
    stroke.b = a;
    if (stroke.open) stroke.open = stroke.open.map((o) => ({ ...o, a: o.b, b: o.a }));
    if (stroke.core) stroke.core = stroke.core.map(([p, q]) => [1 - q, 1 - p]);
  }
  return stroke;
}

/** A contour given by its two edges, each written as knots. Both need the same number of knots: they are cut in step. */
export function between(one: string, other: string, fine = 3): Stroke {
  const p = knotsOf(one)[0];
  const q = knotsOf(other)[0];
  if (p.length !== q.length) throw new Error(`edges out of step: ${one} / ${other}`);
  const a: number[] = [];
  const b: number[] = [];
  const s = track(p, fine);
  const t = track(q, fine);
  // Knots do not carry their place along the points, so each piece between two knots is spread evenly on its own.
  const at = (tr: Track, k: typeof p) => {
    const found: number[] = [];
    let i = 0;
    for (const { x, y } of k) {
      while (Math.abs(tr.x[i] - x) > 1e-6 || Math.abs(tr.y[i] - y) > 1e-6) i++;
      found.push(i);
    }
    return found;
  };
  const pi = at(s, p);
  const qi = at(t, q);
  const pick = (tr: Track, from: number, to: number, u: number, into: number[]) => {
    const f = from + (to - from) * u;
    const i = Math.min(to, Math.floor(f));
    const j = Math.min(to, i + 1);
    into.push(tr.x[i] + (tr.x[j] - tr.x[i]) * (f - i), tr.y[i] + (tr.y[j] - tr.y[i]) * (f - i));
  };
  for (let k = 1; k < p.length; k++) {
    const steps = Math.max(pi[k] - pi[k - 1], qi[k] - qi[k - 1]);
    for (let j = k === 1 ? 0 : 1; j <= steps; j++) {
      pick(s, pi[k - 1], pi[k], j / steps, a);
      pick(t, qi[k - 1], qi[k], j / steps, b);
    }
  }
  return wound({ a, b });
}

/** Lines given by their middle, with a width at some of the knots. */
export function along(text: string, fine = 3): Stroke[] {
  return knotsOf(text).flatMap((knots) => widened(track(knots, fine), (_dx, _dy, w) => w));
}

/** How wide the mark is at point `i`, given the direction of travel and the width the knots asked for */
export type Width = (dx: number, dy: number, w: number, i: number) => number;

/**
 * Turns the way of a nib into the mark it leaves. Where the pen turns on the spot, one stroke ends and the next begins.
 */
export function widened(t: Track, width: Width, nose = 0): Stroke[] {
  const out: Stroke[] = [];
  for (let k = 1; k < t.turns.length; k++) {
    if (t.turns[k] > t.turns[k - 1]) out.push(wound({ ...ribbon(t, t.turns[k - 1], t.turns[k], width), nose }));
  }
  return out;
}

/** Both edges of a stretch without corners */
export function ribbon(t: Track, from: number, to: number, width: Width): { a: number[]; b: number[] } {
  const a: number[] = [];
  const b: number[] = [];
  for (let i = from; i <= to; i++) {
    const p = Math.max(from, i - 1);
    const q = Math.min(to, i + 1);
    let dx = t.x[q] - t.x[p];
    let dy = t.y[q] - t.y[p];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const h = width(dx, dy, t.w[i], i) / 2;
    // On the inside of a tight bend the edge must not run past the middle of the bend, or it would fold over.
    let left = h;
    let right = h;
    if (i > from && i < to) {
      const ux = t.x[i] - t.x[p];
      const uy = t.y[i] - t.y[p];
      const vx = t.x[q] - t.x[i];
      const vy = t.y[q] - t.y[i];
      const bend = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      const room = (0.96 * l) / 2 / Math.max(1e-6, Math.abs(bend));
      if (bend > 0) left = Math.min(left, room);
      else right = Math.min(right, room);
    }
    a.push(t.x[i] - dy * left, t.y[i] + dx * left);
    b.push(t.x[i] + dy * right, t.y[i] - dx * right);
  }
  return { a, b };
}

export const points = (s: Stroke) => s.a.length / 2;

/** How far the nib has gone at each point. */
export function lengths(s: Stroke): number[] {
  const { a, b } = s;
  const out = [0];
  for (let i = 2; i < a.length; i += 2) {
    out.push(out[out.length - 1] + Math.hypot(a[i] + b[i] - a[i - 2] - b[i - 2], a[i + 1] + b[i + 1] - a[i - 1] - b[i - 1]) / 2);
  }
  return out;
}

/** The same stroke seen through a change of place. */
export function moved(s: Stroke, to: (x: number, y: number) => readonly [number, number]): Stroke {
  const edge = (e: number[]) => {
    const out = new Array<number>(e.length);
    for (let i = 0; i < e.length; i += 2) [out[i], out[i + 1]] = to(e[i], e[i + 1]);
    return out;
  };
  const out: Stroke = { ...s, a: edge(s.a), b: edge(s.b) };
  if (s.open) out.open = s.open.map((o) => ({ from: o.from, a: edge(o.a), b: edge(o.b) }));
  return out;
}
