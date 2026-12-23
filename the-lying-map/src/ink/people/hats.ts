// Hats, by which one tells people apart from far away.
import { clamp, mix, type Pt } from '../curve.ts';
import { press } from '../pen.ts';
import { sway } from '../random.ts';
import type { Bones } from './bones.ts';
import { band, mass, type Quill } from './lay.ts';
import type { Stuff } from './look.ts';
import { add, arc, at, facing, flat, furthest, loft, on, ring, seen, turned, way, type Frame, type Ring, type V3 } from './space.ts';
import { snowcap } from './things.ts';

export interface HatState {
  /** depth of snow on it, units */
  snow: number;
}

/** Does somebody look up so far that the hat is behind the head? */
export const thrownBack = (b: Bones) => facing(b.head.u) < 0.02;

/** What is left to see of a hat over the forehead of somebody who looks up: the front of its band, and the peak. */
export function drawBrim(pen: Quill, b: Bones, k: number, skull: number): void {
  const { hat, felt, leather } = b.look;
  if (hat === 'none' || hat === 'bonnet') return;
  const m: Frame = turned(b.head, hat === 'postcap' ? 0.1 : 0, -0.13, 0.05, at(b.head, 0, 0.1 * k, skull * k));
  const o = (f: number, u: number, wide: number, deep = wide): Ring => ring(m, 0, f * k, u * k, wide * k, deep * k);
  const [low, high] = hat === 'straw' ? [o(0, 2.3, 13.6), o(0, 2.6, 7)] : [o(0, 2.5, 6.6, 6.7), o(0, 4.6, 6.8, 6.9)];
  const front = Array.from({ length: 11 }, (_, i) => (i / 10) * Math.PI);
  mass(pen, [[...front.map((a) => flat(on(low, a))), ...front.reverse().map((a) => flat(on(high, a)))]], felt, { shade: 1.4 });
  if (hat === 'postcap') {
    peak(pen, m, low, k, { ...leather, ground: felt.ground, wash: 'oxblood', tone: 0.75 }, 4.3, 0.3, false);
    if (seen(high, FRONT) > 0.12) badge(pen, on(o(0.4, 4.7, 7, 7.4), FRONT), k);
  }
  if (hat === 'flatcap') peak(pen, m, low, k, felt, 3.6, 0.42, false);
}

const FRONT = Math.PI / 2;
function badge(pen: Quill, place: V3, k: number): void {
  const c = flat(place);
  const size = (k * pen.k) / pen.nib;
  pen.dot(c[0], c[1], 1.7 * size, { ink: 'ink' });
  pen.dot(c[0], c[1], 1.15 * size, { ink: 'lamp' });
}

/** Draws the hat. Gives back a spot on its brim where a candle would stand. */
export function drawHat(pen: Quill, b: Bones, k: number, skull: number, state: HatState): V3 {
  const { hat, felt, leather } = b.look;
  const m: Frame = turned(b.head, hat === 'postcap' ? 0.1 : 0, hat === 'straw' ? -0.16 : -0.13, 0.05, at(b.head, 0, 0.1 * k, skull * k));
  const o = (f: number, u: number, wide: number, deep = wide): Ring => ring(m, 0, f * k, u * k, wide * k, deep * k);
  const look = facing(m.f);
  switch (hat) {
    case 'postcap': postcap(pen, m, o, k, felt, leather, look); break;
    case 'straw': straw(pen, o, k, felt, state.snow); break;
    case 'flatcap': flatcap(pen, m, o, k, felt, look); break;
    case 'bowler': bowler(pen, o, felt); break;
    case 'kerchief': kerchief(pen, m, k, felt, look); break;
    case 'knit': knit(pen, m, o, k, felt); break;
  }
  return at(m, 0, 7.6 * k, 3.4 * k);
}

type Cut = (f: number, u: number, wide: number, deep?: number) => Ring;
const half = (o: Ring, dy = 1, n = 9): Pt[] => arc(o, furthest(o, 1, 0), furthest(o, -1, 0), furthest(o, 0, dy), n);

/** A peak from the front of a band: a crescent that dips */
function peak(pen: Quill, m: Frame, low: Ring, k: number, paint: Stuff, long: number, dip: number, gleam: boolean): void {
  const inner: V3[] = [];
  const outer: V3[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = FRONT + mix(-1.12, 1.12, i / 10);
    const v = Math.pow(Math.sin((i / 10) * Math.PI), 0.7);
    inner.push(on(low, a, 0.98));
    outer.push(add(add(on(low, a, 1.02), way(m, 0, 1, -dip), long * v * k), way(m, 0, 0, 1), -0.2 * k));
  }
  mass(pen, [[...outer.map(flat), ...inner.map(flat).reverse()]], paint, { light: 0.2 });
  if (!gleam) return;
  const line = outer.slice(2, 7).map((q, i): Pt => {
    const [p, w] = [flat(q), flat(inner[i + 2])];
    return [mix(p[0], w[0], 0.4), mix(p[1], w[1], 0.4)];
  });
  pen.stroke(line, { w: 0.7, ink: 'rose', press: press.swell });
}

/** A band, a full crown that sinks a little at the back, and a peak. */
function postcap(pen: Quill, m: Frame, o: Cut, k: number, felt: Stuff, leather: Stuff, look: number): void {
  const low = o(0, 2.3, 6.5, 6.6);
  const high = o(0, 4.4, 6.6, 6.7);
  const visor = () => peak(pen, m, low, k, { ...leather, ground: felt.ground, wash: 'oxblood', tone: 0.75 }, 4.3, 0.3, true);
  if (look < 0) visor();
  mass(pen, [loft([high, low], 2).outline], felt, { light: 0.3, shade: 1.8 });
  const crown = [o(-0.4, 7.9, 6, 5.9), o(-0.3, 7.2, 7.1, 7), o(-0.1, 5.8, 7.5, 7.5), o(0, 4.3, 6.7, 6.8)];
  mass(pen, [loft(crown, 4).outline], felt, { w: 1, shade: 2.8, glaze: 0.3 });
  // The flat top, seen a little from above: its near edge
  const top = crown[1];
  pen.stroke(arc(top, furthest(top, -1, 0) + 0.35, furthest(top, 1, 0) - 0.35, furthest(top, 0, 1), 9), { w: 0.62, press: press.swell });
  if (look >= 0) visor();
  if (seen(high, FRONT) > 0.12) badge(pen, on(o(0.4, 4.7, 7, 7.4), FRONT), k);
}

/** Broad straw, plaited round and round, with the years in its brim. */
function straw(pen: Quill, o: Cut, k: number, felt: Stuff, snow: number): void {
  const brim = o(0, 2.3, 14, 13.6);
  const wave = (a: number) => 0.75 * Math.sin(a * 2 + 0.6) + 0.45 * Math.sin(a * 3 + 2) + 0.3 * sway(a * 4 + 7);
  const edge = Array.from({ length: 34 }, (_, i): Pt => {
    const a = -(i / 34) * 6.2832;
    const p = on(brim, a, 1 + 0.02 * Math.sin(a * 5));
    return flat([p[0], p[1], p[2] + wave(a) * k]);
  });
  mass(pen, [edge], felt, { shade: 2.6, glaze: 0.25, w: 1 });
  // Plaits: rings that follow the edge, drawn only here and there
  for (const [t, w] of [[0.82, 0.6], [0.66, 0.5]] as const) {
    const line = Array.from({ length: 24 }, (_, i): Pt => {
      const a = (i / 24) * 6.2832;
      const p = on(brim, a, t);
      return flat([p[0], p[1], p[2] + wave(a) * k * t]);
    });
    pen.stroke(line, { closed: true, w: w * 0.9, press: press.flat, weight: (x, y) => clamp(1.2 + 1.6 * sway(x * 0.3 + y * 0.5 + t * 40)) });
  }
  // The crown throws its shade on the brim.
  const crown = [o(0.2, 9.6, 3.6), o(0.1, 9, 5.6), o(0, 6.4, 6.7), o(0, 2.6, 7.2)];
  const body = loft(crown, 4);
  pen.wash(half(o(-0.4, 2.3, 9.4), 1, 9).concat(half(o(0, 2.4, 7), 1, 9).reverse()), { pigment: 'road', tone: 0.35, rim: 0, slip: [1, 0.6] });
  mass(pen, [body.outline], felt, { shade: 3, glaze: 0.2, w: 1 });
  band(pen, half(o(0, 3.6, 7.2)), 2 * k, { ...felt, ground: [104, 84, 66], wash: 'bark', tone: 0.3 });
  for (const u of [6, 7.8]) pen.stroke(half(o(0, u, 6.7 - (u - 6) * 0.35), 1, 7), { w: 0.45, press: press.swell });
  // A straw or two has come loose.
  for (const a of [0.4, 2.2, 3.9]) {
    const p = flat(on(brim, a, 1));
    const q = flat(on(brim, a + 0.12, 1.13));
    pen.touch(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.4 * k, q[0], q[1], { w: 0.55, press: press.taper });
  }
  if (snow > 0.05) {
    const line = (r: Ring, t: number) => arc(r, furthest(r, -1, 0) + 0.12, furthest(r, 1, 0) - 0.12, furthest(r, 0, 1), 12).map(([x, y]): Pt => [x, y - t * k]);
    snowcap(pen, line(o(0, 3, 13, 12), 0.6), 1.8 * snow, k);
    snowcap(pen, line(o(0, 8.6, 5.6), 0), 3.4 * snow, k);
  }
}

function flatcap(pen: Quill, m: Frame, o: Cut, k: number, felt: Stuff, look: number): void {
  const low = o(0, 2.6, 6.7, 6.8);
  const visor = () => peak(pen, m, low, k, felt, 3.6, 0.42, false);
  if (look < 0) visor();
  const body = loft([o(-0.6, 7.4, 4.6), o(-0.2, 6.6, 7.2, 7.3), o(0.6, 4.8, 8, 8.4), o(0, 2.8, 6.8, 6.9)], 4);
  mass(pen, [body.outline], felt, { shade: 2.8, glaze: 0.2 });
  // Eight pieces meet under a button.
  const top = o(-0.6, 7.6, 1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.2832 + 0.4;
    if (seen(o(0, 4, 8), a) < -0.1) continue;
    pen.stroke([flat(on(top, a)), flat(on(o(-0.2, 6.6, 6.6), a)), flat(on(o(0.4, 5, 7.8), a))], { w: 0.5, press: press.taper });
  }
  const c = flat(on(top, 0, 0));
  pen.dot(c[0], c[1], (1.1 * k * pen.k) / pen.nib);
  if (look >= 0) visor();
}

function bowler(pen: Quill, o: Cut, felt: Stuff): void {
  const brim = o(0, 2.6, 9.4, 9.8);
  mass(pen, [Array.from({ length: 26 }, (_, i) => flat(on(brim, -(i / 26) * 6.2832)))], felt, { shade: 1.6 });
  mass(pen, [loft([o(0, 10, 2.8), o(0, 9.4, 5), o(0, 7.2, 6.8), o(0, 4.4, 7.1), o(0, 2.8, 6.9)], 4).outline], felt, { shade: 3.2, glaze: 0.2 });
  pen.stroke(half(o(0, 4.2, 7.1)), { w: 1.7 });
}

/** A bonnet, open to the front: its rim stands round the face like a halo. Whoever draws a face draws it after this. */
export function drawBonnet(pen: Quill, b: Bones, k: number, skull: number): void {
  const { felt } = b.look;
  const m = turned(b.head, 0, -1.02, 0, at(b.head, 0, -1.4 * k, (skull + 0.2) * k));
  // In this frame `up` points back: the crown is a bag behind the rim.
  const r = (u: number, wide: number, f = 0): Ring => ring(m, 0, f * k, u * k, wide * k, wide * k);
  const crown = loft([r(8, 3.4), r(7.2, 5.6), r(4, 7.2), r(0.6, 7.5)], 4).outline;
  const rim = r(-1.6, 9.2, 0.4);
  const line = Array.from({ length: 28 }, (_, i) => flat(on(rim, -(i / 28) * 6.2832)));
  const open = facing(m.u) < 0;
  if (open) mass(pen, [crown], felt, { shade: 2.4, glaze: 0.2 });
  mass(pen, [line], felt, { shade: open ? 0 : 2, glaze: 0.2 });
  if (open) {
    // The lining, in the shade
    const inner = Array.from({ length: 24 }, (_, i) => flat(on(rim, -(i / 24) * 6.2832, 0.86)));
    pen.stroke(inner, { closed: true, curved: false, w: 0.7, press: press.flat });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.2832;
      const [p, q] = [flat(on(rim, a, 0.97)), flat(on(rim, a, 0.72))];
      pen.touch(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0], q[1], { w: 0.55, press: press.taper });
    }
  } else {
    mass(pen, [crown], felt, { shade: 2.8, glaze: 0.2 });
    pen.stroke(half(r(1.4, 7.5)), { w: 1.8, ink: 'road' });
  }
}

/** A cloth over the hair, knotted at the nape */
function kerchief(pen: Quill, m: Frame, k: number, felt: Stuff, look: number): void {
  const knot = () => {
    const c = at(m, 0, -7 * k, -2.6 * k);
    const p = (r: number, u: number) => flat(add(c, way(m, r, -0.8, u), k));
    mass(pen, [[p(0, 0.6), p(2.4, -2.4), p(1.6, -4.4), p(0, -1.6), p(-1.8, -4.8), p(-2.4, -2.2)]], felt, { shade: 1 });
  };
  const tilt = turned(m, 0, -0.34);
  const r = (u: number, wide: number): Ring => ring(tilt, 0, -0.5 * k, u * k, wide * k, wide * k);
  const cloth = loft([r(6.6, 2.6), r(6, 4.8), r(3.2, 7), r(0.6, 7.4)], 4);
  mass(pen, [cloth.outline], felt, { shade: 2.6, glaze: 0.2 });
  for (const [a, u] of [[1.2, 3.4], [1.9, 2], [2.6, 3.8], [0.5, 2.2], [3.4, 2.4], [4.4, 3], [5.3, 2]] as const) {
    if (seen(r(2, 7), a) < 0.2) continue;
    const c = flat(on(r(u, 7 - u * 0.1), a));
    pen.dot(c[0], c[1], (0.9 * k * pen.k) / pen.nib, { ink: 'cream' });
  }
  if (look <= 0.15) knot();
}

function knit(pen: Quill, m: Frame, o: Cut, k: number, felt: Stuff): void {
  mass(pen, [loft([o(-1.6, 9.4, 1.8), o(-1.2, 8.6, 3.8), o(-0.3, 6, 6.3), o(0, 3.4, 6.9)], 4).outline], felt, { shade: 2.6, glaze: 0.2 });
  mass(pen, [loft([o(0, 4.6, 7.1), o(0, 3.4, 7.4), o(0, 1.8, 7.1)], 3).outline], felt, { shade: 1.4 });
  const rib = o(0, 3.4, 7.4);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.2832;
    if (seen(rib, a) < 0.1) continue;
    const p = flat(on(o(0, 4.6, 7.1), a));
    const q = flat(on(o(0, 1.9, 7.1), a));
    pen.touch(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0], q[1], { w: 0.5 });
  }
  const c = flat(at(m, 0, -1.8 * k, 10.6 * k));
  const fluff = Array.from({ length: 12 }, (_, i): Pt => [c[0] + Math.cos(i * 0.5236) * (2 + 0.5 * (i % 2)) * k, c[1] + Math.sin(i * 0.5236) * (2 + 0.5 * (i % 2)) * k]);
  mass(pen, [fluff], felt, { shade: 1.2 });
}
