// Mill, chapel, bridge, and the small wooden and stone things that people leave in fields.
import { along, blob, clamp, cornersOf, ease, face, mix, part, smooth, swellFrom, type Face, type Pt } from '../curve.ts';
import { tint, type Pigment } from '../paints.ts';
import { press, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { cushion, foot, groundShadow, SUMMER } from './plants.ts';
import { at, boards, chimney, door, line, long, pane, plane, quoins, stonework, tiles, underEaves } from './surfaces.ts';

/** A squared timber or a pole between two points, seen from the side: colour, two edges, grain. */
export function timber(pen: Pen, a: Pt, b: Pt, wide: number, { pigment = 'wood' as Pigment, dark = 0, end = true } = {}): void {
  const { r } = pen;
  if (wide * pen.k < 2.4) {
    line(pen, a, b, { w: Math.max(1, (wide * pen.k) / pen.nib) });
    return;
  }
  const l = long(a, b) || 1;
  const nx = (-(b[1] - a[1]) / l) * wide * 0.5;
  const ny = ((b[0] - a[0]) / l) * wide * 0.5;
  // The lit edge is the one that looks up or to the left.
  const flip = nx * -0.62 + ny * -0.785 < 0 ? -1 : 1;
  const lit = (p: Pt, k = 1): Pt => [p[0] + nx * flip * k, p[1] + ny * flip * k];
  const dim = (p: Pt, k = 1): Pt => [p[0] - nx * flip * k, p[1] - ny * flip * k];
  const mid = along(a, b, r.between(0.35, 0.65));
  const bow = r.between(-0.12, 0.12);
  const shape = [lit(a), lit(mid, 1 + bow), lit(b), dim(b), dim(mid, 1 - bow), dim(a)];
  pen.body(shape, tint(pigment, 0.45 + 0.3 * dark));
  pen.wash(shape, { pigment, tone: 0.35 + 0.3 * dark, rim: 0.4, slip: [0.4, 0.3] });
  pen.stroke([lit(a), lit(mid, 1 + bow), lit(b)], { w: 0.75, press: press.even, dry: 0.1 });
  pen.stroke([dim(a), dim(mid, 1 - bow), dim(b)], { w: 1.3, press: press.even });
  if (end) {
    pen.stroke([lit(a), dim(a)], { w: 0.9 });
    pen.stroke([lit(b), dim(b)], { w: 0.9 });
  }
  const lines = Math.min(3, Math.floor((wide * pen.k) / 3));
  for (let i = 0; i < lines; i++) {
    const k = mix(-0.75, 0.3, (i + 0.5) / lines);
    const s = r.between(0, 0.45);
    const e = r.between(0.55, 1);
    pen.stroke([lit(along(a, b, s), k), lit(along(a, b, (s + e) / 2), k + 0.08), lit(along(a, b, e), k)], { w: 0.46 + 0.2 * dark, press: press.swell, dry: 0.4 });
  }
}

const MILL_AXLE: Pt = [-31, -22];

const mill: Picture = {
  box: [-63, -96, 71, 9],
  spots: { axle: MILL_AXLE, smoke: [22.5, -92] },
  draw(pen) {
    const { r } = pen;
    const L = -12;
    const R = 22;
    const D = 32;
    const H = 50;
    const S = 20; // stone up to here, boards above
    const top = 72;
    groundShadow(pen, R + 12, -6, 34, 9, 1.1);
    const f = face(at(L, H, 0), at(R, H, 0), at(R, 0, 0), at(L, 0, 0));
    const side = face(at(R, H, 0), at(R, H, D), at(R, 0, D), at(R, 0, 0));
    const cx = (L + R) / 2;
    chimney(pen, 16, -80, 6, 6.6, { pigment: 'tile' });

    // The race: a wooden gutter on legs that brings the water, behind the wheel.
    timber(pen, [-45, 0], [-45.6, -43], 2.4, { dark: 0.4 });
    timber(pen, [-52, 2], [-52.6, -43], 2.4);
    timber(pen, [-52, -20], [-45, -34], 1.4, { dark: 0.3 });
    const trough = [at(-57, 47.6, 0), at(L, 46, 0), at(L, 41, 0), at(-57, 42.6, 0)];
    pen.wash([[-57, -48.5], [L, -47.4], [L, -46], [-57, -47.4]], { pigment: 'water', tone: 0.9, slip: [0, 0] });
    plane(pen, trough, { pigment: 'wood', tone: 0.55 });
    boards(pen, face(trough[0], trough[1], trough[2], trough[3]), 3, { lying: true, pigment: 'bark' });
    pen.stroke(trough, { closed: true, curved: false, w: 1.1, light: 0.3, press: press.flat });
    for (const x of [-49, -37, -25]) line(pen, [x, -48.4], [x, -41.6], { w: 1.2 });

    // Walls
    plane(pen, cornersOf(side), { pigment: 'wood', tone: 0.45, dark: 0.75 });
    boards(pen, part(side, 0, 0, 1, 1 - S / H), 9, { lying: true, dark: 0.8 });
    stonework(pen, part(side, 0, 1 - S / H, 1, 1), { much: 0.6, dark: 0.7 });
    pen.hatch(cornersOf(side), { angle: 1.25, gap: 1.35, w: 0.54, dark: () => 0.66 });
    pane(pen, part(side, 0.36, 0.2, 0.62, 0.4), 2, 2);
    pane(pen, part(side, 0.36, 0.68, 0.62, 0.86), 2, 2);
    line(pen, at(R, 0, 0), at(R, 0, D), { w: 1.4 });
    line(pen, at(R, 0, D), at(R, H, D), { w: 1.3 });
    const gable = [at(L, H, 0), at(cx, top, 0), at(R, H, 0)];
    plane(pen, [at(L, S, 0), ...gable, at(R, S, 0)], { pigment: 'oldWood', tone: 0.4 });
    plane(pen, cornersOf(part(f, 0, 1 - S / H, 1, 1)), { pigment: 'stone', tone: 0.36 });
    boards(pen, part(f, 0, 0, 1, 1 - S / H), 9, { lying: true, pigment: 'wood' });
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      line(pen, along(gable[0], gable[1], t), along(gable[2], gable[1], t), { w: 0.6 }, 0);
    }
    stonework(pen, part(f, 0, 1 - S / H, 1, 1), { much: 0.5 });
    quoins(pen, part(f, 0, 1 - S / H, 1, 1), 1, 5, 0.16);
    line(pen, at(L, S, 0), at(R, S, 0), { w: 1.3 });
    line(pen, at(L, 0, 0), at(R, 0, 0), { w: 1.3 });
    line(pen, at(R, 0, 0), at(R, H, 0), { w: 1.3 });
    line(pen, at(L, 0, 0), at(L, H, 0), { w: 0.95 });
    door(pen, part(f, 0.46, 0.7, 0.76, 0.995), { pigment: 'river', arch: 0.08 });
    pane(pen, part(f, 0.2, 0.24, 0.44, 0.44), 2, 2);
    pane(pen, part(f, 0.6, 0.24, 0.84, 0.44), 2, 2);

    // Roof with its overhang
    const slope = face(at(cx, top + 2, -4), at(cx, top + 2, D + 1), at(R + 4, H - 2.6, D + 1), at(R + 4, H - 2.6, -4));
    plane(pen, cornersOf(slope), { pigment: 'tile', tone: 0.62, dark: 0.36, bloom: 0.8 });
    tiles(pen, slope, 8, { much: 0.52, dark: 0.5, pigment: 'road' });
    pen.hatch(cornersOf(slope), { angle: 0.95, gap: 1.5, w: 0.48, dark: (x, y) => clamp(0.16 + (x - 10) * 0.013 + (y + 70) * 0.012) });
    line(pen, slope(0, 0), slope(1, 0), { w: 1.5 });
    line(pen, slope(1, 0), slope(1, 1), { w: 1.3 });
    line(pen, slope(0, 1), slope(1, 1), { w: 1.6 });
    for (const [b, dark] of [[at(L - 4, H - 2.6, -4), false], [at(R + 4, H - 2.6, -4), true]] as const) {
      const a = slope(0, 0);
      const lip: Pt[] = [a, b, [b[0] + (dark ? -1.5 : 1.5), b[1] + 2.2], [a[0], a[1] + 4]];
      pen.body(lip, tint('wood', dark ? 0.75 : 0.42));
      pen.stroke(lip, { closed: true, curved: false, w: dark ? 1.1 : 0.9, press: press.flat });
    }

    // The hoist under the gable: a little house on brackets, a rope, a sack on its way up.
    const h = face([cx - 5.4, -72], [cx + 4.6, -72], [cx + 4.6, -59], [cx - 5.4, -59]);
    timber(pen, [cx - 5, -58.4], [cx - 1, -52], 1.2, { dark: 0.4 });
    timber(pen, [cx + 4.2, -58.4], [cx + 1, -52], 1.2, { dark: 0.6 });
    plane(pen, cornersOf(h), { pigment: 'wood', tone: 0.6 });
    boards(pen, h, 4, { pigment: 'bark' });
    const dark = part(h, 0.24, 0.22, 0.76, 0.94);
    pen.body(cornersOf(dark), tint('ink', 0.8));
    pen.stroke(cornersOf(h), { closed: true, curved: false, w: 1, light: 0.3, press: press.flat });
    const cap: Pt[] = [[cx - 7.2, -71], [cx - 0.4, -78.4], [cx + 6.6, -71]];
    pen.body(cap, tint('tile', 0.85));
    pen.wash(cap, { pigment: 'road', tone: 0.4, slip: [0.8, 0.4] });
    pen.stroke(cap, { closed: true, curved: false, w: 1.15, press: press.flat, light: 0.25 });
    const sway = r.between(-0.5, 0.5);
    pen.stroke([[cx - 0.4, -62], [cx - 0.3 + sway * 0.5, -48], [cx - 0.4 + sway, -36.6]], { w: 0.75, press: press.flat });
    const sack = smooth([[cx - 0.8 + sway, -36.4], [cx - 3 + sway, -33.6], [cx - 3.4 + sway, -29.4], [cx - 1.6 + sway, -27.4], [cx + 1.4 + sway, -27.4], [cx + 2.8 + sway, -29.8], [cx + 2.2 + sway, -33.8], [cx + 0.2 + sway, -36.4]], true, 4);
    pen.body(sack, tint('ochre', 0.25));
    pen.wash(sack, { pigment: 'ochre', tone: 0.4, slip: [1.2, 0.8], rim: 0.6 });
    pen.stroke(sack, { closed: true, w: 1, light: 0.5, press: press.flat });
    pen.hatch(sack, { angle: 1.2, gap: 1, w: 0.5, bow: -0.2, dark: (x) => clamp((x - cx) * 0.25) });

    // The wall behind the wheel, dark and wet, and the pit it turns in.
    const wall = [at(-46, 10, 3), at(L, 10, 3), at(L, 0, 3), at(-46, 0, 3)];
    plane(pen, wall, { pigment: 'stone', tone: 0.5, dark: 0.45 });
    stonework(pen, face(wall[0], wall[1], wall[2], wall[3]), { much: 0.6, dark: 0.5, size: 3.4 });
    pen.hatch(wall, { angle: 1.1, gap: 1.2, w: 0.52, dark: (x) => 0.5 + 0.3 * ease(-36, -14, x) });
    pen.stroke(wall, { closed: true, curved: false, w: 1.1, light: 0.3, press: press.flat });
    const pit = smooth([[-52, 1], [-46, 4.4], [-31, 6], [-16, 4.6], [-9, 1], [-14, -1.6], [-31, -2.6], [-48, -1.6]], true, 5);
    pen.body(pit, tint('water', 0.8));
    pen.wash(pit, { pigment: 'river', tone: 0.5, rim: 0.7, slip: [0, 0], bloom: 0.6 });
    for (let i = 0; i < 7; i++) {
      const x = r.between(-46, -20);
      const y = r.between(0, 4);
      pen.stroke([[x, y], [x + 4, y + 0.8], [x + r.between(7, 11), y]], { ink: 'river', w: 0.9, press: press.swell });
    }
    pen.stroke(pit, { closed: true, w: 1, light: 0.4, press: press.flat });
    foot(pen, 4, 1, 34, 4.5);
    foot(pen, 42, -10, 18, 4);
    foot(pen, -52, 3, 12, 4);
  },
};

/** The mill's wheel, seen straight on. No side of it is darker than another, because it turns. Its zero is the axle. */
const millWheel: Picture = {
  box: [-24, -24, 24, 24],
  draw(pen) {
    const { r } = pen;
    const n = 12;
    const spin = (a: number, d: number): Pt => [Math.cos(a) * d, Math.sin(a) * d];
    const ring = (d: number): Pt[] => Array.from({ length: 40 }, (_, i) => spin((i / 40) * 6.2832, d));
    // Buckets
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * 6.2832 + r.between(-0.01, 0.01);
      const p = [spin(a, 16.4), spin(a + 0.1, 22), spin(a + 0.19, 21.6), spin(a + 0.07, 16.2)];
      pen.body(p, tint('bark', 0.75));
      pen.wash(p, { pigment: 'bark', tone: r.between(0.2, 0.5), rim: 0.4, slip: [0, 0] });
      pen.stroke(p, { closed: true, curved: false, w: 0.8, press: press.flat });
    }
    for (let i = 0; i < n / 2; i++) {
      const a = (i / n) * 6.2832;
      const b = a + 3.14159;
      const [p, q] = [spin(a, 18.6), spin(b, 18.6)];
      const nx = -Math.sin(a) * 0.95;
      const ny = Math.cos(a) * 0.95;
      const bar: Pt[] = [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]];
      pen.body(bar, tint('wood', 0.6));
      pen.stroke([bar[0], bar[1]], { w: 0.85 });
      pen.stroke([bar[2], bar[3]], { w: 0.85 });
      pen.stroke([along(p, q, r.between(0.05, 0.15)), along(p, q, r.between(0.3, 0.45))], { w: 0.45, dry: 0.4 });
      pen.stroke([along(p, q, r.between(0.55, 0.65)), along(p, q, r.between(0.8, 0.95))], { w: 0.45, dry: 0.4 });
    }
    // Rims: made of curved pieces, bolted.
    for (const [outer, inner] of [[20, 17], [10.4, 8.4]]) {
      const o = ring(outer);
      const i2 = ring(inner);
      const band = [...o, o[0], i2[0], ...i2.slice().reverse()];
      pen.body(band, tint('wood', 0.62));
      pen.wash(band, { pigment: 'bark', tone: 0.3, rim: 0, slip: [0, 0] });
      pen.stroke(o, { closed: true, w: 1.05, press: press.flat });
      pen.stroke(i2, { closed: true, w: 0.95, press: press.flat });
      const joints = outer > 12 ? n : 6;
      for (let i = 0; i < joints; i++) {
        const a = ((i + 0.5) / joints) * 6.2832;
        pen.stroke([spin(a, inner), spin(a, outer)], { w: 0.7, press: press.flat });
        const b = spin(a + 0.09, (inner + outer) / 2);
        const c = spin(a - 0.09, (inner + outer) / 2);
        pen.dot(b[0], b[1], 0.7);
        pen.dot(c[0], c[1], 0.7);
      }
    }
    const hub = ring(3.4);
    pen.body(hub, tint('bark', 0.8));
    pen.stroke(hub, { closed: true, w: 1.2, press: press.flat });
    pen.stroke(ring(1.5), { closed: true, w: 1, press: press.flat });
    pen.dot(0, 0, 1.2);
  },
};

const chapel: Picture = {
  box: [-50, -91, 73, 8],
  spots: { bell: [-31, -61] },
  draw(pen) {
    const { r } = pen;
    const L = -26;
    const R = 26;
    const D = 26;
    const H = 24;
    const top = 47;
    groundShadow(pen, R + 10, -3, 34, 8, 1.1);
    const f = face(at(L, H, 0), at(R, H, 0), at(R, 0, 0), at(L, 0, 0));
    const side = face(at(R, H, 0), at(R, H, D), at(R, 0, D), at(R, 0, 0));
    const gable = [at(R, 0, 0), at(R, H, 0), at(R, top, D / 2), at(R, H, D), at(R, 0, D)];

    // East end with its large window, in the shade
    plane(pen, gable, { pigment: 'stone', tone: 0.5, dark: 0.75 });
    stonework(pen, side, { much: 0.5, dark: 0.6 });
    pen.hatch(gable, { angle: 1.25, gap: 1.3, w: 0.54, dark: (x) => 0.55 + (x - R) * 0.014, cross: 0.78 });
    pane(pen, part(side, 0.3, 0.02, 0.7, 0.62), 3, 2, { arch: 0.34 });
    line(pen, at(R, 0, 0), at(R, 0, D), { w: 1.4 });
    line(pen, at(R, 0, D), at(R, H, D), { w: 1.3 });

    plane(pen, cornersOf(f), { pigment: 'stone', tone: 0.32 });
    stonework(pen, f, { much: 0.38 });
    underEaves(pen, f, 0.22, 0.7);
    line(pen, at(L, 0, 0), at(R, 0, 0), { w: 1.3 });
    line(pen, at(R, 0, 0), at(R, H, 0), { w: 1.3 });
    for (const s of [0.36, 0.585, 0.81]) pane(pen, part(f, s - 0.045, 0.34, s + 0.045, 0.8), 2, 3, { arch: 0.2 });
    for (const x of [0.468, 0.692, 0.95]) buttress(pen, f(x, 1)[0], 0.4, 18.4);

    const slope = face(at(L, top + 1, D / 2), at(R + 1.6, top + 1, D / 2), at(R + 1.6, H - 2, -3), at(L, H - 2, -3));
    plane(pen, cornersOf(slope), { pigment: 'slate', tone: 0.52, bloom: 0.9 });
    pen.wash(blob(r, slope(0.3, 0.6)[0], slope(0.3, 0.6)[1], 9, 5, { rough: 0.3 }), { pigment: 'ochre', tone: 0.35, rim: 0.5 });
    tiles(pen, slope, 9, { much: 0.46 });
    const lip = [at(R + 1.6, top + 1, D / 2), at(R + 1.6, H - 2, D + 3), at(R + 1.6, H - 4.4, D + 3), at(R + 1.6, top - 3, D / 2), at(R + 1.6, H - 5, -3), at(R + 1.6, H - 2, -3)];
    pen.body(lip, tint('stone', 0.9));
    pen.stroke(lip, { closed: true, curved: false, w: 1.05, press: press.flat, light: 0.2 });
    line(pen, slope(0, 0), slope(1, 0), { w: 1.5 });
    line(pen, slope(0, 1), slope(1, 1), { w: 1.5 });
    cross(pen, slope(1, 0)[0] - 0.4, slope(1, 0)[1] + 0.6, 8);

    // The tower at the west end
    const T0 = -44;
    const T1 = -24;
    const TH = 50;
    const t = face(at(T0, TH, -2), at(T1, TH, -2), at(T1, 0, -2), at(T0, 0, -2));
    const ts = face(at(T1, TH, -2), at(T1, TH, 16), at(T1, 0, 16), at(T1, 0, -2));
    const seen = part(ts, 0, 0, 1, 0.56);
    plane(pen, cornersOf(seen), { pigment: 'stone', tone: 0.5, dark: 0.7 });
    pen.hatch(cornersOf(seen), { angle: 1.25, gap: 1.25, w: 0.54, dark: () => 0.66 });
    pen.stroke(cornersOf(seen), { closed: true, curved: false, w: 1.1, press: press.flat });
    plane(pen, cornersOf(t), { pigment: 'stone', tone: 0.36 });
    stonework(pen, t, { much: 0.42 });
    quoins(pen, t, 0, 12, 0.24);
    quoins(pen, t, 1, 12, 0.24);
    pen.stroke([t(0, 1), t(0, 0), t(1, 0), t(1, 1), t(0, 1)], { curved: false, w: 1.15, press: press.flat });
    line(pen, t(-0.04, 0.42), t(1.06, 0.42), { w: 1.4 });
    // Openings for the bell
    for (const s of [0.3, 0.7]) {
      const o = part(t, s - 0.12, 0.13, s + 0.12, 0.34);
      const arch = [...smooth([o(0, 0.25), o(0.5, -0.25), o(1, 0.25)]), o(1, 1), o(0, 1)];
      pen.body(arch, tint('ink', 0.85));
      for (const k of [0.4, 0.66, 0.92]) pen.stroke([o(0.05, k), o(0.95, k + 0.05)], { ink: 'paperShade', w: 0.8, press: press.flat });
      pen.stroke(arch, { closed: true, curved: false, w: 0.95, press: press.flat });
    }
    door(pen, part(t, 0.26, 0.68, 0.74, 0.995), { pigment: 'road', arch: 0.24 });
    const dial = blob(r, t(0.5, 0.53)[0], t(0.5, 0.53)[1], 2.5, 2.5, { points: 10, rough: 0.02 });
    pen.body(dial, tint('paperShade', 0.2));
    pen.stroke(dial, { closed: true, w: 0.95, press: press.flat, light: 0.3 });
    const [dx, dy] = t(0.5, 0.53);
    pen.stroke([[dx, dy], [dx + 0.2, dy - 1.8]], { w: 0.8 });
    pen.stroke([[dx, dy], [dx + 1.2, dy + 0.5]], { w: 0.9 });
    // Spire: four sides, we see two
    const apex: Pt = [mix(t(0, 0)[0], ts(1, 0)[0], 0.5), -84];
    const a = at(T0 - 1.6, TH - 1, -3.6);
    const b = at(T1 + 1.6, TH - 1, -3.6);
    const c = at(T1 + 1.6, TH - 1, 17.4);
    plane(pen, [apex, b, c], { pigment: 'slate', tone: 0.75, dark: 0.7 });
    pen.hatch([apex, b, c], { angle: 1.05, gap: 1.05, w: 0.6, dark: () => 0.75 });
    plane(pen, [apex, a, b], { pigment: 'slate', tone: 0.5, bloom: 0.7 });
    tiles(pen, (s, v) => along(apex, along(a, b, s), v), 9, { much: 0.5 });
    pen.stroke([apex, c, b, apex, a, b], { curved: false, w: 1.15, press: press.flat });
    cross(pen, apex[0], apex[1] + 1, 6.4);
    foot(pen, -6, 1.2, 74, 4.2);
    foot(pen, 46, -8, 16, 4);
  },
};

function cross(pen: Pen, x: number, y: number, high: number): void {
  pen.stroke([[x, y], [x + 0.1, y - high]], { w: 1.5, press: press.even });
  pen.stroke([[x - high * 0.26, y - high * 0.68], [x + high * 0.28, y - high * 0.7]], { w: 1.4, press: press.even });
}

/** A pier that leans against the wall, with a sloping back that lets the rain off. */
function buttress(pen: Pen, x: number, y: number, high: number): void {
  const w = 1.25;
  const front: Pt[] = [[x - w, y], [x - w, y - high * 0.74], [x + w, y - high * 0.74], [x + w, y]];
  const slope: Pt[] = [[x - w, y - high * 0.74], [x - w + 1.2, y - high], [x + w + 1.2, y - high], [x + w, y - high * 0.74]];
  const dark: Pt[] = [[x + w, y - high * 0.74], [x + w + 1.2, y - high], [x + w + 1.5, y - 1.1], [x + w, y]];
  pen.body(front, tint('stone', 0.3));
  pen.body(slope, tint('slate', 0.45));
  pen.body(dark, tint('stone', 0.95));
  pen.wash(dark, { pigment: 'shade', tone: 0.5, rim: 0, slip: [0, 0] });
  pen.stroke([front[1], front[0], front[3]], { curved: false, w: 0.62, press: press.flat });
  pen.stroke(slope, { closed: true, curved: false, w: 0.7, press: press.flat });
  pen.stroke([front[2], front[3]], { w: 0.85, press: press.flat });
  // The shade it throws on the wall
  pen.hatch([[x + w + 1.4, y - high * 0.9], [x + w + 4, y - high * 0.62], [x + w + 4, y - 0.6], [x + w + 1.4, y - 0.8]], { angle: 1, gap: 1, w: 0.52, dark: () => 0.6 });
}

/** One span of a stone bridge, seen from the river. What is under the arch is left open. */
const bridge: Picture = {
  box: [-58, -41, 63, 8],
  draw(pen) {
    const { r } = pen;
    const back = (p: Pt): Pt => [p[0] + 7.5, p[1] - 9.5];
    const deck = (x: number): number => -21 - 7 * Math.cos((x / 52) * 1.45);
    const rail: Pt[] = [];
    for (let x = -52; x <= 52; x += 6.5) rail.push([x, deck(x)]);
    // Far parapet and the road between
    const far = rail.map(back);
    const road = [...far.map(([x, y]): Pt => [x, y + 5.4]), ...rail.slice().reverse()];
    const farWall = [...far, ...far.slice().reverse().map(([x, y]): Pt => [x, y + 5.6])];
    plane(pen, farWall, { pigment: 'stone', tone: 0.4 });
    pen.hatch(farWall, { angle: 1.2, gap: 1.5, w: 0.46, dark: () => 0.42 });
    pen.stroke(far, { w: 1.05, press: press.even });
    pen.stroke(far.map(([x, y]): Pt => [x, y + 5.5]), { w: 0.75, press: press.even });
    pen.body(road, tint('sienna', 0.42));
    pen.within(road, () => pen.wash(road, { pigment: 'sienna', tone: 0.4, rim: 0.5, bloom: 0.5, slip: [0, 0] }));
    pen.stroke([along(far[0], rail[0], 0), along(far[0], rail[0], 1)], { w: 0.9 });
    pen.stroke([far[far.length - 1], rail[rail.length - 1]], { w: 1.2 });

    // The arch: its inside first, round and dark
    const span = 26;
    const rise = 19.5;
    const arch = (k: number, dx = 0, dy = 0): Pt[] => Array.from({ length: 17 }, (_, i) => {
      const a = Math.PI + (i / 16) * Math.PI;
      return [Math.cos(a) * (span + k) + dx, 5 + Math.sin(a) * (rise + k) + dy];
    });
    const near = arch(0);
    const inner = arch(0, 7.5, -9.5);
    const barrel: Pt[] = [...near.slice(0, 11), ...inner.slice(0, 11).reverse()];
    pen.within([...near, [span + 0.2, 6], [-span - 0.2, 6]], () => {
      plane(pen, barrel, { pigment: 'stone', tone: 0.7, dark: 0.95 });
      pen.hatch(barrel, { angle: 0.35, gap: 1.1, w: 0.62, dark: (x, y) => clamp(0.72 - (y + 8) * 0.012 - (x + 10) * 0.006), cross: 0.55 });
      for (let i = 1; i < 11; i++) pen.stroke([near[i], inner[i]], { w: 0.6 });
      pen.stroke(inner, { w: 0.9, press: press.flat });
    });

    // The wall with the hole in it
    const wall: Pt[] = [...rail, [52, 3], [span, 6], ...near.slice().reverse(), [-span, 6], [-52, 3]];
    plane(pen, wall, { pigment: 'stone', tone: 0.36, bloom: 0.6 });
    const ring = arch(5);
    pen.within(wall, () => {
      const f: Face = (s, t) => [mix(-52, 52, s), mix(deck(mix(-52, 52, s)) + 5, 5, t)];
      stonework(pen, f, { much: 0.5, size: 4 });
      pen.wash([...ring, ...near.slice().reverse()], { pigment: 'ochre', tone: 0.3, rim: 0.4, slip: [0, 0] });
      pen.hatch([[28, -30], [56, -30], [56, 8], [24, 8]], { angle: 1.05, gap: 1.4, w: 0.5, dark: (x, y) => clamp((x - 26) * 0.012 + (y + 24) * 0.012) });
      pen.wash(smooth([[-52, 6], [-52, -5], [-40, -3], [-28, 0], [-26, 6]], true), { pigment: 'sap', tone: 0.5, rim: 0.4 });
      pen.wash(smooth([[52, 6], [52, -4], [42, -2], [28, 0], [27, 6]], true), { pigment: 'sap', tone: 0.55, rim: 0.4 });
    });
    // Ring stones
    const stones = Math.round(17 * Math.min(1, pen.k));
    for (let i = 0; i <= stones; i++) {
      const j = (i / stones) * 16;
      const a = Math.PI + (j / 16) * Math.PI;
      const p: Pt = [Math.cos(a) * span, 5 + Math.sin(a) * rise];
      const q: Pt = [Math.cos(a) * (span + 5 + (i & 1 ? 0.8 : 0)), 5 + Math.sin(a) * (rise + 5 + (i & 1 ? 0.8 : 0))];
      pen.stroke([p, q], { w: 0.75, press: press.even });
    }
    const key: Pt[] = [[-3, -21.4], [3, -21.4], [2.2, -14], [-2.2, -14]];
    pen.body(key, tint('stone', 0.25));
    pen.stroke(key, { closed: true, curved: false, w: 0.95, light: 0.4, press: press.flat });
    pen.stroke(ring, { w: 0.85, press: press.even });
    pen.stroke(near, { w: 1.6, press: press.even });
    // Parapet: a course that juts out, and coping stones with a bite out of one
    const course = rail.map(([x, y]): Pt => [x, y + 5.6]);
    pen.stroke(course, { w: 1.3, press: press.even });
    pen.stroke(course.map(([x, y]): Pt => [x, y + 1.3]), { w: 0.6, press: press.even });
    for (let i = 0; i < 14; i++) {
      const x = -48 + i * 7.4 + r.between(-0.8, 0.8);
      pen.stroke([[x, deck(x)], [x + 0.2, deck(x) + 5.4]], { w: 0.65 });
    }
    pen.stroke(rail, { w: 1.35, press: press.even });
    pen.stroke([rail[0], [-52.4, -6], [-52, 3]], { w: 1.05 });
    pen.stroke([rail[rail.length - 1], [52.3, -6], [52, 3]], { w: 1.6 });
    for (const [x, y] of [[-46, 3], [-33, 5], [35, 5], [47, 3]]) foot(pen, x, y, 14, 5);
    pen.touch(-9, -24, -10, -19, -12, -16, { w: 0.7, ink: 'deep' });
    for (let i = 0; i < 4; i++) pen.touch(-10 - i * 0.6, -21 + i * 1.6, -11.4 - i * 0.6, -21.4 + i * 1.6, -12.4 - i * 0.6, -20.4 + i * 1.6, { w: 0.9, ink: 'deep', press: press.swell });
  },
};

const stile: Picture = {
  box: [-26, -31, 29, 7],
  draw(pen) {
    groundShadow(pen, 2, 0, 24, 5);
    // Rails first, then the step that goes through them, then posts.
    timber(pen, [-15, -20.6], [16, -21.4], 2.5);
    timber(pen, [-15, -13], [16, -13.6], 2.5);
    const tread: Pt[] = [[-8, -6.4], [5.6, -11.2], [8.6, -10], [-4.8, -4.8]];
    timber(pen, [5, 0.4], [5, -9.4], 2, { dark: 0.4 });
    timber(pen, [-4.8, 2.6], [-4.8, -4.6], 2.2, { dark: 0.2 });
    pen.body(tread, tint('oldWood', 0.4));
    pen.wash(tread, { pigment: 'wood', tone: 0.35, rim: 0.5 });
    pen.stroke(tread, { closed: true, curved: false, w: 1, light: 0.4, press: press.flat });
    pen.stroke([[-4.8, -3.4], [8.7, -8.6]], { w: 1.3 });
    pen.stroke([[8.6, -10], [8.7, -8.6]], { w: 1 });
    pen.stroke([[-4, -6.2], [2, -8.6]], { w: 0.45 });
    timber(pen, [-14.6, 1], [-14, -27.4], 3.6);
    timber(pen, [15.4, 0.6], [15.8, -28.6], 3.6, { dark: 0.2 });
    timber(pen, [0.8, 0.8], [1.6, -25.4], 2.8, { dark: 0.1 });
    foot(pen, -14, 1.4, 12, 5);
    foot(pen, 15.6, 1.2, 12, 5);
    foot(pen, 1, 2.6, 14, 4);
  },
};

/** A hay rick: pressed hay below, trimmed straight with a knife, and a thatched cap that is sewn down. */
const haystack: Picture = {
  box: [-37, -52, 40, 8],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 6, -1, 32, 7);
    const body = smooth([[-17, 1.4], [-19.4, -9], [-21.6, -20.6], [-8, -24], [8, -24], [21.4, -20.8], [19.6, -9], [17.4, 1.2], [7, 3.8], [-7, 3.8]], true, 6);
    pen.body(body, tint('straw', 0.45));
    pen.within(body, () => {
      pen.wash(smooth([[-10, -26], [24, -26], [24, 6], [-13, 6], [-9, -10]], true), { pigment: 'thatch', tone: 0.5, rim: 0.5, slip: [0, 0], bloom: 0.6 });
      pen.wash(smooth([[8, -26], [24, -24], [24, 6], [6, 6], [11, -10]], true), { pigment: 'bark', tone: 0.32, rim: 0.4, slip: [0, 0] });
      pen.wash(smooth([[-22, -22], [0, -17], [22, -20.6], [24, -28], [-24, -28]], true), { pigment: 'bark', tone: 0.42, rim: 0.4, slip: [0, 0] });
    });
    // Pressed layers: short level strokes, round as the rick is round
    const n = Math.round(190 / pen.least(1, 1.35));
    for (let i = 0; i < n; i++) {
      const u = r.between(-0.98, 0.98);
      const y = -19 + 21.5 * r();
      const d = clamp(0.3 + 0.42 * u + (y < -14 ? 0.35 : 0));
      if (r() > d + 0.14) continue;
      const x = u * mix(19, 17, (y + 19) / 21);
      const h = r.between(1.8, 4.4);
      const round = 2.6 * (1 - u * u);
      pen.touch(x - h * 0.5, y + round - u * h * 0.1, x, y + round + 0.3, x + h * 0.5, y + round + u * -h * 0.14, { w: 0.42 + 0.46 * d, press: press.swell });
    }
    pen.stroke(body, { closed: true, curved: false, w: 0.95, light: 0.6, press: press.flat });

    const cap = smooth([[-24.4, -17.6], [-19, -26], [-10, -37], [-1, -44], [9, -37.4], [19, -26.4], [25, -17.8], [13, -15.2], [0, -14.2], [-13, -15]], true, 6);
    pen.body(cap, tint('straw', 0.55));
    pen.within(cap, () => {
      pen.wash(smooth([[-14, -18], [-2, -42], [30, -30], [28, -10], [-16, -10]], true), { pigment: 'thatch', tone: 0.5, rim: 0.5, slip: [0, 0], bloom: 0.6 });
      pen.wash(smooth([[6, -14], [13, -26], [3, -44], [30, -30], [28, -10]], true), { pigment: 'thatch', tone: 0.6, rim: 0.5, slip: [0, 0] });
    });
    const lines = Math.round(150 / pen.least(1, 1.35));
    for (let i = 0; i < lines; i++) {
      const u = r.between(-1, 1);
      const v = r.between(0.04, 0.86);
      const d = clamp(0.3 + 0.44 * u + 0.12 * v);
      if (r() > d + 0.16) continue;
      const on = (t: number): Pt => [-0.8 + u * 24 * Math.pow(t, 0.86), -43 + 26 * Math.pow(t, 1.06) + 2.4 * (1 - u * u) * t];
      const p = on(v);
      const q = on(Math.min(1.02, v + r.between(0.12, 0.3)));
      pen.touch(p[0], p[1], mix(p[0], q[0], 0.5), mix(p[1], q[1], 0.52), q[0], q[1], { w: 0.42 + 0.48 * d, press: press.gather });
    }
    // Two rows of hazel rods with pegs
    for (const t of [0.42, 0.78]) {
      const row: Pt[] = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 6 - 1;
        row.push([-0.8 + u * 23.4 * Math.pow(t, 0.86), -43 + 26 * Math.pow(t, 1.06) + 2.8 * (1 - u * u) * t]);
      }
      pen.stroke(row, { w: 0.95, press: press.even });
      for (let i = 1; i < 12; i += 2) pen.stroke([[row[i][0] - 0.6, row[i][1] - 1.5], [row[i][0] + 0.6, row[i][1] + 1.5]], { w: 0.95 });
    }
    pen.stroke(cap, { closed: true, curved: false, w: 1, light: 0.62, press: press.flat });
    for (let i = 0; i < 26; i++) {
      const u = r.between(-1, 1);
      const x = u * 24;
      const y = -17.6 + 3.2 * (1 - u * u);
      pen.touch(x, y - 1, x + u * 0.4, y + 0.6, x + u * 0.8 + r.between(-0.4, 0.4), y + r.between(1.4, 3), { w: 0.62 + 0.2 * u, press: press.taper });
    }
    // A knot of straw on top, and the ladder that somebody means to put away
    pen.stroke([[-2.4, -43], [-1.4, -47], [-3, -49.6]], { w: 0.9, press: press.taper });
    pen.stroke([[0.4, -43], [-0.6, -47], [1, -50]], { w: 0.9, press: press.taper });
    pen.stroke([[-2.8, -44.8], [0.8, -45.2]], { w: 1.3 });
    const foot1: Pt = [-29.6, 2.4];
    const foot2: Pt = [-23.4, 4];
    const top1: Pt = [-14.6, -36];
    const top2: Pt = [-9.8, -35];
    for (let i = 1; i < 9; i++) pen.stroke([along(foot1, top1, i / 9), along(foot2, top2, i / 9)], { w: 1 });
    pen.stroke([foot1, along(foot1, top1, 0.5), top1], { w: 1.25, press: press.even });
    pen.stroke([foot2, along(foot2, top2, 0.5), top2], { w: 1.5, press: press.even });
    foot(pen, 0, 3.4, 36, 4.5);
    foot(pen, -26, 3.8, 12, 4);
  },
};

const gate: Picture = {
  box: [-41, -32, 41, 8],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, -18, 0.6, 50, 4, 0.8);
    const sag = r.between(0.8, 2);
    const y = (x: number, h: number) => -h + ((x + 24) / 48) * sag;
    const bars = [3.6, 8, 12.4, 17, 22];
    for (const [i, h] of bars.entries()) timber(pen, [-24, y(-24, h)], [24, y(24, h)], i === 4 ? 2.1 : 1.6, { pigment: 'oldWood' });
    timber(pen, [-23, y(-23, 4)], [20, y(20, 21)], 1.6, { pigment: 'oldWood', dark: 0.3 });
    timber(pen, [-23.4, y(-23, 2)], [-23.4, y(-23, 24)], 2.2, { pigment: 'oldWood' });
    timber(pen, [23.4, y(23, 2)], [23.4, y(23, 23.6)], 2, { pigment: 'oldWood', dark: 0.2 });
    timber(pen, [0, y(0, 2.6)], [0, y(0, 22)], 1.5, { pigment: 'oldWood' });
    timber(pen, [-28.6, 1], [-28, -28.6], 4.2);
    timber(pen, [28.4, 1], [28.2, -27], 4, { dark: 0.15 });
    for (const h of [6, 19]) pen.stroke([[-28, -h - 0.4], [-20, y(-20, h) - 0.2]], { w: 1.4, press: press.taper });
    // The latch: a loop of string, because the iron one has been missing for years.
    pen.stroke([[24, -19], [27, -20.6], [30.8, -19.4], [30, -17], [26, -16.6], [23.6, -18]], { w: 0.85, press: press.flat });
    foot(pen, -28.4, 1.4, 12, 5.4);
    foot(pen, 28.4, 1.4, 12, 5.4);
    foot(pen, 0, 1, 40, 3.4);
  },
};

/** A small landing stage. Its zero is on the shore, it runs out to the right over the water. */
const jetty: Picture = {
  box: [-14, -18, 69, 14],
  draw(pen) {
    const { r } = pen;
    const f = face([0, -9], [57, -9.6], [54, 1], [-4, 1]);
    const post = (x: number, y0: number, y1: number, dark: number) => {
      timber(pen, [x, y1], [x + 0.2, y0], 2.7, { dark });
      const top = blob(r, x + 0.2, y0, 1.5, 0.7, { points: 6, rough: 0.08 });
      pen.body(top, tint('oldWood', 0.25));
      pen.stroke(top, { closed: true, w: 0.8, press: press.flat });
      if (y1 > 1) for (const [w, d] of [[5, 0.3], [8, 1.7]]) pen.stroke([[x - w * 0.7, y1 + d], [x, y1 + d + 0.9], [x + w, y1 + d + 0.2]], { ink: 'river', w: 0.75, press: press.swell });
    };
    pen.wash(smooth([[-4, 4], [20, 3], [56, 3], [62, 7], [40, 10.4], [6, 9]], true), { pigment: 'water', tone: 0.36, rim: 0.4, loose: 2, slip: [0, 0] });
    for (const x of [16, 35, 54]) post(x, -14.4, -4, 0.5);
    plane(pen, cornersOf(f), { pigment: 'oldWood', tone: 0.45, bloom: 0.5 });
    const n = Math.min(17, Math.round(57 / pen.least(3.3, 3)));
    for (let i = 0; i < n; i++) {
      const plank = part(f, i / n, r.between(-0.05, 0.02), (i + 1) / n, r.between(0.98, 1.07));
      if (r.chance(0.55)) pen.wash(cornersOf(plank), { pigment: r.chance(0.5) ? 'wood' : 'shade', tone: r.between(0.12, 0.34), rim: 0.3, slip: [0, 0] });
      pen.stroke([plank(1, 0), plank(1, 1)], { w: 0.9, tremble: 1.3 });
      pen.stroke([plank(0, 1), plank(1, 1)], { w: 1.1 });
      pen.stroke([plank(0, 0), plank(1, 0)], { w: 0.7 });
      pen.stroke([plank(0.5, r.between(0.1, 0.3)), plank(0.45, r.between(0.6, 0.9))], { w: 0.42, dry: 0.4 });
      const a = plank(0.5, 0.88);
      pen.dot(a[0], a[1], 0.55);
    }
    const beam: Pt[] = [[-3.4, 1.8], [54, 1.8], [54, 4.2], [-3, 4.2]];
    pen.body(beam, tint('bark', 0.85));
    pen.hatch(beam, { angle: 1.2, gap: 0.95, w: 0.6, dark: () => 0.72 });
    pen.stroke(beam, { closed: true, curved: false, w: 1, press: press.flat });
    for (const x of [12, 32, 51]) post(x, -4, 9, 0.1);
    // A rope thrown over the last post
    const [x, y] = [51.2, -2.6];
    for (let i = 0; i < 3; i++) pen.stroke([[x - 1.8, y + i], [x, y + 0.8 + i], [x + 1.8, y - 0.1 + i]], { ink: 'ink', w: 0.95 });
    pen.stroke([[x + 1.6, y + 2], [x + 6, y + 9], [x + 9, y + 6], [x + 14.4, y + 9.6]], { w: 0.9, press: press.taper });
    foot(pen, -3, 1.4, 12, 4.5);
    foot(pen, -1, -8, 9, 4);
  },
};

const SIGN = face([-31, -49], [30.6, -50.2], [31, -30.4], [-30.6, -29.6]);

/** A post with an empty board, for a name. `board` spots are the corners of the space that is free for letters. */
const signpost: Picture = {
  box: [-37, -58, 40, 9],
  spots: { boardA: SIGN(0.04, 0.1), boardB: SIGN(0.96, 0.9) },
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 34, 5.5);
    timber(pen, [0.4, 1.2], [-0.2, -54], 4.6);
    const tip: Pt[] = [[-2.6, -53.6], [-0.4, -56.6], [2.2, -53.8]];
    pen.body(tip, tint('wood', 0.4));
    pen.stroke(tip, { curved: false, w: 1 });
    // Shade of the board on the post
    pen.hatch([[-1.8, -30], [2.8, -30], [2.7, -24.6], [-1.8, -26]], { angle: 0.7, gap: 0.95, w: 0.62, dark: () => 0.85 });
    // Two planks, sawn by hand, one chipped at the end
    const nick = r.between(0.3, 0.7);
    const outline: Pt[] = [
      SIGN(0, 0), SIGN(0.3, -0.02), SIGN(0.7, 0.015), SIGN(1, 0), SIGN(1.006, 0.3), SIGN(0.998, 0.49), SIGN(1.008, 0.52), SIGN(1, 1),
      SIGN(0.66, 1.02), SIGN(0.3, 0.985), SIGN(0, 1), SIGN(-0.006, 0.8), SIGN(0.012, mix(0.55, 0.75, nick)), SIGN(-0.004, 0.52), SIGN(0.004, 0.48),
    ];
    pen.body(outline, tint('ochre', 0.2));
    pen.wash(outline, { pigment: 'sienna', tone: 0.36, rim: 0.7, bloom: 0.7, slip: [0.6, 0.6] });
    pen.within(outline, () => {
      // Grain only along the edges and round one knot: the middle is for the name.
      for (let i = 0; i < 9; i++) {
        const t = i < 4 ? 0.03 + i * 0.035 : 0.82 + (i - 4) * 0.036;
        const s = r.between(0, 0.5);
        pen.stroke([SIGN(s, t), SIGN(s + 0.2, t + 0.012), SIGN(s + r.between(0.3, 0.5), t)], { w: 0.5, press: press.swell, dry: 0.3, tone: 0.8 });
      }
      for (const [s, t] of [[0.955, 0.24], [0.035, 0.78]]) {
        const p = SIGN(s, t);
        const knot = blob(r, p[0], p[1], 0.9, 0.7, { points: 6, rough: 0.1 });
        pen.stroke(knot, { closed: true, w: 0.7, press: press.flat });
        pen.stroke(swellFrom(knot, p[0], p[1], 1.9, 1.7), { closed: true, w: 0.45, press: press.swell });
      }
    });
    pen.stroke([SIGN(0, 0.5), SIGN(0.1, 0.505)], { w: 0.8, press: press.taper });
    pen.stroke([SIGN(1, 0.5), SIGN(0.88, 0.5)], { w: 0.8, press: press.taper });
    pen.stroke(outline, { closed: true, curved: false, w: 1.2, light: 0.42, press: press.flat });
    // The board's own thickness, below and on the right
    pen.stroke([SIGN(0.012, 1.05), SIGN(0.4, 1.045), SIGN(1.012, 1.055), SIGN(1.02, 0.03)], { curved: false, w: 0.9, press: press.flat });
    pen.hatch([SIGN(0, 1), SIGN(1, 1), SIGN(1.012, 1.055), SIGN(0.01, 1.05)], { angle: 1.1, gap: 0.8, w: 0.5, dark: () => 0.7 });
    for (const [s, t] of [[0.485, 0.14], [0.515, 0.86]]) {
      const p = SIGN(s, t);
      pen.dot(p[0], p[1], 1.4);
    }
    foot(pen, 0.4, 1.4, 14, 6);
  },
};

/** An old marker stone. Its face is dressed flat and left empty, for a sign cut into it. */
const waymark: Picture = {
  box: [-22, -47, 28, 8],
  spots: { faceA: [-11.4, -29.6], faceB: [6, -8.6] },
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 3, 0, 25, 5.5);
    // Quarried, not built: every corner another height, one of them knocked off long ago
    const j = () => r.between(-0.7, 0.7);
    const crest: Pt[] = [[-14.4 + j(), -29 + j()], [-11.6 + j(), -35.6 + j()], [-5 + j(), -38 + j()], [1.4 + j(), -41.4 + j()], [5.4 + j(), -39.6 + j()], [6.6 + j(), -35.8 + j()], [9 + j(), -34 + j()]];
    const front: Pt[] = [[-15.4, 1], [-16.2 + j(), -9], [-15 + j(), -19], ...crest, [9.6 + j(), -20], [10.4 + j(), -9], [10.6, 2], [-2, 2.8]];
    const right = crest[crest.length - 1];
    const back = (p: Pt, d = 1): Pt => [p[0] + 5.6 * d, p[1] - 2.2 * d];
    const side: Pt[] = [crest[3], back(crest[3], 0.8), back(crest[4]), back(right), [15.6 + j(), -20], [16.2 + j(), -8], [15.6, -0.6], [10.6, 2], front[front.length - 3], front[front.length - 4], right, crest[5], crest[4]];
    pen.body(side, tint('stone', 0.85));
    pen.wash(side, { pigment: 'shade', tone: 0.45, rim: 0.4, slip: [0, 0] });
    pen.hatch(side, { angle: 0.95, gap: 1.05, w: 0.58, dark: (x, y) => clamp(0.44 + (x - 10) * 0.04 + (y + 20) * 0.008), cross: 0.55 });
    pen.stroke(side, { closed: true, curved: false, w: 1.2, light: 0.5, press: press.flat, tremble: 1.3 });
    pen.body(front, tint('stone', 0.5));
    pen.wash(front, { pigment: 'stone', tone: 0.42, rim: 0.5, bloom: 0.9, slip: [0.4, 0.4] });
    // Marks of the pick all over the rough part
    pen.within(front, () => {
      for (let i = 0; i < 90 / pen.least(1, 1.6); i++) {
        const x = r.between(-15, 10);
        const y = r.between(-40, 1);
        if (x > -13 && x < 7.4 && y > -31 && y < -7) continue;
        const d = clamp(0.35 + x * 0.03 + (y + 20) * 0.008);
        if (r() > d + 0.2) continue;
        pen.touch(x, y, x - 0.5, y + 0.9, x - 1.4, y + 1.7, { w: 0.45 + 0.4 * d, press: press.taper });
      }
      pen.wash(blob(r, -11, -1.4, 9, 5, { rough: 0.25 }), { pigment: 'sap', tone: 0.6, rim: 0.6, slip: [0, 0] });
      pen.wash(blob(r, 1, -40, 8, 3.4, { rough: 0.25 }), { pigment: 'sap', tone: 0.5, rim: 0.6, slip: [0, 0] });
    });
    // The face, dressed flat and let into the stone: its upper and left walls lie in the shade
    const f = face([-13 + j() * 0.6, -31], [7.6 + j() * 0.6, -31.6 + j() * 0.6], [8, -7.2], [-13.2, -6.8]);
    const panel = cornersOf(f);
    pen.body(panel, tint('paperShade', 0.5));
    pen.wash(panel, { pigment: 'stone', tone: 0.16, rim: 0.5, slip: [0, 0] });
    pen.hatch([f(0, 0), f(1, 0), f(0.95, 0.07), f(0.06, 0.07), f(0.06, 0.95), f(0, 1)], { angle: 0.75, gap: 0.9, w: 0.5, dark: () => 0.62 });
    pen.stroke([f(0, 1), f(0, 0), f(1, 0)], { curved: false, w: 1.05, press: press.flat });
    pen.stroke([f(1, 0), f(1, 1), f(0, 1)], { curved: false, w: 0.6, press: press.flat });
    pen.stroke([crest[1], [crest[1][0] + 1.6, -32.8], [crest[1][0] + 0.8, -31.4]], { w: 0.65, press: press.taper });
    pen.stroke([crest[5], [5, -35.6], [3.4, -36.8], [1.4, crest[3][1] + 1]], { w: 0.7, press: press.taper });
    pen.stroke([[9.8, -14], [8.8, -11], [9.4, -8], [8.2, -4.6]], { w: 0.6, press: press.taper });
    pen.stroke(front, { closed: true, curved: false, w: 1.15, light: 0.5, press: press.flat, tremble: 1.3 });
    foot(pen, -1, 2.6, 29, 5.4);
    cushion(pen, { x: -15.4, y: -1.6, rx: 3.4, ry: 2.8 }, { x: -15, y: -2, rx: 5, ry: 5 }, { ...SUMMER, size: 1.9 });
  },
};

export const works = { mill, millWheel, chapel, bridge, stile, haystack, gate, jetty, signpost, waymark } satisfies Record<string, Picture>;
