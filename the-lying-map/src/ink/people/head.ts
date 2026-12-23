// Heads: faces, hair, beards. People look here first.
import { clamp, mix, type Pt } from '../curve.ts';
import { press } from '../pen.ts';
import { sway } from '../random.ts';
import type { Bones } from './bones.ts';
import { drawBonnet, drawBrim, drawHat, thrownBack, type HatState } from './hats.ts';
import { mass, type Quill } from './lay.ts';
import { stuff } from './look.ts';
import { add, at, capsule, circle, dot, facing, flat, hull, unit, way, type V3 } from './space.ts';

/** The skull is a ball, its middle this far above the neck; the chin a smaller one before and below it. */
const SKULL = 8.7;
const R = 6.5;
const JAW = { f: 1.3, u: 4.3, r: 4.55 };
const VIEW: V3 = [0, Math.sqrt(1 - 0.36 * 0.36), 0.36];

/** That part of a ball which lies within `reach` of an axis, as far as we see it. Hidden edge points go to the rim. */
function patch(c: V3, r: number, axis: V3, reach: number, n = 24): Pt[] {
  const side = unit(add(VIEW, axis, -dot(VIEW, axis)));
  const other: V3 = [axis[1] * side[2] - axis[2] * side[1], axis[2] * side[0] - axis[0] * side[2], axis[0] * side[1] - axis[1] * side[0]];
  const cos = Math.cos(reach);
  const sin = Math.sin(reach);
  const mid = flat(c);
  return Array.from({ length: n }, (_, i): Pt => {
    const a = (i / n) * 6.2832;
    const [p, q] = [Math.cos(a) * sin, Math.sin(a) * sin];
    const d: V3 = [axis[0] * cos + side[0] * p + other[0] * q, axis[1] * cos + side[1] * p + other[1] * q, axis[2] * cos + side[2] * p + other[2] * q];
    const deep = dot(d, VIEW);
    // The picture of a ball is round here, so depth is taken out of the direction, not squeezed.
    const x = d[0];
    const y = -(d[2] - VIEW[2] * deep) / VIEW[1];
    const k = deep < 0 ? 1 / (Math.hypot(x, y) || 1) : 1;
    return [mid[0] + x * k * r, mid[1] + y * k * r];
  });
}

/** Whether we look at the back of the head. A beard is then before a chest that we do not see. */
export const averted = (b: Bones) => facing(b.head.f) < -0.18;

export function drawBeard(pen: Quill, b: Bones): void {
  const { look } = b;
  const k = b.k * look.head;
  const p3 = (r: number, f: number, u: number) => at(b.head, r * k, f * k, u * k);
  const p = (r: number, f: number, u: number): Pt => flat(p3(r, f, u));
  const tip = p(0.4, 6.2, -5.4);
  const shape = [...circle(flat(p3(0, JAW.f + 0.6, JAW.u - 0.4)), 5 * k), ...circle(tip, 1.5 * k), ...[-1, 1].flatMap((s) => circle(p(s * 4.6, 1.6, 5.4), 1.7 * k))];
  const outline = hull(shape);
  // Its edge is a little ragged.
  const ragged = outline.flatMap((q, i): Pt[] => {
    const w = outline[(i + 1) % outline.length];
    const [dx, dy] = [w[0] - q[0], w[1] - q[1]];
    const l = Math.hypot(dx, dy);
    const parts = Math.max(1, Math.round(l / (1.9 * k)));
    return Array.from({ length: parts }, (_, j): Pt => {
      const t = j / parts;
      const out = (q[1] + dy * t > flat(p3(0, 0, 4))[1] ? 0.42 : 0.1) * k * ((i + j) % 2 ? 1 : -0.4);
      return [q[0] + dx * t + (dy / l) * out, q[1] + dy * t - (dx / l) * out];
    });
  });
  mass(pen, [ragged], look.hairs, { shade: 2.2 });
  const root = p(0, 3, 4);
  for (let i = 0; i < 7; i++) {
    const s = (i - 3) / 3;
    const a: Pt = [root[0] + s * 4 * k, root[1] + (0.6 + 0.8 * Math.abs(sway(i * 3))) * k];
    const e: Pt = [mix(root[0] + s * 4 * k, tip[0], 0.72), mix(root[1], tip[1], 0.95 - 0.4 * Math.abs(s))];
    pen.touch(a[0], a[1], a[0] + 0.3 * k, mix(a[1], e[1], 0.6), e[0], e[1], { w: 0.55, press: press.taper });
  }
}

/** Draws the head with all that is on it. Gives back where a candle would stand on the hat. */
export function drawHead(pen: Quill, b: Bones, state: HatState): V3 {
  const { look } = b;
  const k = b.k * look.head;
  const m = b.head;
  const p3 = (r: number, f: number, u: number) => at(m, r * k, f * k, u * k);
  const p = (r: number, f: number, u: number): Pt => flat(p3(r, f, u));
  const ahead = facing(m.f);
  const skull = p3(0, 0.2, SKULL);
  const bearded = look.beard === 'full';
  const sides = [-1, 1].map((s) => facing(way(m, s, 0, 0)));

  const hair = () => {
    if (look.hair === 'none') return;
    const c = flat(p3(0, -0.7, SKULL - 0.2));
    const curl = look.hair === 'curls' ? 0.62 : 0.16;
    const size = look.hair === 'ring' ? 6.1 : 6.75;
    const n = 30;
    const ball = Array.from({ length: n }, (_, i): Pt => {
      const a = (i / n) * 6.2832;
      const d = (size + curl * Math.abs(Math.sin(a * 5.5 + 0.8)) + 0.2 * sway(i * 1.7)) * k;
      return [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d];
    });
    if (look.hair === 'ring') {
      // Bald above, a wreath below
      mass(pen, [ball], look.skin, { shade: 1.6 });
      const round = [-1.25, -0.8, -0.35, 0.35, 0.8, 1.25].map((a) => p(Math.sin(a) * 6.1, -Math.cos(a) * 5.4 - 0.6, 6.4 + 0.5 * Math.cos(a * 5)));
      const tufts = round.slice(1).map((q, i) => capsule(round[i], q, 2.1 * k, 2.1 * k));
      mass(pen, ahead > 0.35 ? [tufts[0], tufts[4]] : tufts, look.hairs, { shade: 1.6 });
      return;
    }
    const shapes: Pt[][] = [ball];
    if (look.hair === 'bun') {
      const bun = circle(p(0, -6.4, 12.4), 3.5 * k, 14);
      if (ahead > 0) mass(pen, [bun], look.hairs, { shade: 1.4 });
    }
    if (look.hair === 'long') shapes.push(capsule(p(0, -2, 6), p(0, -3.4, -2.4), 5.6 * k, 5.2 * k));
    else if (look.hair !== 'bun') shapes.push(circle(p(0, -3, 5), 4.4 * k));
    mass(pen, shapes, look.hairs, { shade: 2, gap: 1.3 });
    // A few locks, so that it is hair and not a helmet
    const bare = look.hat === 'none';
    for (let i = 0; i < (bare ? 9 : 5); i++) {
      if (bare) {
        // Combed from the crown down
        const a = -Math.PI * (0.06 + (0.88 * (i + 0.5)) / 9);
        const from: Pt = [c[0] + Math.cos(a) * 2.4 * k, c[1] - 3.6 * k];
        const to: Pt = [c[0] + Math.cos(a) * 6 * k, c[1] + (Math.sin(a) * 4 + 3.4 * (1 - Math.abs(Math.sin(a)))) * k];
        pen.touch(from[0], from[1], mix(from[0], to[0], 0.7), from[1] - 1 * k, to[0], to[1], { w: 0.55, press: press.taper });
        continue;
      }
      const a = 0.35 + i * 0.6 + 0.15 * sway(i * 3.1);
      const d = (3.6 + 1.6 * Math.abs(sway(i * 2.3 + 9))) * k;
      const x = c[0] + Math.cos(a) * d;
      const y = c[1] + Math.sin(a) * d;
      pen.touch(x, y, x + 1.3 * k, y + 0.2 * k, x + 0.7 * k, y + 1.5 * k, { w: 0.55, press: press.taper });
    }
    if (look.hair === 'bun' && ahead <= 0) mass(pen, [circle(p(0, -6.4, 12.4), 3.5 * k, 14)], look.hairs, { shade: 1.4 });
    if (look.hair === 'plait' && ahead < 0.2) plait(pen, b, k);
  };

  const face = () => {
    const axis = bearded ? unit(way(m, 0, 1, 0.02)) : unit(way(m, 0, 1, -0.34));
    const shape = pen.thin(patch(skull, R * k, axis, look.hair === 'none' || look.hair === 'ring' ? 1.3 : bearded ? 1.02 : 1.14));
    const j = circle(flat(p3(0, JAW.f, JAW.u)), JAW.r * k, 16);
    // The hairline is no line; only where the face meets the air there is one.
    const mid = flat(skull);
    const rim = (x: number, y: number) => (Math.hypot(x - mid[0], y - mid[1]) > R * k * 0.975 ? 1 : 0);
    pen.stroke(shape, { closed: true, curved: false, w: 1.8, light: 0.4, press: press.flat, tremble: 0.5, weight: rim });
    if (!bearded) pen.stroke(j, { closed: true, curved: false, w: 1.8, light: 0.4, press: press.flat, tremble: 0.5 });
    else if (!averted(b)) drawBeard(pen, b);
    pen.lay(bearded ? [shape] : [j, shape], look.skin);
    if (!bearded) {
      // Shade under the cheek is a wash: strokes would be stubble.
      const low = Array.from({ length: 9 }, (_, i): Pt => { const a = -0.35 + i * 0.26; return [Math.cos(a), Math.sin(a)]; });
      const [x, y] = flat(p3(0, JAW.f, JAW.u));
      const r = JAW.r * k;
      pen.wash([...low.map(([c, d]): Pt => [x + c * r, y + d * r]), ...low.reverse().map(([c, d]): Pt => [x - 0.24 * r + c * r * 0.86, y - 0.26 * r + d * r * 0.9])], { pigment: 'sienna', tone: 0.42, rim: 0, slip: [0, 0], loose: 0.1 });
    }
  };

  const ear = (s: number) => {
    const c = p(s * 5.9, -1.9, 6.5);
    const d = p(s * 5.7, -1.5, 5.4);
    mass(pen, [hull([...circle(c, 1.4 * k, 16), ...circle(d, 0.7 * k, 10)])], look.skin, { w: 0.7, shade: 0 });
    // Its fold only where there is room for it; smaller, it makes the ear a box.
    if (pen.k * k > 3) pen.touch(c[0] - 0.4 * k, c[1] - 0.35 * k, c[0] + 0.7 * k, c[1] - 0.6 * k, c[0] + 0.1 * k, c[1] + 0.7 * k, { w: 0.5 });
  };

  const pencil = () => {
    if (!look.pencil) return;
    // Stuck through the bun, where it has been looked for all morning
    const dir = unit(way(m, 0.86, 0.1, 0.55));
    const c = p3(0, -6.2, 12.8);
    const spot = (d: number) => flat(add(c, dir, d * k));
    const stick = (from: number, to: number, ink: 'ochre' | 'cream' | 'graphite') => pen.stroke([spot(from), spot(to)], { w: (0.95 * k * pen.k) / pen.nib, ink, press: press.flat, curved: false });
    pen.stroke([spot(-5.4), spot(5.6)], { w: (0.95 * k * pen.k) / pen.nib + 1.1, press: press.flat, curved: false });
    stick(-5.4, 3.9, 'ochre');
    stick(4, 5.6, 'cream');
    pen.stroke([spot(5.2), spot(6.2)], { w: (0.6 * k * pen.k) / pen.nib, press: press.taper, curved: false });
    if (ahead <= 0.3) pen.lay([circle(p(0, -6.4, 12.4), 2.7 * k, 14)], look.hairs);
  };
  // Looking up, she has it in her neck, behind everything.
  const nape = ahead > 0 && m.f[2] > 0.4;
  if (nape) pencil();
  const bonnet = look.hat === 'bonnet';
  const back = thrownBack(b) && ahead > 0;
  let brim: V3 = m.o;
  if (back) brim = drawHat(pen, b, k, SKULL, state);
  if (!averted(b)) {
    hair();
    if (bonnet) drawBonnet(pen, b, k, SKULL);
    if (look.hair !== 'long' && !bonnet) [-1, 1].forEach((s, i) => sides[i] <= 0.35 && sides[i] > -0.4 && ahead > 0.3 && ear(s));
    face();
    if (look.hair !== 'long' && !bonnet) [-1, 1].forEach((s, i) => sides[i] > 0.35 && ear(s));
    if (look.beard === 'whiskers') for (const s of [-1, 1]) if (facing(way(m, s * 0.8, 0.6, 0)) > 0.1) mass(pen, [capsule(p(s * 5.3, 1.6, 5.8), p(s * 4.6, 3.2, 2.6), 1.2 * k, 1.9 * k)], look.hairs, { shade: 1.2 });
    features(pen, b, k);
    if (back) drawBrim(pen, b, k, SKULL);
  } else {
    face();
    hair();
    if (bonnet) drawBonnet(pen, b, k, SKULL);
    else [-1, 1].forEach((s, i) => sides[i] > -0.1 && ear(s));
  }
  if (!nape) pencil();
  if (back) return brim;
  return drawHat(pen, b, k, SKULL, state);
}

function plait(pen: Quill, b: Bones, k: number): void {
  const m = b.chest;
  const beads = Array.from({ length: 6 }, (_, i) => flat(add(at(m, 0, (-5.6 - 0.2 * i) * b.k, (15.4 - i * 2.9) * b.k), b.head.r, 0.4 * sway(i) * k)));
  mass(pen, beads.map((c, i) => circle(c, (1.9 - i * 0.16) * b.k, 10)), b.look.hairs, { shade: 1 });
  for (const [x, y] of beads) pen.touch(x - 1.4 * b.k, y - 0.6 * b.k, x, y + 0.9 * b.k, x + 1.4 * b.k, y - 0.5 * b.k, { w: 0.6 });
}

/** Two eyes, a nose, a mouth. As little as it takes: at this size every line is a feeling. */
function features(pen: Quill, b: Bones, k: number): void {
  const { look, pose } = b;
  const m = b.head;
  const p3 = (r: number, f: number, u: number) => at(m, r * k, f * k, u * k);
  const p = (r: number, f: number, u: number): Pt => flat(p3(r, f, u));
  const px = pen.k * k;
  const front = clamp(facing(m.f));
  for (const s of [-1, 1]) {
    if (facing(way(m, s * 0.66, 0.74, -0.1)) < 0.25) continue;
    pen.wash(circle(p(s * 3.8, 4.7, 4.9), 1.4 * k, 8), { pigment: 'rose', tone: 0.5, rim: 0, slip: [0, 0], loose: 0.2 });
  }
  // The nose is a small thing of its own that grows out of the face: open above, closed below.
  if (facing(m.f) > -0.12) {
    const root = p(0, 5.7, 6.7);
    const tip = p(0, 6.1 + look.nose, 5.35 + 0.35 * front);
    const shape = capsule(root, tip, 0.65 * k, (1.05 - 0.15 * front) * k);
    const reach = Math.max(1.6 * k, Math.hypot(tip[0] - root[0], tip[1] - root[1]) + 0.5 * k);
    pen.stroke(shape, {
      closed: true, curved: false, w: 1.5, light: 0.5, press: press.flat, tremble: 0.4,
      weight: (x, y) => clamp((Math.hypot(x - root[0], y - root[1]) / reach - 0.35) * 2.4) * (y < tip[1] ? 1 - 0.5 * front : 1),
    });
    pen.lay([shape], look.skin);
  }
  const old = look.stoop > 0.12;
  for (const s of [-1, 1]) {
    const v = facing(way(m, s * 0.44, 0.9, 0));
    if (v < 0.1) continue;
    const e = p(s * 2.55 + pose.gaze[0] * 0.5, 5.45, 6.7 + pose.gaze[1] * 0.5);
    const open = 1 - clamp(pose.blink);
    if (open < 0.4) {
      pen.touch(e[0] - 0.9 * k, e[1] - 0.05 * k, e[0], e[1] + 0.55 * k, e[0] + 0.9 * k, e[1] - 0.05 * k, { w: 0.85, press: press.even });
    } else {
      const h = (old ? 0.5 : 0.62) * k * open;
      pen.stroke([[e[0], e[1] - h], [e[0] + 0.05 * k, e[1] + h * 0.2], [e[0], e[1] + h]], { w: Math.max(1.35, (1.28 * px) / pen.nib) * mix(0.72, 1, clamp(v * 1.6)), press: press.flat, tremble: 0.3 });
    }
    const up = 8.7 + pose.brow * 1.1;
    const q = p(s * 1.4, 5.9, up + Math.min(0, pose.brow) * 0.9);
    const w = p(s * 3.8, 4.9, up - 0.2);
    pen.touch(q[0], q[1], (q[0] + w[0]) / 2, (q[1] + w[1]) / 2 - 0.5 * k, w[0], w[1], { w: bearded(look.beard) ? 1.7 : 0.8, ink: bearded(look.beard) ? 'cream' : 'ink', press: press.even });
    if (bearded(look.beard)) pen.touch(q[0], q[1] + 0.35 * k, (q[0] + w[0]) / 2, (q[1] + w[1]) / 2 - 0.1 * k, w[0], w[1] + 0.35 * k, { w: 0.6 });
    if (look.spectacles) {
      const lens = circle(e, 1.95 * k, 14).map(([x, y]): Pt => [e[0] + (x - e[0]) * mix(0.55, 1, clamp(v * 1.3)), y]);
      pen.wash(lens, { pigment: 'frostShade', tone: 0.3, rim: 0, slip: [0, 0], loose: 0 });
      pen.stroke(lens, { closed: true, curved: false, w: 0.75, press: press.flat });
      const side = facing(way(m, s, 0, 0));
      if (side > 0.1) {
        const [a, z] = [p(s * 4.2, 4.6, 6.9), p(s * 5.9, -1, 7.2)];
        pen.stroke([a, z], { w: 0.65 });
      }
    }
  }
  if (look.spectacles && front > 0.3) {
    const [a, z] = [p(-0.9, 6, 6.9), p(0.9, 6, 6.9)];
    pen.touch(a[0], a[1], (a[0] + z[0]) / 2, a[1] - 0.7 * k, z[0], z[1], { w: 0.7 });
  }
  if (look.beard === 'full' || look.beard === 'moustache') {
    const wings: Pt[][] = [];
    for (const s of [-1, 1]) {
      if (facing(way(m, s * 0.5, 0.86, 0)) < -0.05) continue;
      wings.push(hull([...circle(p(s * 0.9, 6.5, 3.9), 1.2 * k, 8), ...circle(p(s * 2.9, 5.5, 3), 1.15 * k, 8), ...circle(p(s * 4.6, 4.2, 1.9), 0.45 * k, 6)]));
    }
    if (wings.length) mass(pen, wings, look.beard === 'full' ? { ...look.hairs, ground: stuff('cream', 0.3, { on: 'white' }).ground, wash: 'cream' } : look.hairs, { w: 0.85 });
    for (const w of wings) pen.touch(w[0][0], w[0][1], w[Math.floor(w.length / 3)][0], w[Math.floor(w.length / 3)][1] - 0.6 * k, w[Math.floor(w.length / 2)][0], w[Math.floor(w.length / 2)][1], { w: 0.5, press: press.taper });
    if (pose.gape < 0.3) return;
  }
  mouth(pen, b, k);
}

const bearded = (beard: string) => beard === 'full';

/** The mouth lies on the chin's ball. */
function mouth(pen: Quill, b: Bones, k: number): void {
  const { pose } = b;
  const m = b.head;
  const c = at(m, 0, JAW.f * k, JAW.u * k);
  const spread = pose.gape > 0.4 ? 0.2 : 0.38;
  const line: Pt[] = [];
  for (let i = -2; i <= 2; i++) {
    const a = (i / 2) * spread;
    // Well below the nose, or the two of them make a moustache
    const up = -0.46 + (Math.abs(i) / 2) * pose.smile * 0.3;
    const d = way(m, Math.sin(a) * Math.cos(up), Math.cos(a) * Math.cos(up), Math.sin(up));
    if (facing(d) > 0.02) line.push(flat(add(c, d, JAW.r * k * 1.01)));
    else if (i === 0) return;
  }
  if (line.length < 2) return;
  if (pose.gape <= 0.15) {
    pen.stroke(line, { w: 0.85, press: press.even, tremble: 0.5 });
    return;
  }
  const [x, y] = line[Math.floor(line.length / 2)];
  const h = (0.5 + 1.1 * pose.gape) * k;
  const w = (0.7 + 0.5 * (1 - pose.gape)) * k * mix(0.6, 1, clamp(facing(m.f)));
  const o = circle([0, 0], 1, 12).map(([a, z]): Pt => [x + a * w, y + h * 0.4 + z * h]);
  pen.lay([o], stuff('oxblood', 0.95, { wash: 'ink', tone: 0.4 }));
  pen.stroke(o, { closed: true, w: 0.7, press: press.flat });
}
