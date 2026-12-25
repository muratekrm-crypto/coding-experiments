// Candy in the machines: down an inlet's tube, under a post's dome, in the Glazier's tank. A piece there has the
// shape and the colours of the topping it was taken from: the field's own model (shapes.ts), coarse, in the light of
// the machines (solid.ts).
//
// Both plates' pieces go by one number here (kindOn): the donut's are their toppings' own numbers, the bagel's follow.

import { PLATES, PLATE_DONUT } from '../content/plates.ts';
import { TOPPINGS, type ToppingDef } from '../content/toppings.ts';
import { ballAxes } from './bagelmodels.ts';
import { linearRgb, type MeshBuilder } from './build.ts';
import { isThinShape, modelsOf, sprinkleModel, sugared, toned } from './shapes.ts';
import type { Kind } from './surface.ts';

/** The number of a plate's piece of a topping (content/plates.ts), and which piece a number is of. */
export const kindOn = (plate: number, topping: number): number => plate * 16 + topping;
export const kindOf = (kind: number): ToppingDef => PLATES[kind >> 4].toppings[kind & 15];

/** One kind's piece, its middle at the origin, its long way along x and its flat side up z. */
interface Bit {
  /** Corners, each once: where, which way it looks, and the tone of its face (shapes.ts). */
  pos: number[];
  nor: number[];
  tone: number[];
  /** Triangles, three corners each: those that may be seen of a piece lying against something, then the rest (its underside). */
  idx: number[];
  seen: number;
  kind: Kind;
  gloss: number;
}

/** A ball of `r` (its half axes as shares of that); `far`: the half of it that looks up, which is all one sees where it lies against something. */
function ball(r: number, far: boolean, bit: Bit, axes?: readonly [number, number, number]): void {
  const [seg, rings] = far ? [8, 2] : [7, 4];
  const corner = (a: number, b: number): number => {
    const n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
    if (axes) {
      bit.pos.push(n[0] * r * axes[0], n[1] * r * axes[1], n[2] * r * axes[2]);
      const l = Math.hypot(n[0] / axes[0], n[1] / axes[1], n[2] / axes[2]);
      bit.nor.push(n[0] / axes[0] / l, n[1] / axes[1] / l, n[2] / axes[2] / l);
    } else {
      bit.pos.push(n[0] * r, n[1] * r, n[2] * r);
      bit.nor.push(...n);
    }
    bit.tone.push(1);
    return bit.tone.length - 1;
  };
  const top = corner(0, Math.PI / 2);
  // from the top down, each ring turned half a side from the next
  let above: number[] | null = null;
  for (let k = rings - 1; k > 0; k--) {
    const ring = Array.from({ length: seg }, (_, i) => corner(((i + (k % 2) / 2) / seg) * Math.PI * 2, (k / rings - 0.5) * Math.PI));
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      if (above) bit.idx.push(ring[i], ring[j], above[j], ring[i], above[j], above[i]);
      else bit.idx.push(top, ring[i], ring[j]);
    }
    above = ring;
  }
  if (far || !above) return;
  const foot = corner(0, -Math.PI / 2);
  for (let i = 0; i < seg; i++) bit.idx.push(foot, above[(i + 1) % seg], above[i]);
}

const made: (Bit | undefined)[] = [];
/**
 * A piece as seen from two steps away, or `far`: from four and more, in fewer triangles. `which`: of a kind whose colours have a
 * model each (shapes.ts, modelsOf), the one of this colour.
 */
function bitOf(topping: number, far: boolean, which: number): Bit {
  const slot = (topping * 2 + (far ? 1 : 0)) * 4 + which;
  const had = made[slot];
  if (had) return had;
  const tp = kindOf(topping);
  const f = tp.finish;
  const [kind, gloss]: [Kind, number] = f.metal > 0 ? ['chrome', 0.9] : f.clear > 0 ? ['glass', 0.9] : ['plastic', f.pearl > 0 ? 0.85 : tp.shape === 'nut' || tp.shape === 'curl' ? 0.35 : (DULL[tp.shape] ?? 0.62)];
  const bit: Bit = { pos: [], nor: [], tone: [], idx: [], seen: 0, kind, gloss };
  if (tp.shape === 'bead' || tp.shape === 'pearl') ball(tp.length / 2, far, bit);
  else if (tp.shape === 'bean' || tp.shape === 'corn') ball(tp.length / 2, far, bit, ballAxes(tp));
  else {
    // (close by, a leaf's and a crystal's folds are what they are known by)
    const geo = sprinkleModel(tp, far ? 2 : tp.shape === 'leaf' || tp.shape === 'crystal' ? 0 : 1, which);
    const p = geo.getAttribute('position').array;
    const n = geo.getAttribute('normal').array;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], p[i]);
      hi[i % 3] = Math.max(hi[i % 3], p[i]);
    }
    const at = new Map<string, number>();
    const corner = (i: number, side: 1 | -1): number => {
      const x = [0, 1, 2].map((c) => p[i + c] - (lo[c] + hi[c]) / 2);
      const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
      const w = [0, 1, 2].map((c) => (side * n[i + c]) / l);
      const key = [...x, ...w, l].map((v) => v.toFixed(5)).join();
      let k = at.get(key);
      if (k === undefined) {
        k = bit.tone.length;
        at.set(key, k);
        bit.pos.push(...x);
        bit.nor.push(...w);
        bit.tone.push(l);
      }
      return k;
    };
    for (let i = 0; i < p.length; i += 9) {
      bit.idx.push(corner(i, 1), corner(i + 3, 1), corner(i + 6, 1));
      if (isThinShape(tp.shape)) bit.idx.push(corner(i, -1), corner(i + 6, -1), corner(i + 3, -1));
    }
  }
  // (what looks well away from the flat side, and all of what only that uses, comes last)
  const under = (i: number): boolean => [0, 1, 2].every((c) => bit.nor[bit.idx[i + c] * 3 + 2] < -0.55);
  const starts = Array.from({ length: bit.idx.length / 3 }, (_, i) => i * 3);
  const order = [...starts.filter((i) => !under(i)), ...starts.filter(under)];
  bit.seen = starts.filter((i) => !under(i)).length * 3;
  const to: number[] = [];
  const back: number[] = [];
  const idx = order.flatMap((i) => [0, 1, 2].map((c) => (to[bit.idx[i + c]] ??= back.push(bit.idx[i + c]) - 1)));
  const three = (list: number[]): number[] => back.flatMap((k) => [list[k * 3], list[k * 3 + 1], list[k * 3 + 2]]);
  bit.pos = three(bit.pos);
  bit.nor = three(bit.nor);
  bit.tone = back.map((k) => bit.tone[k]);
  bit.idx = idx;
  made[slot] = bit;
  return bit;
}

/** How little some of the bagel's pieces shine: what is husk or skin, not sugar. */
const DULL: Partial<Record<ToppingDef['shape'], number>> = { drop: 0.55, crescent: 0.4, bean: 0.5, corn: 0.35, seed: 0.5, scale: 0.6, slice: 0.6 };

/** How long, wide and high a topping's piece is, lying flat, metres. */
export function bitSize(topping: number): [number, number, number] {
  const { pos } = bitOf(topping, false, 0);
  const size = [0, 1, 2].map((c) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = c; i < pos.length; i += 3) [lo, hi] = [Math.min(lo, pos[i]), Math.max(hi, pos[i])];
    return hi - lo;
  });
  return [size[0], size[1], size[2]];
}

/** The colours (linear) a topping's pieces have, as its zone shows them; `safe`: in colour-blind mode. */
export function bitColours(topping: number, safe: boolean): [number, number, number][] {
  return kindOf(topping).variants.map((v) => sugared(linearRgb(safe ? v.safeColor : v.color)));
}

/** What is seen between a topping's pieces where they lie deep: their colour in the dark, a little greyer. */
export function deepColours(topping: number, safe: boolean): [number, number, number][] {
  return bitColours(topping, safe).map((c) => {
    const grey = (c[0] + c[1] + c[2]) / 3;
    return [0, 1, 2].map((k) => 0.3 * (0.8 * c[k] + 0.2 * grey)) as [number, number, number];
  });
}

/** Give every corner made since `from` this colour (linear), deeper or lighter by its tone where it has one. */
export function tint(b: MeshBuilder, from: number, c: readonly number[], tone?: readonly number[], kind = 0): void {
  for (let i = from; i < b.col.length / 4; i++) {
    const t = tone ? toned(c, tone[i - from], kind) : c;
    for (let k = 0; k < 3; k++) b.col[i * 4 + k] = t[k];
  }
}

/**
 * One piece of a topping at the builder's place, `size` times as large as it lies on the glaze, in the colour `c` (linear).
 * `whole`: with its underside, for what is seen from every side; otherwise it lies against something nothing shows through.
 * `far`: nobody comes nearer to it than four steps. `variant`: which of its kind's colours `c` is.
 */
export function addBit(b: MeshBuilder, topping: number, c: readonly number[], size: number, { whole = false, far = false, variant = 0 } = {}): void {
  const bit = bitOf(topping, far, variant % modelsOf(kindOf(topping)));
  const from = b.col.length / 4;
  b.mat(bit.kind, '#FFFFFF', bit.gloss);
  const { pos: p, nor: n } = bit;
  const links = whole ? bit.idx.length : bit.seen;
  let corners = 0;
  for (let i = 0; i < links; i++) corners = Math.max(corners, bit.idx[i] + 1);
  for (let i = 0; i < corners * 3; i += 3) b.vert(p[i] * size, p[i + 1] * size, p[i + 2] * size, n[i], n[i + 1], n[i + 2], 1, 0, 0, p[i], p[i + 1]);
  for (let i = 0; i < links; i += 3) b.link(from + bit.idx[i], from + bit.idx[i + 1], from + bit.idx[i + 2]);
  tint(b, from, c, bit.tone, kindOf(topping).finish.tones);
}

/**
 * What the menus' photographs show pieces of (photoshots.ts, shopmodels.ts): the plate on screen (renderer.ts, serve). And how
 * many pieces have been laid out for one so far, by which the booth knows the pictures that show any.
 */
export const served = { plate: PLATE_DONUT as number, laid: 0 };
/** Eight pieces of a bagel with everything, each a kind and one of its colours, for the eight colours of the jimmies there. */
const EVERYTHING = [[0, 0], [3, 4], [2, 3], [6, 2], [4, 1], [1, 0], [0, 2], [0, 1]] as const;

/** One of them at the builder's place, its foot `r` below that, as large as a jimmy `len` long makes it. On the donut it is for the caller to lay a jimmy: false. */
export function laid(b: MeshBuilder, k: number, len: number, r: number): boolean {
  served.laid++;
  if (served.plate === PLATE_DONUT) return false;
  const [topping, variant] = EVERYTHING[k % EVERYTHING.length];
  const kind = kindOn(served.plate, topping);
  const size = len / TOPPINGS[0].length;
  b.push().translate(0, 0, (kindOf(kind).thickness * size) / 2 - r);
  addBit(b, kind, bitColours(kind, false)[variant], size, { whole: true, variant });
  b.pop();
  return true;
}

/** What has a long way to lie. */
const LONG: ReadonlySet<ToppingDef['shape']> = new Set(['jimmy', 'curl', 'drop', 'crescent', 'seed', 'slice']);

/**
 * Turn the builder so that a piece lies flat against a wall whose outside is the way `out` (radians about z): its flat
 * side out, its long way `lie` from level, tipped by up to `tip` either way. A piece without a long way lies any way round.
 */
export function against(b: MeshBuilder, topping: number, out: number, lie: number, tip: number, rnd: () => number): MeshBuilder {
  const long = LONG.has(kindOf(topping).shape);
  b.rotate(2, out).rotate(1, Math.PI / 2).rotate(2, long ? Math.PI / 2 - lie : rnd() * Math.PI * 2);
  return long ? b : b.rotate(0, (rnd() * 2 - 1) * tip).rotate(1, (rnd() * 2 - 1) * tip);
}

/** (a sesame seed is as long as a jimmy and wider, a caraway seed thinner than a rod of chocolate) */
const MORE: Partial<Record<ToppingDef['shape'], number>> = { bead: 1.45, pearl: 1.2, curl: 1.3, bean: 1.45, corn: 1.2, slice: 1.15, crescent: 1.15 };

/** How many pieces of a topping it takes to fill what `rods` jimmies fill: more of what is small. */
export function fills(topping: number, rods: number): number {
  return Math.round(rods * (MORE[kindOf(topping).shape] ?? 1));
}
