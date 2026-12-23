import { along, blob, clamp, cornersOf, face, mix, part, smooth, type Face, type Pt } from '../curve.ts';
import { tint } from '../paints.ts';
import { press, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { cushion, foot, groundShadow, SUMMER, type Clump } from './plants.ts';
import { at, boards, chimney, door, eaves, line, long, pane, plane, quoins, stonework, thatch, tiles, underEaves } from './surfaces.ts';

/** The shadow of a building: longer lines, thrown from its right-hand wall. */
const houseShadow = (pen: Pen, x: number, y: number, wide: number, deep: number) => groundShadow(pen, x, y, wide, deep, 1.1);

/** Leaves that climb a wall, from the ground up. */
function climber(pen: Pen, spots: readonly [number, number, number][], blossom = false): void {
  const { r } = pen;
  const top = Math.min(...spots.map((s) => s[1]));
  const crown: Clump = { x: spots[0][0], y: top / 2, rx: 12, ry: -top / 2 + 5 };
  for (const [x, y, size] of spots) {
    cushion(pen, { x: x + r.between(-0.6, 0.6), y: y + r.between(-0.6, 0.6), rx: size * r.between(0.9, 1.1), ry: size * r.between(0.7, 0.9) }, crown, { ...SUMMER, size: 1.9 });
    if (!blossom) continue;
    for (let i = 0; i < 3; i++) {
      const bx = x + r.between(-0.7, 0.7) * size;
      const by = y + r.between(-0.6, 0.5) * size;
      const b = blob(r, bx, by, pen.least(0.95, 1.5), pen.least(0.85, 1.3), { points: 6, rough: 0.15 });
      pen.body(b, tint('frost', 0.1, 'white'));
      pen.stroke(b, { closed: true, w: 0.6, light: 0.7, press: press.flat });
    }
  }
}

const cottageThatch: Picture = {
  box: [-49, -70, 74, 10],
  spots: { smoke: [31.6, -63.4] },
  draw(pen) {
    const { r } = pen;
    const L = -40;
    const R = 26;
    const D = 30;
    const H = 21;
    const top = 47;
    houseShadow(pen, R + 8, -3, 38, 9);
    chimney(pen, 28, -47, 7.4, 9.4, { pigment: 'tile' });
    const front = face(at(L, H, 0), at(R, H, 0), at(R, 0, 0), at(L, 0, 0));
    const side = face(at(R, H, 0), at(R, H, D), at(R, 0, D), at(R, 0, 0));
    const gable: Pt[] = [at(R, 0, 0), at(R, H, 0), at(R, top - 4, D / 2), at(R, H, D), at(R, 0, D)];

    plane(pen, gable, { pigment: 'ochre', tone: 0.34, dark: 0.75 });
    pen.hatch(gable, { angle: 1.25, gap: 1.35, w: 0.56, dark: (x) => 0.5 + (x - R) * 0.012, cross: 0.72 });
    stonework(pen, part(side, 0, 0.72, 1, 1), { much: 0.7, size: 3, dark: 0.6 });
    pane(pen, part(side, 0.36, 0.1, 0.64, 0.5), 2, 2);
    pen.stroke([at(R, 0, 0), at(R, 0, D)], { w: 1.5 });
    pen.stroke([at(R, 0, D), at(R, H, D)], { w: 1.3 });

    plane(pen, cornersOf(front), { pigment: 'ochre', tone: 0.2 });
    stonework(pen, part(front, 0, 0.78, 1, 1), { much: 0.62, size: 3 });
    underEaves(pen, front, 0.4, 0.85);
    // Cracks and patches in the plaster.
    for (const s of [0.14, 0.66]) {
      const a = front(s + r.between(-0.02, 0.02), 0.5);
      pen.stroke([a, [a[0] + 1.4, a[1] + 2], [a[0] + 1, a[1] + 3.6], [a[0] + 2.4, a[1] + 5.4]], { w: 0.5, press: press.taper });
    }
    line(pen, at(R, 0, 0), at(R, H, 0), { w: 1.3 });
    line(pen, at(L, 0, 0), at(L, H, 0), { w: 0.95 });
    line(pen, at(L, 0, 0), at(R, 0, 0), { w: 1.2 });
    pane(pen, part(front, 0.1, 0.36, 0.26, 0.72), 3, 2);
    pane(pen, part(front, 0.71, 0.36, 0.87, 0.72), 3, 2);
    door(pen, part(front, 0.42, 0.24, 0.565, 0.995), { pigment: 'slate' });
    for (const s of [0.38, 0.62]) {
      const p = front(s, 0.98);
      climber(pen, [[p[0], p[1] - 1.6, 3]], true);
    }

    // The roof: one soft heavy hat. It swings up over a small window like a brow.
    const out = 4.5;
    const el = at(L - out, H - 3, -3);
    const er = at(R + out * 0.7, H - 3, -3);
    const rl = at(L + 5, top, D / 2);
    const rr = at(R + 1.5, top, D / 2);
    const slope = face(rl, rr, er, el);
    const back: Pt[] = [rr, at(R + 4, H - 2, D + 2.5), at(R + 4, H - 6, D + 2.5), along(rr, er, 0.55)];
    pen.body(back, tint('thatch', 0.9));
    pen.wash(back, { pigment: 'bark', tone: 0.6, rim: 0.4, slip: [0, 0] });
    pen.hatch(back, { angle: 0.75, gap: 1, w: 0.62, dark: () => 0.85 });
    pen.stroke(back, { closed: true, curved: false, w: 1.1, press: press.flat, light: 0.3 });
    const hat = smooth([along(rl, el, 0.12), rl, along(rl, rr, 0.08), along(rl, rr, 0.5), along(rl, rr, 0.94), rr, along(rr, er, 0.12), along(rr, er, 0.6), er, along(er, el, 0.08), along(er, el, 0.5), along(er, el, 0.93), el, along(el, rl, 0.12), along(el, rl, 0.6)], true, 4);
    pen.body(hat, tint('thatch', 0.42));
    pen.within(hat, () => {
      pen.wash(smooth([slope(0.1, 0.2), slope(0.5, 0.02), slope(1.04, -0.04), slope(1.04, 1.04), slope(0.5, 1.06), slope(-0.04, 1.04), slope(0.02, 0.62)], true), { pigment: 'thatch', tone: 0.6, rim: 0.5, slip: [0, 0], bloom: 0.8 });
      pen.wash(smooth([slope(0.62, 0.05), slope(1.04, 0), slope(1.04, 1.04), slope(0.44, 1.04), slope(0.6, 0.72), slope(0.76, 0.45)], true), { pigment: 'thatch', tone: 0.55, rim: 0.4, slip: [0, 0] });
      pen.wash(smooth([slope(0.88, 0.05), slope(1.04, 0), slope(1.04, 1.04), slope(0.8, 1.04), slope(0.9, 0.5)], true), { pigment: 'bark', tone: 0.3, rim: 0.4, slip: [0, 0] });
    });
    eaves(pen, [el[0] + 0.6, el[1] - 0.8], [er[0] - 0.4, er[1] - 0.8], 4, 0.6);
    thatch(pen, part(slope, 0.02, 0.14, 0.99, 0.98), { layers: 5 });

    const w = slope(0.3, 0.7);
    const dormer = face([w[0] - 4.6, w[1] - 4.4], [w[0] + 4.6, w[1] - 4.4], [w[0] + 4.6, w[1] + 3], [w[0] - 4.6, w[1] + 3]);
    const brow = smooth([[w[0] - 11, w[1] + 4], [w[0] - 7, w[1] - 3.6], [w[0], w[1] - 9.4], [w[0] + 7.4, w[1] - 3.6], [w[0] + 11.6, w[1] + 4], [w[0] + 5.6, w[1] + 1], [w[0] + 4.8, w[1] - 3.2], [w[0], w[1] - 5.6], [w[0] - 4.8, w[1] - 3.2], [w[0] - 5.4, w[1] + 1]], true, 5);
    pen.body(cornersOf(dormer), tint('ochre', 0.3));
    pane(pen, part(dormer, 0.12, 0.16, 0.88, 0.95), 3, 2, { sill: false });
    pen.body(brow, tint('thatch', 0.5));
    pen.wash(brow, { pigment: 'thatch', tone: 0.45, rim: 0.6, slip: [1.2, 1] });
    pen.stroke(brow, { closed: true, w: 0.95, light: 0.4, press: press.flat });
    for (let i = 0; i < 13; i++) {
      const u = i / 6 - 1;
      const x = w[0] + u * 8.4;
      const y = w[1] - 8.4 + u * u * 8.6;
      pen.touch(x, y, x + u * 0.8, y + 1.4, x + u * 1.2, y + 3, { w: 0.6 + 0.2 * u, press: press.gather });
    }

    // The ridge: a sewn band with crossed hazel rods.
    const ridge = (s: number, t: number): Pt => along(slope(mix(0.01, 0.995, s), -0.04), slope(mix(0, 1, s), 0.15), t);
    const n = 11;
    const teeth: Pt[] = [];
    for (let i = 0; i <= n * 2; i++) teeth.push(ridge(1 - i / (n * 2), i & 1 ? 1.12 : 0.9));
    const band: Pt[] = [ridge(0, 0), ridge(0.5, 0.05), ridge(1, 0), ...teeth];
    pen.body(band, tint('straw', 0.6));
    pen.wash(band, { pigment: 'thatch', tone: 0.35, rim: 0.7, slip: [0.6, 0.6] });
    for (let i = 0; i < n; i++) {
      const a = i / n;
      const b = (i + 1) / n;
      pen.stroke([ridge(a, 0.24), ridge(b, 0.8)], { w: 0.62 });
      pen.stroke([ridge(b, 0.24), ridge(a, 0.8)], { w: 0.62 });
    }
    pen.stroke(teeth, { w: 0.95, press: press.even });
    pen.stroke([ridge(0, 0), ridge(0.5, 0.05), ridge(1, 0)], { w: 1.05 });
    pen.stroke([slope(-0.005, 0), slope(-0.012, 0.5), slope(0, 0.98)], { w: 0.95 });
    pen.stroke([slope(0.998, 0.02), slope(1.004, 0.5), slope(1, 1)], { w: 1.4 });

    climber(pen, [[-37.5, -3, 4.4], [-38.6, -9.4, 3.8], [-36.6, -15, 3]], true);
    foot(pen, -10, 1, 58, 4);
    foot(pen, 34, -7, 14, 4);
    path(pen, front(0.49, 1)[0], 1.5);
  },
};

/** A few flat stones that lead away from a door. */
function path(pen: Pen, x: number, y: number): void {
  const { r } = pen;
  for (let i = 0; i < 3; i++) {
    const s = blob(r, x + r.between(-1.4, 1.4) + i * 0.8, y + 0.4 + i * 2.6, 3.4 + i * 0.5, 0.95 + i * 0.12, { points: 7, rough: 0.12 });
    pen.body(s, tint('stone', 0.4));
    pen.stroke(s, { closed: true, w: 0.7, light: 0.7, press: press.flat });
  }
}

const cottageStone: Picture = {
  box: [-44, -89, 68, 11],
  spots: { smoke: [27.6, -83.6] },
  draw(pen) {
    const W0 = -17;
    const W1 = 17;
    const D = 34;
    const H = 33;
    const top = 60;
    houseShadow(pen, W1 + 14, -6, 34, 8);
    const front: Pt[] = [at(W0, 0, 0), at(W0, H, 0), at(0, top, 0), at(W1, H, 0), at(W1, 0, 0)];
    const f = face(at(W0, H, 0), at(W1, H, 0), at(W1, 0, 0), at(W0, 0, 0));
    const side = face(at(W1, H, 0), at(W1, H, D), at(W1, 0, D), at(W1, 0, 0));

    chimney(pen, 20, -71, 6.6, 9, { pigment: 'stone' });
    plane(pen, cornersOf(side), { pigment: 'stone', tone: 0.5, dark: 0.8 });
    stonework(pen, side, { much: 0.55, dark: 0.7 });
    pen.hatch(cornersOf(side), { angle: 1.25, gap: 1.3, w: 0.56, dark: (x) => 0.62 + (x - W1) * 0.01, cross: 0.8 });
    pane(pen, part(side, 0.38, 0.3, 0.62, 0.6), 2, 2);
    line(pen, at(W1, 0, 0), at(W1, 0, D), { w: 1.5 });
    line(pen, at(W1, 0, D), at(W1, H, D), { w: 1.4 });

    plane(pen, front, { pigment: 'stone', tone: 0.34 });
    stonework(pen, f, { much: 0.36 });
    stonework(pen, face(at(-9, 47, 0), at(9, 47, 0), at(W1, H, 0), at(W0, H, 0)), { much: 0.36 });
    quoins(pen, f, 0, 8, 0.2);
    quoins(pen, f, 1, 8, 0.2);
    line(pen, at(W0, 0, 0), at(W1, 0, 0), { w: 1.3 });
    line(pen, at(W1, 0, 0), at(W1, H, 0), { w: 1.4 });
    line(pen, at(W0, 0, 0), at(W0, H, 0), { w: 1 });
    door(pen, part(f, 0.36, 0.4, 0.64, 0.995), { pigment: 'sap', arch: 0.16, planks: 4 });
    pane(pen, face(at(-5.4, 43, 0), at(5.4, 43, 0), at(5.4, 32, 0), at(-5.4, 32, 0)), 2, 3, { arch: 0.2 });
    // A small round hole for the owl.
    const owl = blob(pen.r, 0, -51, 1.9, 1.9, { points: 8, rough: 0.03 });
    pen.body(owl, tint('indigo', 0.9));
    pen.stroke(owl, { closed: true, w: 0.9, press: press.flat });

    // Roof: we see its right side, and the edge that hangs over the gable.
    const e = 4;
    const ridgeF = at(0, top + 2.4, -e);
    const ridgeB = at(0, top + 2.4, D + 1);
    const eaveF = at(W1 + 4.4, H - 3, -e);
    const eaveB = at(W1 + 4.4, H - 3, D + 1);
    const slope = face(ridgeF, ridgeB, eaveB, eaveF);
    plane(pen, cornersOf(slope), { pigment: 'slate', tone: 0.62, dark: 0.3, bloom: 0.8 });
    tiles(pen, slope, 9, { much: 0.5, dark: 0.5 });
    pen.hatch(cornersOf(slope), { angle: 0.95, gap: 1.5, w: 0.5, dark: (x, y) => clamp(0.1 + (x - 4) * 0.012 + (y + 60) * 0.012) });
    line(pen, ridgeF, ridgeB, { w: 1.6 });
    line(pen, ridgeB, eaveB, { w: 1.4 });
    line(pen, eaveF, eaveB, { w: 1.8 });
    const eaveL = at(W0 - 4.4, H - 3, -e);
    for (const [a, b, dark] of [[ridgeF, eaveL, false], [ridgeF, eaveF, true]] as const) {
      const lip: Pt[] = [a, b, [b[0] + (dark ? -1.6 : 1.6), b[1] + 2.4], [a[0], a[1] + 4.4]];
      pen.body(lip, tint('wood', dark ? 0.7 : 0.4));
      pen.wash(lip, { pigment: 'wood', tone: dark ? 0.6 : 0.25, rim: 0.4, slip: [0, 0] });
      pen.stroke(lip, { closed: true, curved: false, w: dark ? 1.15 : 0.95, press: press.flat });
      pen.stroke([along(a, b, 0.06), along(a, b, 0.96)].map(([x, y]): Pt => [x + (dark ? -0.8 : 0.8), y + 1.8]), { w: 0.45 });
    }
    // Shade under the boards, on the wall.
    pen.hatch([at(0, top - 4, 0), at(W1, H - 2, 0), at(W1, H - 9, 0), at(2, top - 13, 0)], { angle: 1.1, gap: 1.2, w: 0.55, dark: () => 0.7 });
    pen.hatch([at(0, top - 4, 0), at(W0, H - 2, 0), at(W0 + 1, H - 6, 0), at(-1, top - 9, 0)], { angle: 1.1, gap: 1.3, w: 0.5, dark: () => 0.5 });

    // The lean-to with a stack of firewood beside it.
    const lf = face(at(-37, 14, 3), at(W0, 21, 3), at(W0, 0, 3), at(-37, 0, 3));
    plane(pen, cornersOf(lf), { pigment: 'wood', tone: 0.4 });
    boards(pen, lf, 9, { pigment: 'bark' });
    underEaves(pen, lf, 0.24, 0.8);
    door(pen, part(lf, 0.34, 0.34, 0.68, 0.99), { pigment: 'wood', planks: 3 });
    line(pen, at(-37, 0, 3), at(-37, 14, 3), { w: 1 });
    line(pen, at(-37, 0, 3), at(W0, 0, 3), { w: 1.2 });
    const lean = [at(-38.4, 19.4, 12), at(W0, 27, 12), at(W0, 20.4, -1), at(-40, 12.6, -1)];
    plane(pen, lean, { pigment: 'slate', tone: 0.45, bloom: 0.5 });
    tiles(pen, face(lean[0], lean[1], lean[2], lean[3]), 4, { much: 0.45 });
    pen.stroke(lean, { closed: true, curved: false, w: 1.05, light: 0.35, press: press.flat });
    woodpile(pen, 24, -2.5, 17, 9);
    foot(pen, -10, 1, 46, 4.5);
    foot(pen, 40, -9, 18, 4);
    path(pen, 0.4, 1.6);
  },
};

function woodpile(pen: Pen, x: number, y: number, wide: number, high: number): void {
  const { r } = pen;
  const s = pen.least(1.75, 2.8);
  const rows = Math.max(2, Math.floor(high / (s * 1.6)));
  for (let i = 0; i < rows; i++) {
    const n = Math.floor(wide / (s * 2)) - i * 0.4;
    for (let j = 0; j < n; j++) {
      const cx = x + (j + 0.5 + (i & 1) * 0.5) * s * 2 + i * 0.6;
      const cy = y - (i + 0.5) * s * 1.65 - (cx - x) * 0.2;
      const b = blob(r, cx, cy, s * r.between(0.85, 1.05), s * r.between(0.8, 1), { points: 6, rough: 0.1 });
      pen.body(b, tint('sienna', r.between(0.3, 0.6)));
      pen.stroke(b, { closed: true, w: 0.85, light: 0.6, press: press.flat });
      pen.touch(cx - s * 0.4, cy, cx, cy - s * 0.4, cx + s * 0.4, cy + 0.1, { w: 0.45 });
    }
  }
}

const cottageWash: Picture = {
  box: [-47, -65, 82, 11],
  spots: { smoke: [-21.4, -61] },
  draw(pen) {
    const { r } = pen;
    const L = -38;
    const R = 18;
    const D = 26;
    const H = 24;
    const top = 44;
    houseShadow(pen, R + 6, -3, 32, 7);
    const f = face(at(L, H, 0), at(R, H, 0), at(R, 0, 0), at(L, 0, 0));
    const side = face(at(R, H, 0), at(R, H, D), at(R, 0, D), at(R, 0, 0));

    // Timber and plaster. The dark frame is what one sees from afar.
    plane(pen, cornersOf(side), { pigment: 'paperShade', tone: 0.6, dark: 0.75 });
    pen.hatch(cornersOf(side), { angle: 1.2, gap: 1.3, w: 0.52, dark: () => 0.62 });
    plane(pen, cornersOf(f), { pigment: 'paperShade', tone: 0.5 });
    underEaves(pen, f, 0.3, 0.8);
    const beam = (g: Face, s0: number, t0: number, s1: number, t1: number, w = 2.1, dim = 0) => {
      const a = g(s0, t0);
      const b = g(s1, t1);
      const l = long(a, b) || 1;
      const nx = (-(b[1] - a[1]) / l) * w * 0.5;
      const ny = ((b[0] - a[0]) / l) * w * 0.5;
      const bar: Pt[] = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
      pen.body(bar, tint('bark', 0.72 + dim * 0.2));
      pen.wash(bar, { pigment: 'bark', tone: 0.45, rim: 0.4, slip: [0.2, 0.2] });
      pen.stroke([bar[0], bar[1]], { w: 0.75, tremble: 1.4 });
      pen.stroke([bar[3], bar[2]], { w: 0.75, tremble: 1.4 });
      if (w * pen.k > 4) pen.stroke([along(a, b, r.between(0.05, 0.3)), along(a, b, r.between(0.6, 0.95))], { w: 0.42, dry: 0.4 });
    };
    beam(side, 0.5, 0, 0.5, 1, 1.9, 1);
    beam(side, 0, 0.5, 1, 0.5, 1.9, 1);
    beam(side, 0.02, 0.98, 0.48, 0.54, 1.7, 1);
    beam(side, 0.98, 0, 0.98, 1, 2, 1);
    for (const s of [0.24, 0.43, 0.62, 0.81]) beam(f, s, 0.02, s, 0.98);
    beam(f, 0, 0.52, 1, 0.52);
    beam(f, 0.03, 0.97, 0.22, 0.56, 1.8);
    beam(f, 0.97, 0.97, 0.83, 0.56, 1.8);
    beam(f, 0.03, 0.08, 0.22, 0.48, 1.8);
    beam(f, 0, 0.975, 1, 0.975, 2.2);
    beam(f, 0.012, 0, 0.012, 1, 2.2);
    beam(f, 0.985, 0, 0.985, 1, 2.4);
    door(pen, part(f, 0.45, 0.24, 0.6, 0.985), { pigment: 'fir' });
    pane(pen, part(f, 0.265, 0.12, 0.405, 0.46), 3, 2, { sill: false });
    pane(pen, part(f, 0.645, 0.12, 0.785, 0.46), 3, 2, { sill: false });
    pane(pen, part(f, 0.645, 0.6, 0.785, 0.9), 3, 2, { sill: false });
    line(pen, at(L, 0, 0), at(R, 0, 0), { w: 1.3 });
    line(pen, at(R, 0, 0), at(R, 0, D), { w: 1.4 });

    // A hipped roof of old tiles that has sunk in the middle.
    const el = at(L - 4, H - 2.4, -3.4);
    const er = at(R + 4, H - 2.4, -3.4);
    const eb = at(R + 4, H - 2.4, D + 2.4);
    const rl = at(L + 11, top, D / 2);
    const rr = at(R - 11, top, D / 2);
    const sag = (s: number, t: number) => Math.sin(Math.PI * s) * 1.7 * (1 - 0.4 * t);
    const flat = face(rl, rr, er, el);
    const slope: Face = (s, t) => {
      const p = flat(s, t);
      return [p[0], p[1] + sag(s, t)];
    };
    const outline: Pt[] = [];
    for (let i = 0; i <= 8; i++) outline.push(slope(i / 8, 0));
    for (let i = 0; i <= 8; i++) outline.push(slope(1 - i / 8, 1));
    const hip = [rr, eb, er];
    plane(pen, hip, { pigment: 'tile', tone: 0.75, dark: 0.75 });
    tiles(pen, (s, t) => along(rr, along(er, eb, s), t), 8, { much: 0.75, dark: 0.9, wavy: true, pigment: 'road' });
    pen.hatch(hip, { angle: 1.15, gap: 1.2, w: 0.56, dark: () => 0.7 });
    pen.stroke([rr, eb, er], { curved: false, w: 1.35, press: press.flat });
    plane(pen, outline, { pigment: 'tile', tone: 0.66, bloom: 0.8 });
    tiles(pen, slope, 8, { much: 0.46, wavy: true, pigment: 'road' });
    pen.stroke(outline.slice(0, 9), { w: 1.6 });
    pen.stroke(outline.slice(9), { w: 1.7 });
    for (const [a, b, w] of [[rl, el, 1.2], [rr, er, 1.7]] as const) {
      line(pen, a, b, { w });
      // Bonnet tiles down the hip.
      for (let i = 1; i < 8; i++) {
        const p = along(a, b, i / 8);
        pen.touch(p[0] - 0.9, p[1] - 0.6, p[0] + 0.3, p[1] + 1, p[0] + 1.3, p[1] - 0.4, { w: 0.7 });
      }
    }
    chimney(pen, -24, -47, 6.6, 7.6, { pigment: 'tile' });

    laundry(pen);
    climber(pen, [[-36, -2.6, 4], [-31, -2, 3]], false);
    foot(pen, -8, 1, 52, 4);
    path(pen, f(0.525, 1)[0], 1.5);
  },
};

/** Washing on a line: a post, a prop, and three things that somebody wears. */
function laundry(pen: Pen): void {
  const { r } = pen;
  const a: Pt = [31, -24];
  const b: Pt = [75, -25];
  const rope = (t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t) + 4 * (1 - (2 * t - 1) ** 2)];
  groundShadow(pen, 36, 1.6, 34, 2.4, 0.7);
  for (const [x, y] of [[b[0], 1.2]]) {
    pen.stroke([[x, y], [x + 0.6, -12], [x, b[1] - 2]], { w: 2, press: press.even });
    pen.stroke([[x - 2.6, b[1]], [x + 2.4, b[1] - 0.6]], { w: 1.2 });
    foot(pen, x, y, 8, 4);
  }
  pen.stroke([a, rope(0.25), rope(0.5), rope(0.75), b], { w: 0.7, press: press.flat });
  const cloth = (shape: Pt[], pigment: 'frost' | 'paperShade' | 'frostShade' | 'lamp', tone: number, folds: Pt[][]) => {
    pen.body(shape, tint(pigment, tone, 'white'));
    pen.wash(shape, { pigment: 'frostShade', tone: 0.28, rim: 0.6, slip: [1, 0.6] });
    for (const fold of folds) pen.stroke(fold, { w: 0.6, press: press.taper });
    pen.stroke(shape, { closed: true, curved: false, w: 0.95, light: 0.45, press: press.flat });
  };
  const breeze = r.between(0.6, 1.4);
  // A sheet
  {
    const p = rope(0.07);
    const q = rope(0.34);
    const low = 13.5;
    const shape = [p, ...[0.33, 0.66].map((t) => along(p, q, t)), q, [q[0] + 1.4 * breeze, q[1] + low * 0.5], [q[0] + 2.4 * breeze, q[1] + low], ...smooth([[q[0] + 2.4 * breeze, q[1] + low], [mix(p[0], q[0], 0.66) + 2, q[1] + low + 1], [mix(p[0], q[0], 0.33) + 1.6, q[1] + low - 0.6], [p[0] + 1.6 * breeze, p[1] + low + 0.5]]), [p[0] + 0.7, p[1] + low * 0.5]] as Pt[];
    cloth(shape, 'frost', 0.12, [0.25, 0.5, 0.78].map((t): Pt[] => [along(p, q, t), [mix(p[0], q[0], t) + 0.8, p[1] + 6], [mix(p[0], q[0], t) + 1.7 * breeze, p[1] + r.between(9, 12)]]));
  }
  // A shirt, hung by its tails, arms down
  {
    const [x, y] = rope(0.5);
    const s = 1.25;
    const m = breeze * 0.9;
    const pts: Pt[] = [[-3.6, 0], [3.6, 0.1], [3.9 + m * 0.3, 5], [4 + m * 0.5, 7], [7 + m, 10.6], [5.4 + m, 12], [3 + m * 0.6, 9.6], [1.4 + m * 0.6, 10], [0 + m * 0.6, 10.8], [-1.6 + m * 0.6, 10], [-3 + m * 0.6, 9.4], [-5 + m, 12.2], [-6.6 + m, 11], [-3.8 + m * 0.4, 7], [-3.8, 4]].map(([u, v]) => [x + u * s, y + v * s]);
    cloth(pts, 'frostShade', 0.4, [[[x + 0.4, y + 1], [x + 0.8, y + 6], [x + 0.8 + m, y + 11]], [[x + 3, y + 2], [x + 3.2, y + 5], [x + 3.8, y + 8]]]);
    for (const v of [4, 7.4]) pen.dot(x + 1.4, y + v, 0.6);
  }
  // Long stockings
  for (const [t, d] of [[0.69, 0], [0.76, 0.8], [0.87, -0.4]]) {
    const [x, y] = rope(t);
    const m = breeze + d * 0.5;
    const pts = smooth([[x - 1.2, y], [x + 1.3, y], [x + 1.5 + m * 0.3, y + 5], [x + 1.5 + m * 0.6, y + 8.6], [x + 4 + m, y + 10.4], [x + 3.4 + m, y + 12], [x + 0.4 + m * 0.6, y + 11.2], [x - 0.7 + m * 0.4, y + 8.6], [x - 1 + m * 0.2, y + 5]], true, 3);
    cloth(pts, t > 0.8 ? 'lamp' : 'paperShade', 0.75, []);
    for (let i = 0; i < 3; i++) pen.touch(x - 1 + m * 0.15, y + 2 + i * 2.2, x + 0.2, y + 2.4 + i * 2.2, x + 1.4 + m * 0.2, y + 2 + i * 2.2, { w: 0.6 });
  }
  for (const t of [0.08, 0.33, 0.45, 0.55, 0.69, 0.76, 0.87]) {
    const [x, y] = rope(t);
    pen.stroke([[x, y - 1.3], [x + 0.1, y + 1.2]], { w: 1.2 });
  }
}

export const built = { cottageThatch, cottageStone, cottageWash } satisfies Record<string, Picture>;
