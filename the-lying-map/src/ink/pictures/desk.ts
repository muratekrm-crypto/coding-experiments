// What lies on the paper and beside it: pen, ink, pins, slips, envelopes, wax.
import { blob, clamp, disc, ease, loose, mix, resample, smooth, swellFrom, type Pt } from '../curve.ts';
import { tint } from '../paints.ts';
import { press, type Line, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';

/** How long the pen is, from the tip of the nib to the end of its rubber. */
const LONG = 430;

/**
 * The pen, upright. Its zero is the end that touches the paper: the tip of the nib, or the worn edge of the rubber.
 * Light comes from the left whichever way it stands, so it looks right when it leans to the right, as pens do.
 */
const pen = (turned: boolean): Picture => ({
  box: [-16, -LONG - 4, 18, 3],
  draw(p) {
    const { r } = p;
    // v runs along the pen from the nib's tip (0) to the rubber (LONG)
    const m = (x: number, v: number): Pt => [x, turned ? v - LONG : -v];
    const half = (v: number) => {
      const t = (v - 84) / (374 - 84);
      return mix(11.4, 7.4, ease(0.1, 1, t)) + 1.9 * Math.sin(Math.PI * clamp(t * 2.3)) * (t < 0.435 ? 1 : 0);
    };

    // The holder
    const n = 24;
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const v = mix(82, 376, i / n);
      left.push(m(-half(v), v));
      right.push(m(half(v), v));
    }
    const wood = [...left, ...right.slice().reverse()];
    p.body(wood.map(([x, y]): Pt => [x * 0.985, y]), tint('sienna', 0.95));
    p.within(wood, () => {
      const strip = (a: number, b: number): Pt[] => [
        ...Array.from({ length: n + 1 }, (_, i) => { const v = mix(80, 378, i / n); return m(half(v) * a, v); }),
        ...Array.from({ length: n + 1 }, (_, i) => { const v = mix(378, 80, i / n); return m(half(v) * b, v); }),
      ];
      // Two coats of varnish; the first leaves a long light out.
      p.wash(strip(-1.3, -0.62), { pigment: 'lacquer', tone: 0.85, rim: 0, slip: [0, 0] });
      p.wash(strip(-0.3, 1.1), { pigment: 'lacquer', tone: 0.88, rim: 0.5, slip: [0, 0], bloom: 0.5 });
      p.wash(strip(-0.66, -0.24), { pigment: 'road', tone: 0.35, rim: 0.2, slip: [0, 0] });
      p.wash(strip(0.34, 1.1), { pigment: 'bark', tone: 0.72, rim: 0.4, slip: [0, 0] });
      const lines = Math.round(9 / p.least(0.9, 1.9));
      for (let i = 0; i < lines; i++) {
        const u = mix(0.96, -0.12, Math.pow((i + 0.5) / lines, 0.9));
        let v = 84 + r.between(0, 20);
        while (v < 372) {
          const to = Math.min(374, v + r.between(50, 190) * (0.5 + 0.5 * u + 0.2));
          const bit: Pt[] = [];
          for (let j = 0; j <= 6; j++) { const w = mix(v, to, j / 6); bit.push(m(half(w) * u, w)); }
          p.stroke(bit, { w: 0.42 + 0.34 * clamp(u), press: press.swell });
          v = to + r.between(6, 34);
        }
      }
      // Grain in the lit part: long flames
      for (let i = 0; i < 7; i++) {
        const v = r.between(100, 340);
        const u = r.between(-0.95, -0.7);
        p.stroke([m(half(v) * u, v), m(half(v) * (u + 0.05), v + 14), m(half(v) * u, v + r.between(24, 40))], { w: 0.42, press: press.swell, tone: 0.8 });
      }
    });
    // Rings turned into the wood
    for (const v of [92, 95.6, 366]) p.stroke([m(-half(v), v), m(0, v - (turned ? -2.2 : 2.2)), m(half(v), v)], { w: 1, press: press.even });
    p.stroke(left, { w: 1.05, press: press.even, curved: false });
    p.stroke(right, { w: 1.75, press: press.even, curved: false });

    // Rubber, and the sleeve that holds it. It is worn on one side and has eaten a good deal of ink.
    const rubber = smooth([m(-8.6, 396), m(-9, 412), m(-8, 424), m(-3, LONG - 1), m(4, LONG - 0.4), m(8.4, 425), m(9, 412), m(8.6, 396)], true, 5);
    p.body(rubber, tint('rubber', 0.75));
    p.wash(rubber, { pigment: 'rubber', tone: 0.5, rim: 0.8, bloom: 0.8 });
    p.within(rubber, () => {
      p.wash([m(1.6, 392), m(12, 392), m(12, 434), m(3.6, 434), m(2, 420)], { pigment: 'road', tone: 0.4, rim: 0.4, slip: [0, 0] });
      p.wash(blob(r, ...m(0.4, LONG - 2), 7, 4.4, { rough: 0.2 }), { pigment: 'river', tone: 0.42, rim: 0.7, slip: [0, 0] });
      p.hatch(rubber, { angle: 1.05, gap: 1.35, w: 0.5, dark: (x) => clamp(0.1 + x * 0.075) });
    });
    p.stroke(rubber, { closed: true, w: 1.15, light: 0.5, press: press.flat });
    for (let i = 0; i < 3; i++) { const v = LONG - r.between(4, 9); p.stroke([m(-6 + i * 3.4, v), m(-4.6 + i * 3.4, v + 1.2)], { w: 0.6 }); }
    sleeve(p, m, 372, 399, 8.6, 9.4);

    // The nib
    const tip = 0;
    const blade: Pt[] = [
      m(-0.35, tip + 0.4), m(-1.4, 7), m(-3.4, 16), m(-6.6, 27), m(-9.4, 37), m(-10.6, 45), m(-10.2, 52), m(-8.6, 57.4), m(-8.4, 66),
      m(8.4, 66), m(8.6, 57.4), m(10.2, 52), m(10.6, 45), m(9.4, 37), m(6.6, 27), m(3.4, 16), m(1.4, 7), m(0.35, tip + 0.4),
    ];
    const nib = [...smooth(blade.slice(0, 9), false, 6), ...smooth(blade.slice(9), false, 6)];
    p.body(nib, tint('brass', 0.55));
    p.within(nib, () => {
      p.wash(nib, { pigment: 'brass', tone: 0.5, rim: 0.4, slip: [0, 0], bloom: 0.5 });
      p.wash([m(0.2, 0), m(3.4, 20), m(4.6, 40), m(3.6, 70), m(14, 70), m(14, 26), m(4, 6)], { pigment: 'road', tone: 0.62, rim: 0.5, slip: [0, 0] });
      // Ink stands on it up to the hole, with a curved edge
      const full = [m(-9, 16), m(-6.6, 20.4), m(-2.6, 23), m(2.6, 23.4), m(6.6, 21), m(9, 16), m(2, -3), m(-2, -3)];
      const wet = smooth(full, true, 5);
      p.body(wet, tint('river', 0.95));
      p.wash(wet, { pigment: 'river', tone: 0.75, rim: 0.9, slip: [0, 0] });
      p.wash([m(0.4, 0), m(1.4, 24), m(10, 22), m(6, 8)], { pigment: 'indigo', tone: 0.6, rim: 0, slip: [0, 0] });
      p.stroke([m(-4, 19.6), m(-2.9, 13), m(-1.6, 8)], { ink: 'white', w: 1.2, press: press.swell });
      p.hatch(nib, { angle: turned ? -1.2 : 1.2, gap: 1.05, w: 0.55, dark: (x, y) => ((turned ? y + LONG : -y) > 25 ? clamp(x * 0.095 + 0.02) : 0) });
    });
    p.stroke([m(-6.6, 60), m(-8.2, 49), m(-6.6, 35)], { ink: 'white', w: 1.5, press: press.swell, tone: 0.9 });
    // Slit and breathing hole, and a little engraving round it that somebody was proud of
    p.stroke([m(0, 1), m(0.1, 14), m(0, 30)], { w: 0.8, press: press.gather });
    const hole = blob(r, ...m(0, 32.6), 2.3, 2.7, { points: 8, rough: 0.05 });
    p.body(hole, tint('ink', 1));
    p.stroke(hole, { closed: true, w: 0.9, press: press.flat });
    for (const s of [-1, 1]) {
      p.stroke([m(s * 1.4, 38), m(s * 4.6, 39.4), m(s * 6.6, 43.6), m(s * 4.8, 47), m(s * 2.6, 45.4), m(s * 3.4, 43)], { w: 0.62, press: press.taper });
      p.stroke([m(s * 1.2, 49), m(s * 4.4, 52), m(s * 5.6, 57)], { w: 0.55, press: press.taper });
    }
    p.stroke([m(0, 42), m(0, 58)], { w: 0.55, press: press.swell });
    p.stroke(nib.slice(0, nib.length / 2), { w: 1, press: press.even, curved: false });
    p.stroke(nib.slice(nib.length / 2), { w: 1.7, press: press.even, curved: false });
    sleeve(p, m, 62, 88, 10, 12);
  },
});

/** A brass sleeve with two raised rings, crimped and a little dented. */
function sleeve(p: Pen, m: (x: number, v: number) => Pt, v0: number, v1: number, h0: number, h1: number): void {
  const { r } = p;
  const at = (u: number, t: number): Pt => m(mix(h0, h1, t) * u, mix(v0, v1, t));
  const shape = [at(-1, 0), at(-1.02, 0.5), at(-1, 1), at(0, 1.05), at(1, 1), at(1.02, 0.5), at(1, 0), at(0, 0.05)];
  p.body(shape, tint('brass', 0.6));
  p.within(shape, () => {
    p.wash(shape, { pigment: 'brass', tone: 0.5, rim: 0.5, slip: [0, 0], bloom: 0.4 });
    p.wash([at(0.24, -0.1), at(1.2, -0.1), at(1.2, 1.1), at(0.3, 1.1)], { pigment: 'road', tone: 0.7, rim: 0.4, slip: [0, 0] });
    p.stroke([at(-0.62, 0.04), at(-0.62, 0.96)], { ink: 'white', w: 2, press: press.swell, tone: 0.8 });
    const n = Math.round((h0 + h1) / p.least(1.1, 1.8));
    for (let i = 0; i < n; i++) {
      const u = mix(0.05, 0.98, i / n);
      p.stroke([at(u, r.between(0, 0.1)), at(u, r.between(0.86, 1))], { w: 0.42 + 0.4 * u, press: press.even });
    }
  });
  for (const t of [0.22, 0.32, 0.72, 0.82]) p.stroke([at(-1, t), at(0, t + 0.06), at(1, t)], { w: 0.85, press: press.even });
  p.stroke([at(-1, 0), at(0, 0.05), at(1, 0)], { w: 1.2, press: press.even });
  p.stroke([at(-1, 1), at(0, 1.05), at(1, 1)], { w: 1.2, press: press.even });
  p.stroke([at(-1, 0), at(-1.02, 0.5), at(-1, 1)], { w: 1, press: press.even });
  p.stroke([at(1, 0), at(1.02, 0.5), at(1, 1)], { w: 1.6, press: press.even });
}

/** The inkwell, filled up to `level` (0 empty, 1 full). */
export const inkwell = (level: number): Picture => ({
  box: [-38, -69, 50, 11],
  draw(p) {
    const { r } = p;
    const y = (v: number) => -v;
    p.wash(smooth([[-20, 1], [10, -2], [44, 2], [40, 7], [10, 9], [-16, 6]], true), { pigment: 'shade', tone: 0.24, rim: 0.2, slip: [0, 0], loose: 2 });
    for (let i = 0; i < 6; i++) p.stroke([[-6 + i * 5, 2.4 + i * 1.1], [30, 2 + i * 1.1], [48 - i * 5, 2.4 + i * 1.1]], { w: 0.7, tone: 0.7, press: press.taper });
    // Outer shape: a squat round bottle with a thick lip
    const side = (s: number): Pt[] => [[s * 14, y(56)], [s * 13, y(48)], [s * 14.6, y(43.6)], [s * 25, y(38.6)], [s * 32, y(29)], [s * 33, y(15)], [s * 29.6, y(3.4)], [s * 22, y(0)]];
    const belly = [...smooth(side(-1)), [0, 3.4] as Pt, ...smooth(side(1)).reverse(), [0, y(53)] as Pt];
    p.body(belly, tint('frost', 0.5));
    p.wash(belly, { pigment: 'frostShade', tone: 0.24, rim: 0.7 });

    const widthAt = (v: number) => { // inside of the glass at a height
      const t = clamp((v - 5) / 37);
      return 28.4 * Math.pow(Math.sin(Math.PI * (0.27 + 0.56 * t)), 0.55) - 1.4;
    };
    if (level > 0) {
      const top = 6.5 + clamp(level) * 27;
      const w = widthAt(top);
      const walls: Pt[] = [];
      for (let i = 0; i <= 8; i++) walls.push([-widthAt(mix(top, 9, i / 8)), y(mix(top, 9, i / 8))]);
      // The floor of the bottle is as round as its shoulders.
      const floor = smooth([[-widthAt(9), y(9)], [-widthAt(9) * 0.9, y(5.6)], [-widthAt(9) * 0.6, y(3)], [0, y(1.8)], [widthAt(9) * 0.6, y(3)], [widthAt(9) * 0.9, y(5.6)], [widthAt(9), y(9)]]);
      const ink = [...walls, ...floor.slice(1, -1), ...walls.slice().reverse().map(([a, b]): Pt => [-a, b])];
      p.body(ink, tint('river', 0.92));
      p.within(ink, () => {
        p.wash(ink, { pigment: 'river', tone: 0.6, rim: 0.9, slip: [0, 0], bloom: 0.8 });
        p.wash(smooth([[8, y(48)], [44, y(48)], [44, 6], [-10, 6], [6, y(9)], [13, y(22)]], true), { pigment: 'indigo', tone: 0.6, rim: 0.4, slip: [0, 0] });
        p.hatch(ink, { angle: 1.15, gap: 1.5, w: 0.55, bow: 0.12, dark: (x) => clamp(0.12 + x * 0.026) });
      });
      const surface = Array.from({ length: 28 }, (_, i): Pt => { const a = (i / 28) * 6.2832; return [Math.cos(a) * w, y(top) + Math.sin(a) * w * 0.17]; });
      p.body(surface, tint('water', 0.95));
      p.wash(surface, { pigment: 'river', tone: 0.55, rim: 0.9, slip: [0.6, 0.6] });
      p.stroke(surface, { closed: true, ink: 'indigo', w: 1, press: press.flat, light: 0.3 });
      p.stroke([[-w * 0.6, y(top) - 0.4], [-w * 0.2, y(top) - 1.4], [w * 0.2, y(top) - 1]], { ink: 'white', w: 1.2, press: press.swell });
    } else {
      // A dried ring where it once stood, and a last drop in the corner
      const stain = smooth([[-25, y(9)], [-10, y(5)], [10, y(4.6)], [26, y(9)], [12, y(7.4)], [-10, y(7.6)]], true);
      p.wash(stain, { pigment: 'river', tone: 0.5, rim: 0.9, slip: [0, 0] });
    }
    // Glass: lights left white, lines round the belly
    const gleam = smooth([[-27, y(27)], [-24.6, y(33)], [-20, y(36.4)], [-22.6, y(29)], [-25.4, y(20)]], true);
    p.body(gleam, tint('white', 0.1, 'white'));
    p.stroke([[-24.6, y(16)], [-23.6, y(11)]], { ink: 'white', w: 2.2, press: press.swell });
    p.stroke([[23, y(9)], [26.8, y(14)], [27.6, y(20)]], { ink: 'white', w: 1.1, press: press.swell, tone: 0.8 });
    p.hatch(belly, { angle: 1.25, gap: 1.7, w: 0.5, bow: 0.16, dark: (x, yy) => clamp((x - 14) * 0.042 + (yy + 20) * 0.004) });
    p.stroke(smooth(side(-1)), { w: 1.05, press: press.even, curved: false });
    p.stroke(smooth(side(1)), { w: 1.8, press: press.even, curved: false });
    p.stroke([[-22, 0], [0, 3.6], [22, 0]], { w: 1.5, press: press.even });
    p.stroke([[-24, y(5)], [0, y(1)], [24, y(5)]], { w: 0.6, press: press.swell });
    // The lip and the dark mouth
    const ring = (rx: number, ry: number, v: number) => Array.from({ length: 24 }, (_, i): Pt => { const a = (i / 24) * 6.2832; return [Math.cos(a) * rx, y(v) + Math.sin(a) * ry]; });
    const lip: Pt[] = [[-16, y(59)], [-16.4, y(55.4)], [-8, y(52.4)], [8, y(52.4)], [16.4, y(55.4)], [16, y(59)]];
    p.body(smooth(lip, true, 5), tint('frost', 0.7));
    p.stroke(smooth(lip), { w: 1.2, press: press.even, curved: false });
    const mouth = ring(16, 4.6, 59.4);
    p.body(mouth, tint('frost', 0.4));
    p.stroke(mouth, { closed: true, w: 1.1, light: 0.3, press: press.flat });
    const well = ring(10.6, 2.8, 59);
    p.body(well, tint('indigo', 0.85));
    p.hatch(well, { angle: 0.4, gap: 0.9, w: 0.55, dark: () => 0.6 });
    p.stroke(well, { closed: true, w: 0.9, press: press.flat });
    // A run of ink down the outside: somebody dips in a hurry.
    const x = r.between(4, 8);
    p.stroke([[x, y(56)], [x + 1.6, y(48)], [x + 3.4, y(42.5)], [x + 6.4, y(35)]], { ink: 'river', w: 1.5, press: press.taper });
  },
});

/** A round drop of blue: ink that is still in the pen, or the ring where it was. */
const drop = (full: boolean): Picture => ({
  box: [-12, -12, 13, 12],
  draw(p) {
    const { r } = p;
    const shape = disc(r, 0, 0, 9.2);
    if (!full) {
      p.stroke(shape, { closed: true, ink: 'river', w: 0.85, tone: 0.8, press: press.flat, weight: (x, y) => (Math.sin(Math.atan2(y, x) * 9 + 1) > 0.62 ? 0 : 0.85) });
      p.wash(shape, { pigment: 'river', tone: 0.07, rim: 0.9 });
      return;
    }
    p.stroke([[4, 8.4], [8.4, 7], [11.4, 4.4]], { w: 0.7, tone: 0.6, press: press.swell });
    p.body(shape, tint('river', 0.88));
    p.within(shape, () => {
      p.wash(shape, { pigment: 'river', tone: 0.6, rim: 0.9, slip: [0, 0] });
      p.wash(blob(r, 3, 3.6, 8, 7.6, { rough: 0.08 }), { pigment: 'indigo', tone: 0.6, rim: 0.4, slip: [0, 0] });
      // Light passes through a drop and comes out below
      p.stroke([[-1, 6.4], [3.4, 5.4], [6, 2]], { ink: 'water', w: 1.9, press: press.swell, tone: 0.8 });
    });
    p.stroke(shape, { closed: true, ink: 'indigo', w: 1.15, light: 0.5, press: press.flat });
    p.stroke([[-5.4, -1], [-4.6, -4], [-1.6, -5.8]], { ink: 'white', w: 2.3, press: press.swell });
    p.dot(1.4, -5.6, 1.1, { ink: 'white' });
  },
});

/** A square crumb of brown: a corner knocked off a cake of colour. */
const crumb = (full: boolean): Picture => ({
  box: [-12, -13, 14, 13],
  draw(p) {
    const { r } = p;
    const j = () => r.between(-0.5, 0.5);
    const a: Pt = [-8.4 + j(), -4.4 + j()];
    const b: Pt = [5 + j(), -5.4 + j()];
    const c: Pt = [5.4 + j(), 8.4 + j()];
    const d: Pt = [-8 + j(), 8.8 + j()];
    const e: Pt = [-3.6 + j(), -9 + j()];
    const f: Pt = [9.6 + j(), -9.8 + j()];
    const g: Pt = [10 + j(), 3.4 + j()];
    if (!full) {
      const dash = r.between(0, 6);
      const line: Line = { closed: true, curved: false, ink: 'road', w: 0.85, tone: 0.8, press: press.flat, weight: (_x, _y, t) => (Math.sin(dash + t * 50) > 0.62 ? 0 : 0.85) };
      p.stroke([a, e, f, g, c, d], line);
      p.wash([a, e, f, g, c, d], { pigment: 'road', tone: 0.07, rim: 0.9 });
      return;
    }
    p.stroke([[5, 9.4], [9.4, 8], [12.6, 5]], { w: 0.7, tone: 0.6, press: press.swell });
    p.body([a, b, c, d], tint('road', 0.62));
    p.wash(resample([a, b, c, d], 3, true), { pigment: 'road', tone: 0.35, rim: 0.7, slip: [0, 0], bloom: 0.6 });
    p.body([a, e, f, b], tint('sienna', 0.55));
    p.wash([a, e, f, b], { pigment: 'sienna', tone: 0.4, rim: 0.6, slip: [0, 0] });
    p.body([b, f, g, c], tint('road', 0.95));
    p.wash([b, f, g, c], { pigment: 'bark', tone: 0.6, rim: 0.5, slip: [0, 0] });
    p.hatch([b, f, g, c], { angle: 1.1, gap: 1.05, w: 0.6, dark: () => 0.72 });
    p.hatch([a, b, c, d], { angle: 0.9, gap: 1.5, w: 0.5, dark: (x, y) => clamp(x * 0.05 + y * 0.05) });
    p.stroke([a, b, c, d], { closed: true, curved: false, w: 1.05, light: 0.35, press: press.flat });
    p.stroke([a, e, f, g, c], { curved: false, w: 1, press: press.flat });
    p.stroke([b, f], { w: 0.9 });
    for (let i = 0; i < 3; i++) p.dot(-10 + r.between(0, 3) + i * 9, 10.6 + r.between(-0.6, 0.6), 0.8, { ink: 'road' });
  },
});

/** A pin, seen from above and a little from the side. Its zero is where it goes in. */
const pin: Picture = {
  box: [-9, -26, 15, 5],
  draw(p) {
    p.stroke([[0.4, 0.4], [6, 0.4], [13, 1.6]], { w: 1, tone: 0.6, press: press.taper });
    p.wash(blob(p.r, 11, 1.2, 3.4, 1.8), { pigment: 'shade', tone: 0.3, rim: 0.2, slip: [0, 0] });
    p.stroke([[0, 0.6], [-0.9, -6], [-1.9, -13]], { w: 2.1, ink: 'ink', press: press.gather });
    p.stroke([[-0.9, -4.4], [-1.9, -12]], { w: 0.7, ink: 'frost' });
    const head = disc(p.r, -2.2, -17.6, 5.7);
    p.body(head, tint('red', 0.92));
    p.within(head, () => {
      p.wash(head, { pigment: 'red', tone: 0.4, rim: 0.5, slip: [0, 0] });
      p.wash(blob(p.r, 0.4, -14.8, 5.6, 5, { rough: 0.05 }), { pigment: 'oxblood', tone: 0.62, rim: 0.4, slip: [0, 0] });
      p.hatch(head, { angle: 2.2, gap: 1.05, w: 0.52, bow: -0.3, dark: (x, y) => clamp((x + 2.2) * 0.08 + (y + 17.6) * 0.1) });
    });
    p.stroke(head, { closed: true, w: 1.1, light: 0.5, press: press.flat });
    p.stroke([[-5.4, -18.4], [-4.8, -20.6], [-3, -21.6]], { ink: 'white', w: 1.6, press: press.swell });
  },
};

/** The outline of a cut or torn piece of paper: straight, but never a rectangle. */
function sheetOf(p: Pen, l: number, t: number, right: number, b: number, rough: number): Pt[] {
  const { r } = p;
  const j = () => r.between(-1, 1) * rough;
  const corners: Pt[] = [[l + j(), t + j()], [right + j(), t + j()], [right + j(), b + j()], [l + j(), b + j()]];
  return loose(resample(corners, 3, true), rough * 0.5, 9, r.between(0, 1000));
}

/** Soft dark under a piece of paper that does not lie quite flat. */
function paperShadow(p: Pen, shape: readonly Pt[], far: number): void {
  for (const [k, tone] of [[1, 0.1], [0.66, 0.14], [0.34, 0.16]]) {
    p.wash(shape.map(([x, y]): Pt => [x + far * k, y + far * k * 1.1]), { pigment: 'shade', tone, rim: 0, slip: [0, 0], loose: 0.6 });
  }
}

/** A slip for a loose name, `wide` across. Its zero is where the pin goes through. */
export const slip = (wide: number): Picture => ({
  box: [-wide / 2 - 5, -9, wide / 2 + 8, 40],
  spots: { from: [-wide / 2 + 6, 6], to: [wide / 2 - 6, 31] },
  draw(p) {
    const { r } = p;
    const l = -wide / 2;
    const w = wide / 2;
    const shape = sheetOf(p, l, -5, w, 34, 0.7);
    paperShadow(p, shape, 3);
    p.body(shape, tint('paperShade', 0.1, 'white'));
    p.wash(shape, { pigment: 'paper', tone: 0.75, rim: 0.4, slip: [0, 0] });
    p.within(shape, () => {
      p.wash(smooth([[l - 2, 30], [l + 14, 27], [0, 31], [w - 14, 28], [w + 2, 22], [w + 2, 38], [l - 2, 38]], true), { pigment: 'paperShade', tone: 0.22, rim: 0.2, slip: [0, 0] });
      // It was folded once
      const x = r.between(-0.2, 0.2) * wide;
      p.stroke([[x, -5], [x + 0.5, 14], [x, 34]], { ink: 'hair', w: 0.6, tone: 0.4, press: press.swell, dry: 0.4 });
    });
    // The lower right corner lifts
    const c: Pt[] = [[w - 9, 34], [w + 0.4, 25], [w - 6.4, 27.6]];
    p.body(c, tint('paperShade', 0.6));
    p.hatch(c, { angle: 0.8, gap: 1, w: 0.45, dark: () => 0.5 });
    p.stroke(c, { closed: true, curved: false, w: 0.75, press: press.flat });
    p.stroke(shape, { closed: true, curved: false, w: 0.85, light: 0.62, press: press.flat, ink: 'ink', weight: (x, y) => (x > w - 8 && y > 26 && x + y > w + 26 ? 0 : 1) });
    p.stroke([[w - 9, 34], [w + 0.4, 25]], { w: 1.05 });
  },
});

const ENV = { w: 98, h: 43 };
const STAMP = { l: 52, t: -33, r: 84, b: 6 };

/** The front of an envelope with room for a name, and an engraved frame where the stamp will go. Zero is its middle. */
const envelope: Picture = {
  box: [-ENV.w - 6, -ENV.h - 6, ENV.w + 10, ENV.h + 11],
  spots: { nameA: [-84, -30], nameB: [44, 32], stampA: [STAMP.l + 4, STAMP.t + 4], stampB: [STAMP.r - 4, STAMP.b - 4] },
  draw(p) {
    const { r } = p;
    const { w, h } = ENV;
    const shape = sheetOf(p, -w, -h, w, h, 0.9);
    paperShadow(p, shape, 4.4);
    p.body(shape, tint('paperShade', 0.4));
    p.wash(shape, { pigment: 'paperShade', tone: 0.5, rim: 0.8, slip: [0, 0] });
    p.within(shape, () => {
      // The seams of the back press through
      for (const s of [-1, 1]) {
        p.brush([[s * w, h], [s * w * 0.5, h * 0.2], [s * 6, -h * 0.14]], 'ochre', 0.2, { w: 3, press: press.swell });
        p.stroke([[s * w, h], [s * w * 0.52, h * 0.24], [s * 8, -h * 0.1]], { ink: 'hair', w: 0.5, tone: 0.4, press: press.taper, dry: 0.5 });
      }
      p.wash(blob(r, -w + 10, h - 8, 16, 9, { rough: 0.3 }), { pigment: 'ochre', tone: 0.2, rim: 0.8, slip: [0, 0] });
      p.stipple(shape, { ink: 'hair', gap: 6, w: 0.5, tone: 0.5, dark: () => 0.16 });
      p.hatch(shape, { ink: 'hair', angle: 0.95, gap: 1.6, w: 0.5, dark: (x, y) => clamp(ease(w - 9, w, x) * 0.6 + ease(h - 6, h, y) * 0.55) });
    });
    p.stroke(shape, { closed: true, curved: false, w: 1.05, light: 0.5, press: press.flat });
    // Worn corners
    for (const [x, y] of [[-w, -h], [w, -h], [-w, h]]) p.stroke([[x + Math.sign(-x) * 5, y], [x + Math.sign(-x) * 2.4, y + Math.sign(-y) * 2.2], [x, y + Math.sign(-y) * 4.6]], { ink: 'hair', w: 0.6, tone: 0.6 });
    stampFrame(p, STAMP.l, STAMP.t, STAMP.r, STAMP.b);
  },
};

/** A stamp with nothing on it yet: cut teeth, a double rule, and a turned pattern between the rules. */
function stampFrame(p: Pen, l: number, t: number, right: number, b: number): void {
  const { r } = p;
  const tooth = p.least(2.9, 3.4);
  const teeth: Pt[] = [];
  const walk = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / tooth);
    const nx = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0);
    const ny = -(x1 - x0) / Math.hypot(x1 - x0, y1 - y0);
    for (let i = 0; i < n; i++) for (const [f, o] of [[0, 0], [0.3, 0], [0.42, -0.85], [0.78, -0.85]]) teeth.push([mix(x0, x1, (i + f) / n) + nx * o + r.between(-0.12, 0.12), mix(y0, y1, (i + f) / n) + ny * o + r.between(-0.12, 0.12)]);
  };
  walk(l, t, right, t);
  walk(right, t, right, b);
  walk(right, b, l, b);
  walk(l, b, l, t);
  paperShadow(p, teeth, 1.1);
  p.body(teeth, tint('paper', 0.5, 'white'));
  p.wash(teeth, { pigment: 'paper', tone: 0.6, rim: 0.4, slip: [0, 0] });
  p.stroke(teeth, { closed: true, curved: false, w: 0.72, light: 0.5, press: press.flat, tremble: 0.5 });
  const rect = (d: number): Pt[] => [[l + d, t + d], [right - d, t + d], [right - d, b - d], [l + d, b - d]];
  p.stroke(rect(3), { closed: true, curved: false, w: 0.8, press: press.flat, tremble: 0.6 });
  p.stroke(rect(5.6), { closed: true, curved: false, w: 0.6, press: press.flat, tremble: 0.6 });
  const c = rect(4.3);
  for (let i = 0; i < 4; i++) {
    const a = c[i];
    const z = c[(i + 1) % 4];
    const n = Math.round(Math.hypot(z[0] - a[0], z[1] - a[1]) / p.least(1.3, 1.9));
    for (let j = 0; j < n; j++) {
      const q = (j + 0.5) / n;
      const x = mix(a[0], z[0], q);
      const y = mix(a[1], z[1], q);
      p.stroke([[x - 0.7, y + 0.8], [x + 0.7, y - 0.8]], { w: 0.42, press: press.flat, tremble: 0.4 });
    }
  }
}

/** A postmark: two rings and the waves that kill the stamp. The ring is left empty for a place and a date. */
const postmark: Picture = {
  box: [-60, -26, 26, 26],
  spots: { ringA: [-14, -14], ringB: [14, 14] },
  draw(p) {
    const { r } = p;
    const stamp: Line = { ink: 'red', medium: 'pencil', tone: 1, tremble: 0.7 };
    // It was struck a little to one side: heavy on the right, thin where the hand rocked.
    const rock = r.between(-0.5, 0.5);
    const hard = (x: number, y: number) => clamp(0.78 + x * 0.012 + y * rock * 0.018, 0.3, 1.3);
    const circle = (d: number): Pt[] => Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * 6.2832; return [Math.cos(a) * d, Math.sin(a) * d]; });
    p.stroke(circle(22.4), { ...stamp, closed: true, w: 2.7, press: press.flat, weight: hard });
    p.stroke(circle(18.6), { ...stamp, closed: true, w: 1.4, press: press.flat, weight: hard });
    for (let i = 0; i < 5; i++) {
      const y = -12 + i * 6;
      const wave: Pt[] = [];
      const start = -Math.sqrt(22.4 * 22.4 - y * y) - 1.4;
      for (let j = 0; j <= 12; j++) wave.push([mix(start, -56 + Math.abs(i - 2) * 1.4, j / 12), y + (j & 1 ? 1.7 : -1.7) * (j ? 1 : 0)]);
      p.stroke(wave, { ...stamp, w: 2, press: press.even, weight: hard });
    }
    p.stipple(circle(21), { ink: 'red', medium: 'pencil', tone: 0.6, gap: 5, w: 0.7, dark: (x) => 0.1 + x * 0.004 });
  },
};

/** Wax, poured, and a post horn pressed into it. */
const seal: Picture = {
  box: [-21, -20, 23, 23],
  draw(p) {
    const { r } = p;
    const wax = blob(r, 0, 0, 17, 16.4, { points: 13, rough: 0.09 });
    paperShadow(p, wax, 2.6);
    p.body(wax, tint('red', 0.92));
    p.within(wax, () => {
      p.wash(wax, { pigment: 'red', tone: 0.45, rim: 0.9, slip: [0, 0], bloom: 0.7 });
      p.wash(blob(r, 5, 6, 17, 15, { rough: 0.1 }), { pigment: 'oxblood', tone: 0.4, rim: 0.5, slip: [0, 0] });
    });
    const dish = disc(r, -0.3, -0.3, 11.8, 11.6, 0.012);
    p.wash(dish, { pigment: 'oxblood', tone: 0.45, rim: 0.5, slip: [0, 0] });
    // A hollow: dark on the side of the light, bright on the other
    p.hatch(dish, { angle: 2.25, gap: 1.05, w: 0.58, bow: -0.2, dark: (x, y) => clamp(-0.42 - x * 0.06 - y * 0.075) });
    p.stroke(dish, { closed: true, w: 1, light: -0.55, press: press.flat });
    p.stroke(smooth([[9.6, 5], [6.4, 8.8], [1.4, 10.6]]), { ink: 'rose', w: 1.7, press: press.swell });
    horn(p, 1.1, 1.3, 0.7, { ink: 'oxblood', w: 2.1 });
    horn(p, 0.5, 0.6, 0.7, { ink: 'ink', w: 1 }, tint('rose', 1));
    p.stroke(wax, { closed: true, w: 1.15, light: 0.55, press: press.flat });
    p.hatch(wax, { angle: 0.95, gap: 1.15, w: 0.55, dark: (x, y) => (Math.hypot(x, y) > 12.6 ? clamp(x * 0.03 + y * 0.035) : 0) });
    p.stroke([[-13.4, -3], [-12, -8.4], [-7.4, -12.8]], { ink: 'white', w: 1.9, press: press.swell, tone: 0.9 });
    p.dot(-4, -14, 1.3, { ink: 'white' });
  },
};

/** The post horn: one round turn, a mouthpiece, a bell. Also the sign for sound. */
export function horn(p: Pen, x: number, y: number, k: number, line: Line, fill?: ReturnType<typeof tint>): void {
  const at = (u: number, v: number): Pt => [x + u * k, y + v * k];
  const tube: Pt[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = -2.5 + (i / 20) * 6.6;
    tube.push(at(-2 + Math.cos(a) * 7.6, -0.6 + Math.sin(a) * 7));
  }
  const bell: Pt[] = [at(-3, 5.2), at(5, 4.4), at(11, 1.4), at(14.2, 8.6), at(5.4, 8.6), at(-3, 7.8)];
  if (fill) p.body(smooth(bell, true, 4), fill);
  const w = line.w ?? 1;
  p.stroke(tube, { ...line, w: w * 1.25, press: press.even });
  p.stroke(swellFrom(tube, x - 2 * k, y - 0.6 * k, 0.72), { ...line, w: w * 0.7, press: press.swell });
  p.stroke([at(-3, 5.2), at(5, 4.4), at(11, 1.4)], { ...line, w: w * 1.1, press: press.even });
  p.stroke([at(-3, 7.8), at(5.4, 8.6), at(14.2, 8.6)], { ...line, w: w * 1.2, press: press.even });
  p.stroke([at(11, 1.4), at(13.6, 4.4), at(14.2, 8.6), at(11.8, 5.8), at(11, 1.4)], { ...line, w: w * 0.95, press: press.even });
  p.stroke([at(-8.2, -4.6), at(-12.4, -7), at(-14.6, -7.6)], { ...line, w: w * 1.5, press: press.even });
}

export const desk = {
  pen: pen(false), penTurned: pen(true),
  inkwell0: inkwell(0), inkwell1: inkwell(0.25), inkwell2: inkwell(0.5), inkwell3: inkwell(0.75), inkwell4: inkwell(1),
  drop: drop(true), dropEmpty: drop(false), crumb: crumb(true), crumbEmpty: crumb(false),
  pin, slip: slip(104), slipShort: slip(76), envelope, postmark, seal,
} satisfies Record<string, Picture>;
