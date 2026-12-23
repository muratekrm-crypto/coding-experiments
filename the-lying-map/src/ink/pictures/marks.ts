// Small signs for the margins. Somebody pencilled them there while thinking of something else; none is an icon.
import { along, blob, clamp, mix, smooth, type Pt } from '../curve.ts';
import { tint } from '../paints.ts';
import { press, type Line, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { horn } from './desk.ts';

const LEAD: Line = { ink: 'graphite', medium: 'pencil', tone: 1, w: 1.7 };

/** Drawn, looked at, and drawn once more. */
function twice(pen: Pen, line: readonly Pt[], o: Line = {}, off = 0.9): void {
  const { r } = pen;
  pen.stroke(line, { ...LEAD, press: press.even, ...o });
  const dx = r.between(-off, off);
  const dy = r.between(-off, off);
  const n = line.length;
  pen.stroke(line.map(([x, y], i): Pt => [x + dx * (1 - i / n), y + dy * (i / n)]), { ...LEAD, press: press.swell, ...o, w: (o.w ?? 1.7) * 0.6 });
}

/** Two flicks at the end of a line. `a` is where it points. */
function head(pen: Pen, [x, y]: Pt, a: number, size: number, o: Line = {}): void {
  const { r } = pen;
  for (const s of [-1, 1]) {
    const b = a + Math.PI + s * r.between(0.5, 0.66);
    const l = size * r.between(0.9, 1.12);
    pen.touch(x, y, x + Math.cos(b - s * 0.14) * l * 0.55, y + Math.sin(b - s * 0.14) * l * 0.55, x + Math.cos(b) * l, y + Math.sin(b) * l, { ...LEAD, press: press.taper, ...o });
  }
  pen.touch(x, y, x + Math.cos(a + 2.7) * size * 0.3, y + Math.sin(a + 2.7) * size * 0.3, x + Math.cos(a + 2.62) * size * 0.66, y + Math.sin(a + 2.62) * size * 0.66, { ...LEAD, w: 1, press: press.taper, ...o });
}

const box: Picture['box'] = [-20, -20, 20, 20];

/** One step back: a line that thinks better of it. */
const back: Picture = {
  box,
  draw(pen) {
    twice(pen, smooth([[13, 9.4], [15.4, 2], [11, -5], [2, -7.4], [-7, -5.6], [-13, -1.6]]), { press: press.gather, w: 2 });
    head(pen, [-14, -0.8], 2.6, 9.4, { w: 2 });
  },
};

/** Start again: once round, and round again over the better half of it. */
const again: Picture = {
  box,
  draw(pen) {
    const { r } = pen;
    const start = -0.7;
    const all = 5.25;
    const round = (from: number, to: number, d0: number, d1: number): Pt[] => Array.from({ length: 22 }, (_, i): Pt => {
      const t = i / 21;
      const d = mix(d0, d1, t) + r.between(-0.3, 0.3);
      return [Math.cos(start + mix(from, to, t)) * d * 1.05, Math.sin(start + mix(from, to, t)) * d];
    });
    const turn = round(0, all, 13.2, 11.6);
    pen.stroke(turn, { ...LEAD, w: 2, press: (t) => 0.45 + 0.55 * t });
    pen.stroke(round(all * r.between(0.24, 0.36), all * 0.93, 11.8, 12.4), { ...LEAD, w: 1.2, press: press.swell });
    head(pen, turn[21], start + all + Math.PI / 2 - 0.34, 8.6, { w: 2 });
  },
};

/** Help: a stub of pencil, cut with a knife, chewed at the end. It has already begun to draw. */
const help: Picture = {
  box,
  draw(pen) {
    const { r } = pen;
    const a = -0.86;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const m = (u: number, v: number): Pt => [-9.6 + u * c - v * s, 9.4 + u * s + v * c];
    const trail = smooth([[-17, 12.8], [-14.6, 16.4], [-11, 12.6], [-7.6, 16.6], [-3.4, 13.4], [1, 16.4], [6, 14.6]]);
    pen.stroke(trail, { ...LEAD, w: 1.5, press: press.even });
    // The knife took long flat chips off it.
    const cone = [m(0, 0), m(9.6, -4.3), m(11, -1.6), m(9.4, 0.6), m(11.4, 2.4), m(9.8, 4.3)];
    const body = [...cone.slice(1), m(24.6, 4.4), m(25.8, 1.6), m(25, -1), m(26, -3), m(24.4, -4.4)];
    const all = [m(0, 0), m(9.6, -4.3), m(24.4, -4.4), m(26, -3), m(25, -1), m(25.8, 1.6), m(24.6, 4.4), m(9.8, 4.3)];
    pen.body(all, tint('paperShade', 0.3, 'cream'));
    pen.wash(body, { pigment: 'tile', tone: 0.36, rim: 0.7, slip: [0.5, 0.4] });
    pen.wash([m(9.8, 1), m(25, 1), m(24.6, 4.4), m(9.8, 4.3)], { pigment: 'bark', tone: 0.4, rim: 0.3, slip: [0, 0] });
    pen.stroke([m(0, 0), m(3.4, -1.5), m(3.6, 1.6), m(0, 0)], { ...LEAD, curved: false, w: 1.6, press: press.flat });
    pen.stroke([m(0.6, 0), m(3.2, 0.2)], { ...LEAD, w: 2.4, press: press.flat });
    pen.stroke([...cone.slice(1)], { ...LEAD, curved: false, w: 1.1, press: press.flat });
    pen.hatch(body, { ink: 'graphite', medium: 'pencil', angle: a + 0.02, gap: 1.2, w: 0.9, dark: (x, y) => clamp(0.1 + ((x + 9.6) * -s + (y - 9.4) * c) * 0.17) });
    pen.stroke(all, { ...LEAD, closed: true, curved: false, w: 1.5, light: 0.4, press: press.flat });
    pen.stroke(all.slice(1, 4), { ...LEAD, curved: false, w: 0.8, press: press.even });
    for (const [u, v] of [[21.4, -2.4], [23, 0.4], [21.8, 2.4]]) pen.stroke([m(u, v), m(u + 0.4, v + 1.2), m(u + 1.6, v + r.between(1, 1.6))], { ...LEAD, w: 1.3, press: press.swell });
  },
};

/** Settings: the small print that comes folded into every parcel. */
const settings: Picture = {
  box,
  draw(pen) {
    const { r } = pen;
    const folds: Pt[][] = [
      [[-15, -11.6], [-5.4, -14.6], [-4.6, 12], [-14, 15]],
      [[-5.4, -14.6], [4.6, -11], [5.4, 15.4], [-4.6, 12]],
      [[4.6, -11], [14.6, -14.2], [15.4, 12], [5.4, 15.4]],
    ];
    folds.forEach((f, i) => {
      pen.body(f, tint('paperShade', i === 1 ? 0.55 : 0.12, 'cream'));
      pen.wash(f, { pigment: 'paperShade', tone: i === 1 ? 0.6 : 0.2, rim: 0.5, slip: [0, 0] });
      if (i === 1) pen.hatch(f, { ink: 'graphite', medium: 'pencil', tone: 0.8, angle: 0.9, gap: 2, w: 0.6, dark: (x) => clamp(0.55 - (x + 5) * 0.05) });
      const lines = 7;
      for (let j = 0; j < lines; j++) {
        const t = 0.15 + (j / lines) * 0.8;
        const a = along(along(f[0], f[3], t), along(f[1], f[2], t), 0.14);
        const b = along(along(f[0], f[3], t), along(f[1], f[2], t), j === 0 ? 0.6 : r.between(0.7, 0.9));
        // Print too small to read
        const n = 6;
        const line: Pt[] = Array.from({ length: n + 1 }, (_, k) => [mix(a[0], b[0], k / n), mix(a[1], b[1], k / n) + (k & 1 ? 0.35 : -0.35)]);
        pen.stroke(line, { ...LEAD, w: j === 0 ? 1.5 : 0.85, press: press.flat, dry: 0.3 });
      }
      pen.stroke(f, { ...LEAD, closed: true, curved: false, w: 1.25, press: press.flat, light: 0.3 });
    });
  },
};

const sound = (on: boolean): Picture => ({
  box,
  draw(pen) {
    const { r } = pen;
    horn(pen, -3, 1, 0.98, { ...LEAD, w: 1.35 });
    if (on) {
      for (let i = 0; i < 3; i++) {
        const a = mix(-0.75, 0.35, i / 2) + r.between(-0.06, 0.06);
        const x = 12;
        const y = 3;
        pen.touch(x + Math.cos(a) * 2, y + Math.sin(a) * 2, x + Math.cos(a) * 4, y + Math.sin(a) * 4.4, x + Math.cos(a) * 7, y + Math.sin(a) * 7.6, { ...LEAD, w: 1.5, press: press.taper });
      }
    } else {
      // Crossed out, with some temper
      twice(pen, [[-15, 13.6], [-2, 1.6], [15, -14]], { w: 2.1, press: press.swell }, 1.6);
      pen.stroke([[-13, 10.4], [-3, 3.4], [6, -3.4], [16.4, -10.6]], { ...LEAD, w: 1.3, press: press.swell });
    }
  },
});

/** The whole desk: a sheet that is pulled out by its corners. */
const full: Picture = {
  box,
  draw(pen) {
    const { r } = pen;
    const w = 7.6;
    const h = 5.6;
    twice(pen, [[-w, -h], [w, -h + 0.4], [w + 0.3, h], [-w + 0.4, h - 0.3], [-w, -h - 0.6]], { curved: false, w: 1.2, press: press.flat }, 0.5);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = Math.atan2(sy * 0.86, sx);
      const from: Pt = [sx * (w + 1.6), sy * (h + 1.4)];
      const to: Pt = [sx * r.between(15.4, 17), sy * r.between(12.4, 13.8)];
      pen.stroke([from, along(from, to, 0.5), to], { ...LEAD, w: 1.6, press: press.gather });
      head(pen, to, a, 5, { w: 1.5 });
    }
  },
};

/** Close: struck out, two quick strokes from the wrist. */
const close: Picture = {
  box,
  draw(pen) {
    const { r } = pen;
    pen.stroke([[-11.4, -10.6], [-1.6, 0.4], [11.6, 12]], { ...LEAD, w: 2.3, press: press.taper });
    pen.stroke([[11.4, -12], [1.4, -1], [-12, 11]], { ...LEAD, w: 2.3, press: press.taper });
    pen.stroke([[-9.4, -11], [1, -0.4], [r.between(8, 11), 9.6]], { ...LEAD, w: 1, press: press.swell });
  },
};

/** Next: the arrow that shows north on old maps, laid on its side. */
const next: Picture = {
  box,
  draw(pen) {
    const { r } = pen;
    twice(pen, [[-13, 0.6], [0, -0.2], [13, 0]], { w: 1.8, press: press.even }, 0.5);
    const barb = smooth([[17, 0], [9.6, -4.2], [6, -6.2], [8.8, 0], [6, 6.2], [9.6, 4.2]], true, 4);
    pen.stroke([[17, 0], [11, -3.2], [5.6, -6.4]], { ...LEAD, w: 1.8, press: press.taper });
    pen.stroke([[17, 0], [11, 3], [5.6, 6.4]], { ...LEAD, w: 1.9, press: press.taper });
    pen.stroke([[5.6, -6.4], [9, 0], [5.6, 6.4]], { ...LEAD, w: 1.2, press: press.even });
    pen.hatch(barb.filter(([, y]) => y >= -0.4), { ink: 'graphite', medium: 'pencil', angle: 1.1, gap: 1, w: 0.9, dark: () => 0.8 });
    // Feathers
    for (let i = 0; i < 4; i++) {
      const x = -14.6 + i * 2.7;
      for (const s of [-1, 1]) pen.touch(x + 1.6, 0.4, x - 0.6, s * 2, x - 2 + r.between(-0.4, 0.4), s * 5, { ...LEAD, w: 1.3, press: press.taper });
    }
  },
};

/** The folded map, with a river on it and somebody small and red. */
const map: Picture = {
  box: [-22, -19, 24, 20],
  draw(pen) {
    const folds: Pt[][] = [
      [[-19, -9], [-9, -13.4], [-8, 9.4], [-17.6, 14]],
      [[-9, -13.4], [0.4, -9.4], [1.2, 13.6], [-8, 9.4]],
      [[0.4, -9.4], [10, -13.6], [11, 9.2], [1.2, 13.6]],
      [[10, -13.6], [19.4, -9.6], [20, 13.4], [11, 9.2]],
    ];
    folds.forEach((f, i) => {
      pen.body(f, tint('paperShade', i & 1 ? 0.6 : 0.15, 'cream'));
      pen.wash(f, { pigment: i === 0 ? 'meadow' : 'paperShade', tone: i & 1 ? 0.5 : 0.3, rim: 0.5, slip: [0, 0] });
    });
    const river = smooth([[-6, -12], [-4, -6.4], [-7.4, -1], [-2, 3], [3, 4.4], [5, 9], [4, 12]]);
    pen.brush(river, 'water', 0.8, { w: 3, press: press.even });
    pen.stroke(river, { ink: 'river', medium: 'pencil', w: 1, press: press.swell });
    for (const [x, y] of [[-15, -2], [-12.6, 1.6], [-15.4, 4.6]]) {
      pen.stroke(blob(pen.r, x, y, 1.5, 1.4, { points: 6 }), { ...LEAD, closed: true, w: 0.9, press: press.flat });
      pen.stroke([[x, y + 1.4], [x, y + 2.8]], { ...LEAD, w: 0.9 });
    }
    pen.stroke([[11.6, 4], [14, 1], [18, 2.6]], { ...LEAD, w: 0.9, dry: 0.3 });
    pen.stroke([[12, 6.6], [14.4, 4], [18.6, 5.6]], { ...LEAD, w: 0.9, dry: 0.3 });
    const dot = blob(pen.r, 14.6, -5.4, 2.1, 2.1, { points: 7, rough: 0.05 });
    pen.body(dot, tint('red', 0.95));
    folds.forEach((f, i) => {
      if (i & 1) pen.hatch(f, { ink: 'graphite', medium: 'pencil', tone: 0.8, angle: 0.95, gap: 2.1, w: 0.56, dark: (x) => clamp(0.5 - (x - f[0][0]) * 0.055) });
      pen.stroke(f, { ...LEAD, closed: true, curved: false, w: 1.25, press: press.flat, light: 0.3 });
    });
  },
};

export const marks = { back, again, help, settings, soundOn: sound(true), soundOff: sound(false), full, close, next, map } satisfies Record<string, Picture>;
