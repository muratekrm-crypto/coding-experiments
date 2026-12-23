// What people hold, sit on and pull out of the water.
import { clamp, mix, type Pt } from '../curve.ts';
import type { Paints, Pen2D } from '../paints.ts';
import { press } from '../pen.ts';
import { groundShadow } from '../pictures/plants.ts';
import { sway } from '../random.ts';
import type { Bones } from './bones.ts';
import { band, edgeShade, mass, Quill, ribbon, runs } from './lay.ts';
import { plain, stuff, type Stuff } from './look.ts';
import { add, arc, at, between, capsule, circle, facing, flat, furthest, hull, loft, near, on, ring, seen, standing, turned, unit, way, type Frame, type V3 } from './space.ts';

const PAPER: Stuff = stuff('cream', 0.05, { wash: 'paperShade', tone: 0.16, on: 'white' });
const CANOPY: Stuff = stuff('ochre', 0.8, { wash: 'ochre', tone: 0.3, shade: 'road' });
const POLE: Stuff = stuff('wood', 0.8, { tone: 0.3 });
const BRASS: Stuff = stuff('brass', 0.85, { tone: 0.3 });
const GLOW: Stuff = stuff('lamp', 0.75, { wash: 'lamp', tone: 0.3, on: 'white' });
const BOARD: Stuff = stuff('sienna', 0.42, { wash: 'sienna', tone: 0.3 });
const STEM: Stuff = stuff('bark', 0.7, { tone: 0.3 });
const SCALES: Stuff = stuff('slate', 0.5, { wash: 'water', tone: 0.4, on: 'cream' });
const CANE: Stuff = stuff('ochre', 0.75, { wash: 'road', tone: 0.3 });
const OLD: Stuff = stuff('bark', 0.72, { wash: 'ink', tone: 0.25 });

const along3 = (a: V3, b: V3, t: number) => flat(between(a, b, t));

/** An envelope in the right hand, with a stamp on it */
export function letter(pen: Quill, b: Bones, grown: number): void {
  const { k } = b;
  const m = turned(b.ground, 0, 0, 0.12, add(b.wrist[1], b.ground.u, 3.4 * k));
  const s = grown * k;
  // Turned towards us as far as it may: an envelope from its edge is nothing.
  const flatness = Math.max(0.45, Math.abs(m.f[1]));
  const p = (x: number, y: number): Pt => {
    const o = flat(at(m, 0, 2.2 * k, 0));
    return [o[0] + (x * flatness + y * 0.12) * s, o[1] - (y - x * 0.1) * s];
  };
  const shape = [p(-4.6, -3), p(4.6, -3), p(4.6, 3.2), p(-4.6, 3.2)];
  mass(pen, [shape], PAPER, { w: 0.85, light: 0.3 });
  if (grown > 0.6) {
    pen.stroke([p(-4.4, 3), p(0, -0.3), p(4.4, 3)], { w: 0.6, curved: false });
    const c = p(0, -0.4);
    pen.dot(c[0], c[1], (1.7 * k * pen.k) / pen.nib, { ink: 'red' });
  }
}

export interface Shade {
  /** top of the pole and the middle of the canopy */
  tip: V3;
  grip: V3;
  axis: Frame;
}

export function umbrellaAt(b: Bones): Shade {
  const { k } = b;
  const grip = b.wrist[1];
  const axis = turned(b.ground, 0, 0.06 + b.pose.wind * 0.002, -0.14, grip);
  return { grip, axis, tip: at(axis, 0, 0, 31 * k) };
}

/** The pole goes behind the arm, the canopy over everything. */
export function umbrellaPole(pen: Quill, b: Bones, u: Shade, open: number): void {
  const { k } = b;
  const top = at(u.axis, 0, 0, 31 * k * mix(0.55, 1, open));
  band(pen, [flat(at(u.axis, 0, 0, -3.4 * k)), along3(u.grip, top, 0.4), flat(top)], 0.95 * k, POLE);
  const h = (f: number, v: number) => flat(at(u.axis, 0, f * k, v * k));
  pen.stroke([h(0, -3), h(0, -4.6), h(0.9, -5.6), h(2, -4.8), h(2, -4)], { w: 1.7 });
}

export function canopy(pen: Quill, b: Bones, s: Shade, open: number): void {
  const { k } = b;
  const m = s.axis;
  const wide = mix(1.4, 15.5, open) * k;
  const deep = mix(17, 8.6, open) * k;
  const top = 31 * k * mix(0.55, 1, open);
  const o = (t: number) => ring(m, 0, 0, top - deep * (1 - Math.cos(t * 1.5)) * 1.07, wide * Math.sin(t * 1.5) * 1.0025, wide * Math.sin(t * 1.5) * 1.0025);
  const rings = [o(0.06), o(0.32), o(0.6), o(0.82), o(1)];
  const body = loft(rings, 4);
  const RIBS = 8;
  const hemRing = rings[4];
  // Between two ribs the cloth is drawn up: the hem hangs in scallops.
  const right = furthest(hemRing, 1, 0);
  const left = furthest(hemRing, -1, 0);
  const below = furthest(hemRing, 0, 1);
  const hem = arc(hemRing, right, left, below, 25).map(([x, y], i): Pt => {
    const a = right + ((((left - right + 6.2832 * 2) % 6.2832) * i) / 24) * (Math.abs(((below - right + 6.2832 * 2) % 6.2832)) < ((left - right + 6.2832 * 2) % 6.2832) ? 1 : -1);
    return [x, y - Math.abs(Math.sin(((a - 0.3) * RIBS) / 2)) * 1.7 * open * k];
  });
  const outline = [...body.right.slice(0, -1), ...hem, ...body.left.slice(0, -1).reverse()];
  mass(pen, [outline], CANOPY, { shade: 4 * open, gap: 1.8, glaze: 0.25, w: 1 });
  for (let i = 0; i < RIBS; i++) {
    const a = 0.3 + (i / RIBS) * 6.2832;
    if (seen(rings[3], a) < 0.05) continue;
    pen.stroke(rings.map((q) => flat(on(q, a))), { w: 0.72, press: press.gather });
    const e = flat(on(hemRing, a, 1.03));
    pen.dot(e[0], e[1], 1.3);
  }
  // It has been mended.
  if (open > 0.7) {
    const c = (a: number, t: number) => flat(on(o(t), a));
    const patch = [c(1.1, 0.62), c(1.52, 0.6), c(1.5, 0.84), c(1.08, 0.86)];
    pen.lay([patch], stuff('meadow', 0.75, { wash: 'sap', tone: 0.25 }));
    pen.stroke(patch, { closed: true, curved: false, w: 0.6, press: press.flat, dry: 0.5 });
  }
  const t = flat(at(m, 0, 0, top - 0.4 * k));
  const t2 = flat(at(m, 0, 0, top + 2.6 * k));
  pen.stroke([t, t2], { w: 2 });
}

/** A storm lantern on its bail. Gives back nothing; where its flame is, `lanternAt` knows. */
export function lanternAt(b: Bones, swing: V3): V3 {
  const { k } = b;
  const w = b.wrist[1];
  const along = unit(add(w, b.elbow[1], -1));
  const grip = add(w, along, 1.4 * k);
  return add(add(grip, [0, 0, -8.6 * k]), swing);
}

export function lantern(pen: Quill, b: Bones, flame: V3, grown: number): void {
  const { k } = b;
  const w = add(b.wrist[1], unit(add(b.wrist[1], b.elbow[1], -1)), 1.2 * k);
  const c = flat(flame);
  const g = flat(w);
  const s = k * grown;
  const lean = (c[0] - g[0]) * 0.03;
  const p = (x: number, y: number): Pt => [c[0] + (x - y * lean) * s, c[1] + y * s];
  // Light first: short strokes that fall away on all sides
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832 + 0.2;
    const from = 6 + 0.6 * sway(i * 3.7 + pen.r() * 9);
    const to = from + 2.6 + 1.6 * (i % 2);
    pen.touch(c[0] + Math.cos(a) * from * s, c[1] + Math.sin(a) * from * s, c[0] + Math.cos(a) * (from + to) * 0.5 * s, c[1] + Math.sin(a) * (from + to) * 0.5 * s, c[0] + Math.cos(a) * to * s, c[1] + Math.sin(a) * to * s, { ink: 'lamp', w: 1.3, press: press.taper });
  }
  pen.stroke([p(-2.5, -3.4), [mix(c[0], g[0], 0.55) - 2 * s, mix(c[1], g[1], 0.66)], g, [mix(c[0], g[0], 0.55) + 2 * s, mix(c[1], g[1], 0.66)], p(2.5, -3.4)], { w: 0.75, press: press.flat });
  mass(pen, [[p(-2.2, -2.6), p(2.2, -2.6), p(2.9, 0), p(2.2, 2.8), p(-2.2, 2.8), p(-2.9, 0)]], GLOW, { w: 0.85 });
  mass(pen, [[p(-2.9, -2.4), p(-1.6, -4.4), p(1.6, -4.4), p(2.9, -2.4)]], BRASS, { w: 0.85, shade: 1.2 });
  mass(pen, [[p(-2.9, 2.6), p(2.9, 2.6), p(3.1, 4.6), p(-3.1, 4.6)]], BRASS, { w: 0.85, shade: 1.6 });
  // The flame, and one wire of the cage
  mass(pen, [[p(0, -1.9), p(0.9, 0.4), p(0.5, 1.9), p(-0.5, 1.9), p(-0.9, 0.4)]], stuff('lamp', 0.2, { on: 'white', wash: 'lamp', tone: 0.1 }), { w: 0.4 });
  pen.stroke([p(-2.7, 0.2), p(0, 0.9), p(2.7, 0.2)], { w: 0.55 });
}

export interface Sign {
  /** lower end of the pole, the hand's place on it, the end with the board */
  foot: V3;
  head: V3;
  /** the board's corners: upper left, upper right, lower right, lower left, as we see them */
  board: Pt[];
  behind: boolean;
}

/** A signpost over the right shoulder: the board goes last. */
export function signAt(b: Bones): Sign {
  const { k } = b;
  const m = turned(b.chest, 0.12, -b.pose.chest[1] * 0.6);
  const rest = at(m, 6.8 * k, 1.4 * k, 14.4 * k);
  const dir = unit(way(m, 0.06, -0.86, 0.52));
  const foot = add(rest, dir, -20 * k);
  const head = add(rest, dir, 25 * k);
  const pic = [flat(foot), flat(head)];
  const l = Math.hypot(pic[1][0] - pic[0][0], pic[1][1] - pic[0][1]) || 1;
  // The board stands across the pole. Its face is turned to us, or the word on it would be lost.
  let [ux, uy] = [(pic[1][0] - pic[0][0]) / l, (pic[1][1] - pic[0][1]) / l];
  const lean = clamp(l / (26 * k));
  [ux, uy] = [ux * lean, uy * lean - (1 - lean)];
  const n = Math.hypot(ux, uy) || 1;
  [ux, uy] = [ux / n, uy / n];
  const c = add(rest, dir, 19 * k);
  const o = flat(c);
  const [rx, ry] = uy < 0 ? [-uy, ux] : [uy, -ux];
  const corner = (x: number, y: number): Pt => [o[0] + (rx * x + (uy < 0 ? ux : -ux) * y) * k, o[1] + (ry * x + (uy < 0 ? uy : -uy) * y) * k];
  const board = [corner(-15, 5), corner(15, 5), corner(15, -5), corner(-15, -5)];
  return { foot, head, board, behind: near(head) < near(foot) };
}

export function signpost(pen: Quill, b: Bones, s: Sign): void {
  const { k } = b;
  band(pen, [flat(s.foot), along3(s.foot, s.head, 0.5), flat(s.head)], 2.6 * k, STEM);
  const [a, c, d, e] = s.board;
  const mid = (p: Pt, q: Pt, t: number, off = 0): Pt => [mix(p[0], q[0], t), mix(p[1], q[1], t) + off * k];
  mass(pen, [[a, mid(a, c, 0.4, -0.2), c, mid(c, d, 0.5), d, mid(d, e, 0.45, 0.2), e, mid(e, a, 0.5)]], BOARD, { w: 1, shade: 1.6, glaze: 0.2 });
  pen.stroke([mid(a, e, 0.5), mid(mid(a, e, 0.5), mid(c, d, 0.5), 0.12)], { w: 0.7, press: press.taper });
  pen.stroke([mid(c, d, 0.5), mid(mid(c, d, 0.5), mid(a, e, 0.5), 0.12)], { w: 0.7, press: press.taper });
}

/** White breath in the cold. `age` 0 to 1 */
export function breath(pen: Quill, from: V3, dir: V3, age: number, k: number): void {
  if (age <= 0.02 || age >= 0.98) return;
  const o = add(add(from, dir, (2 + 9 * Math.sqrt(age)) * k), [0, 0, 1], 3 * age * k);
  const [x, y] = flat(o);
  const s = (1.2 + 2.6 * age) * k;
  const w = 1.5 * (1 - age);
  for (const [dx, dy, t] of [[0, 0, 0], [1.1, -0.7, 2], [-1, -0.8, 4]]) {
    const line: Pt[] = Array.from({ length: 6 }, (_, i): Pt => {
      const a = t + i * 0.8;
      const d = s * (1 - i * 0.09);
      return [x + dx * s + Math.cos(a) * d * 0.7, y + dy * s + Math.sin(a) * d * 0.6];
    });
    pen.stroke(line, { ink: 'white', w: Math.max(0.35, w), press: press.swell });
  }
}

// ---------------------------------------------------------------- the Angler's things

const SEAT = 15.4;

/** Drawn in two goes: what is behind his legs, and what is before them. */
export function stool(pen: Quill, m: Frame, k: number, back: boolean): void {
  const p = (r: number, f: number, u: number) => at(m, r * k, (f - 1.2) * k, u * k);
  const drop = (v: V3): Pt => [v[0], v[1] * 0.766 - v[2]];
  // Three legs, and the one that counts is always the furthest
  const legs = [[-0.5, 1], [0.5 + 2.1, 0], [0.5 + 4.2, 0]].map(([a]) => a).map((a) => ({ top: p(Math.cos(a) * 3.4, Math.sin(a) * 3.4, SEAT - 1.4), end: p(Math.cos(a) * 6.6, Math.sin(a) * 6.6, 0) }));
  for (const l of legs.sort((x, y) => x.end[1] - y.end[1])) {
    if (l.end[1] < m.o[1] !== back) continue;
    band(pen, [flat(l.top), drop(l.end)], 1.7 * k, STEM);
  }
  if (back) {
    const seat = loft([ring(m, 0, -1.2 * k, SEAT * k, 6.2 * k, 6.2 * k), ring(m, 0, -1.2 * k, (SEAT - 1.8) * k, 6 * k, 6 * k)], 2);
    mass(pen, [seat.outline], STEM, { shade: 2 });
  }
}

/** The stool by itself, as it stands when he has gone. `heading`: where he looked when he sat on it. */
export function drawStool(ctx: Pen2D, paints: Paints, { x, y, scale, heading, seed = 1, frame = 0, shadow = true }: { x: number; y: number; scale: number; heading: number; seed?: number; frame?: number; shadow?: boolean }): Quill {
  const pen = new Quill(ctx, paints, { scale, seed, frame, x, y });
  if (shadow) groundShadow(pen, 1, 2, 20, 4);
  for (const back of [true, false]) stool(pen, standing(heading), 1, back);
  pen.lift();
  return pen;
}

export interface Rod {
  butt: V3;
  tip: V3;
  /** the rod as it bends, from the hand to the tip */
  curve: Pt[];
}

export function rodAt(b: Bones): Rod {
  const { pose, k } = b;
  const long = 66 * k;
  const [yaw, up] = pose.rod;
  const hand = b.wrist[1];
  const m = turned(b.ground, yaw, 0, 0, hand);
  const over = turned(b.chest, 0.1, 0, 0);
  const free = way(m, 0, Math.cos(up), Math.sin(up));
  const back = way(over, 0.02, -0.72, 0.7);
  const across = way(b.ground, 0.98, 0.12, 0.05);
  let dir = unit(between(free, back, clamp(pose.shouldered)));
  dir = unit(between(dir, across, clamp(pose.laid)));
  const butt = add(hand, dir, -7 * k);
  const bow = pose.bow * (1 - pose.shouldered);
  const spot = (t: number): V3 => {
    const p = add(hand, dir, long * t * (1 - bow * 0.16 * t));
    return [p[0], p[1], p[2] - bow * 26 * k * t * t * t];
  };
  return { butt, tip: spot(1), curve: [0, 0.2, 0.4, 0.58, 0.72, 0.84, 0.93, 1].map((t) => flat(spot(t))) };
}

export function rod(pen: Quill, b: Bones, r: Rod): void {
  const { k } = b;
  const thick = (2.1 * k * pen.k) / pen.nib;
  // Dark all along, then the cane's colour on its lit half as far as there is room for it
  pen.stroke([flat(r.butt), ...r.curve], { w: thick, press: (t) => mix(1, 0.3, Math.pow(t, 0.7)), tremble: 0.5 });
  const lit = r.curve.slice(0, 5).map(([x, y]): Pt => [x - 0.1 * k, y - 0.14 * k]);
  pen.lay([ribbon(lit, (t) => mix(1.05, 0.5, t) * k)], CANE);
  for (const i of [1, 2, 4]) {
    const [x, y] = r.curve[i];
    pen.dot(x, y, 1.5);
  }
  // The cork grip and the reel under it
  pen.lay([ribbon([flat(r.butt), flat(between(r.butt, b.wrist[1], 0.8))], 1.5 * k)], BRASS);
  const c = flat(add(between(r.butt, b.wrist[1], 1.35), [0, 0, 1], -1.6 * k));
  mass(pen, [circle(c, 1.75 * k, 10)], BRASS, { w: 0.85, shade: 1 });
  pen.dot(c[0], c[1], 1);
}

/** The line from the tip to a spot on the picture, hanging a little; and a float where it meets the water. */
export function line(pen: Quill, from: Pt, to: Pt, slack: number, k: number, float: boolean): void {
  const mid: Pt = [mix(from[0], to[0], 0.42), mix(from[1], to[1], 0.5) + slack * k];
  pen.stroke([from, mid, to], { w: 0.38, press: press.flat, tremble: 0.6 });
  if (!float) return;
  mass(pen, [capsule([to[0], to[1] - 1 * k], [to[0], to[1] + 0.4 * k], 1.15 * k, 0.9 * k)], PAPER, { w: 0.85 });
  pen.lay([capsule([to[0], to[1] - 1.6 * k], [to[0], to[1] - 0.9 * k], 0.95 * k, 0.9 * k)], stuff('ochre', 0.95));
  pen.touch(to[0], to[1] - 2 * k, to[0] + 0.1 * k, to[1] - 3 * k, to[0] + 0.3 * k, to[1] - 4 * k, { w: 0.8 });
}

/** A fish on the hook, head up, beating with its tail */
export function caught(pen: Quill, at0: Pt, k: number, t: number, grown: number): void {
  const s = k * grown;
  const beat = Math.sin(t * 13) * 0.55;
  const p = (along: number, off: number): Pt => {
    const bend = beat * along * along * 0.012;
    return [at0[0] + (off + bend * 6) * s, at0[1] + along * s];
  };
  const body = [p(0, 0), p(2.4, 1.9), p(6, 2.7), p(10, 1.7), p(13, 0.6), p(15.8, 2.8), p(16.4, 0), p(15.8, -2.8), p(13, -0.6), p(10, -1.7), p(6, -2.5), p(2.4, -1.8)];
  mass(pen, [body], SCALES, { shade: 2, w: 0.95 });
  pen.stroke([p(3.6, 2), p(4.2, 0), p(3.5, -1.9)], { w: 0.7 });
  pen.dot(...p(2, 0.5), 1.4);
  for (const [a, o] of [[6, 0.8], [7.6, 0.3], [9.2, 0.6], [6.6, -0.7], [8.4, -0.6]] as const) {
    const q = p(a, o);
    pen.touch(q[0] - 0.5 * s, q[1], q[0], q[1] + 0.6 * s, q[0] + 0.5 * s, q[1], { w: 0.5 });
  }
  pen.touch(...p(5.4, 2.5), ...p(7, 4), ...p(8, 2.6), { w: 0.8 });
}

/** An old boot, and it is not the first */
export function oldBoot(pen: Quill, at0: Pt, k: number, swing: number, grown: number): void {
  const s = k * grown;
  const c = Math.cos(swing);
  const n = Math.sin(swing);
  const p = (x: number, y: number): Pt => [at0[0] + (x * c - y * n) * s, at0[1] + (x * n + y * c) * s];
  const boot = [p(-2.4, 0), p(2.2, 0.4), p(2.4, 5.6), p(6.4, 7), p(7, 9.6), p(2, 10), p(-2.6, 10), p(-2.8, 5)];
  mass(pen, [boot], OLD, { shade: 2.4, w: 1 });
  // The sole has come away at the toe.
  mass(pen, [[p(-2.7, 10), p(2.4, 10.1), p(6.8, 10.8), p(6.6, 11.8), p(2, 11.2), p(-2.7, 11.2)]], STEM, { w: 0.8 });
  for (const y of [2, 3.6, 5.2]) pen.stroke([p(0.6, y), p(2.4, y + 0.3)], { w: 0.7, ink: 'paperShade' });
  for (const x of [-1.6, 1, 4]) pen.touch(...p(x, 11.6), ...p(x + 0.1, 13), ...p(x, 14.2 + x * 0.2), { ink: 'river', w: 1, press: press.taper });
}

/** A candle stuck to the brim of a hat, with what has run down */
export function candle(pen: Quill, base: V3, k: number, t: number, lit: number): V3 {
  const [x, y] = flat(base);
  const p = (a: number, b: number): Pt => [x + a * k, y - b * k];
  const h = 5.6;
  mass(pen, [[p(-1.2, 0), p(1.2, 0), p(1.15, h), p(-1.15, h)]], PAPER, { w: 0.85, shade: 0.9 });
  mass(pen, [[p(-2, -0.5), p(-1.4, 0.8), p(0, 0.4), p(1.5, 0.9), p(2.1, -0.5)]], PAPER, { w: 0.7 });
  const f = 0.4 * sway(t * 5);
  if (lit > 0) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.2832;
      const d = 4.6 + (i % 2);
      pen.touch(x + Math.cos(a) * d * k, y - (h + 2.4) * k + Math.sin(a) * d * k, x + Math.cos(a) * (d + 1) * k, y - (h + 2.4) * k + Math.sin(a) * (d + 1) * k, x + Math.cos(a) * (d + 2.2) * k, y - (h + 2.4) * k + Math.sin(a) * (d + 2.2) * k, { ink: 'lamp', w: 1.2, press: press.taper });
    }
    mass(pen, [[p(-0.9, h + 1.2), p(0, h + 0.5), p(0.9, h + 1.2), p(0.7 + f, h + 2.8), p(f * 2, h + 4.8), p(-0.7 + f, h + 2.6)]], GLOW, { w: 0.7 });
  }
  return add(base, [0, 0, 1], (h + 2) * k);
}

/** Snow that has settled on something */
export function snowcap(pen: Quill, over: readonly Pt[], deep: number, k: number): void {
  const n = over.length;
  const top = over.map(([x, y], i): Pt => [x, y - deep * k * Math.pow(Math.sin(((i + 0.5) / n) * Math.PI), 0.5) * (1 + 0.16 * sway(i * 1.9))]);
  const low = over.map(([x, y], i): Pt => [x, y + (0.7 + 0.8 * Math.abs(sway(i * 2.7 + 5))) * k]);
  mass(pen, [[...top, ...low.reverse()]], stuff('frost', 0.3, { wash: 'frostShade', tone: 0.2, on: 'white' }), { w: 0.8, light: 0.5 });
  const m = Math.floor(n * 0.62);
  for (let i = m; i < n - 1; i++) pen.touch(top[i][0], top[i][1] + 0.7 * deep * k, top[i][0] + 0.3 * k, top[i][1] + deep * k * 0.9, over[i][0], over[i][1], { ink: 'frostShade', w: 0.8, press: press.taper });
}

/** What a sleeper says */
export function snores(pen: Quill, from: Pt, t: number, k: number): void {
  for (const n of [0, 1, 2]) {
    const age = (((t * 0.36 + n / 3) % 1) + 1) % 1;
    const s = (1 + 2.2 * age) * k;
    const x = from[0] + (4 + 8 * age + 1.4 * Math.sin(age * 6 + n)) * k;
    const y = from[1] - (4 + 15 * age) * k;
    const w = 1.1 * Math.min(1, age * 6, (1 - age) * 3);
    if (w < 0.15) continue;
    pen.stroke([[x - s, y - s], [x + s, y - s * 1.1], [x - s, y + s], [x + s * 1.1, y + s * 0.9]], { curved: false, w, press: press.flat });
  }
}

export { edgeShade, facing, hull, plain, runs };
