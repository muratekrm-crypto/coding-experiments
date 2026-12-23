// What buildings are made of. Everything is drawn onto a four-cornered face, so it leans with the wall it is on.
import { along, byHand, clamp, cornersOf, ease, mix, part, resample, smooth, type Face, type Pt } from '../curve.ts';
import { tint, type Pigment } from '../paints.ts';
import { press, type Line, type Pen } from '../pen.ts';
import { sway } from '../random.ts';

/** From a building's own measures (right, up, back) to the drawing. We stand in front and a little above. */
export const at = (x: number, up: number, back: number): Pt => [x + back * 0.56, -up - back * 0.38];

export const long = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A ruled line that a hand has drawn: it bows a little and may run past its end. */
export function line(pen: Pen, a: Pt, b: Pt, o: Line = {}, over = 0.6): void {
  const { r } = pen;
  const l = long(a, b) || 1;
  const e = (r.between(-0.3, 1) * over) / l;
  pen.stroke(byHand(r, along(a, b, -e * 0.6), along(a, b, 1 + e)), o);
}

export interface Plane {
  pigment: Pigment;
  /** how strong the colour is */
  tone?: number;
  /** how far it is turned from the light, 0 to 1 */
  dark?: number;
  bloom?: number;
}

/** Colour of a wall or a roof. */
export function plane(pen: Pen, shape: readonly Pt[], { pigment, tone = 0.4, dark = 0, bloom = 0.35 }: Plane): void {
  const wet = resample(shape, 4, true);
  pen.body(shape, tint(pigment, clamp(tone * 0.6 + dark * 0.2)));
  pen.within(shape, () => {
    pen.wash(wet, { pigment, tone: clamp(tone * 0.8), rim: 0.45, slip: [0.5, 0.5], loose: 1.2, bloom });
    if (dark > 0) pen.wash(wet, { pigment: 'shade', tone: 0.5 * dark, rim: 0.3, slip: [0.2, 0.2] });
  });
}

/** Rubble in courses. Stones are only told where the wall is damp, dark or broken; the rest is left to the eye. */
export function stonework(pen: Pen, f: Face, { size = 4.2, much = 0.5, dark = 0 }: { size?: number; much?: number; dark?: number } = {}): void {
  const { r } = pen;
  const wide = long(f(0, 0.5), f(1, 0.5));
  const high = long(f(0.5, 0), f(0.5, 1));
  const rows = Math.max(2, Math.round(high / pen.least(size, 5)));
  const salt = r.between(0, 1000);
  for (let i = 0; i < rows; i++) {
    const t0 = i / rows;
    const t1 = (i + 1) / rows;
    let s = r.between(-0.05, 0);
    while (s < 1) {
      const step = (pen.least(size, 5) * r.between(1.1, 2.4)) / wide;
      const a = clamp(s);
      const b = clamp(s + step);
      s += step;
      if (b - a < 0.02) continue;
      const near = Math.max(0, 0.32 - Math.min(a, 1 - b)) * 1.1 + 0.25 * t1;
      if (sway(salt + a * wide * 0.09 + i * 3.7) * 0.5 + 0.5 > much + near) continue;
      const g = 0.12 / rows;
      const w = 0.5 + 0.32 * dark;
      const p = f(a + 0.012, t1 - g);
      const q = f(b - 0.012, t1 - g);
      const c = f(b - 0.008, t0 + g * 2);
      if (r.chance(0.28)) pen.wash([f(a, t0), f(b, t0), f(b, t1), f(a, t1)], { pigment: r.pick(['hair', 'ochre', 'stone'] as const), tone: 0.28, rim: 0.3, slip: [0, 0] });
      pen.touch(p[0], p[1], mix(p[0], q[0], 0.5), mix(p[1], q[1], 0.5) + r.between(-0.2, 0.3), q[0], q[1], { w, press: press.gather });
      pen.touch(q[0], q[1], c[0] + r.between(-0.2, 0.3), mix(q[1], c[1], 0.5), c[0], c[1], { w, press: press.taper });
      if (r.chance(0.4)) {
        const d = f(a + 0.01, t0 + g * 2);
        pen.touch(p[0], p[1], d[0] - 0.2, mix(p[1], d[1], 0.5), d[0], d[1], { w: 0.45, press: press.taper });
      }
    }
  }
}

/** Square stones up a corner. `side` says into which half of the face they reach. */
export function quoins(pen: Pen, f: Face, side: 0 | 1, count: number, reach: number): void {
  const { r } = pen;
  for (let i = 0; i < count; i++) {
    const t0 = i / count + 0.008;
    const t1 = (i + 1) / count - 0.008;
    const w = reach * (i & 1 ? 1 : 0.62) * r.between(0.92, 1.08);
    const [a, b] = side ? [1 - w, 1] : [0, w];
    const stone = [f(a, t0), f(b, t0), f(b, t1), f(a, t1)];
    pen.wash(stone, { pigment: 'stone', tone: 0.45, rim: 0.4, slip: [0, 0] });
    pen.stroke([stone[3], stone[2]], { w: 0.7 });
    pen.stroke(side ? [stone[0], stone[3]] : [stone[1], stone[2]], { w: 0.7 });
    pen.stroke([stone[0], stone[1]], { w: 0.42 });
  }
}

/** Upright or lying boards. Each has its own colour, a gap line, a bit of grain and now and then a nail. */
export function boards(pen: Pen, f: Face, count: number, { lying = false, pigment = 'wood' as Pigment, dark = 0, grain = 0.5 } = {}): void {
  const { r } = pen;
  const g: Face = lying ? (s, t) => f(t, s) : f;
  for (let i = 0; i < count; i++) {
    const a = i / count;
    const b = (i + 1) / count;
    const board = [g(a, 0), g(b, 0), g(b, 1), g(a, 1)];
    if (r.chance(0.6)) pen.wash(board, { pigment, tone: r.between(0.08, 0.34), rim: 0.2, slip: [0, 0] });
    if (i) pen.stroke(byHand(r, g(a, r.between(0, 0.02)), g(a, r.between(0.97, 1.01))), { w: 0.62 + 0.4 * dark + r.between(-0.1, 0.2), press: press.even, dry: 0.12 });
    const wide = long(g(a, 0.5), g(b, 0.5));
    if (wide * pen.k > 3.4) {
      for (let j = 0; j < 2; j++) {
        if (r() > grain) continue;
        const s = mix(a, b, r.between(0.25, 0.8));
        const t = r.between(0, 0.5);
        pen.stroke([g(s, t), g(s + 0.1 / count, t + 0.15), g(s, t + r.between(0.25, 0.45))], { w: 0.42, press: press.swell, tone: 0.8 });
      }
    }
  }
}

/**
 * Thatch over one slope: `f` runs from the ridge (t = 0) to the eaves (t = 1). Straw hangs down the slope in
 * layers, thickest at the eaves and on the side away from the light.
 */
export function thatch(pen: Pen, f: Face, { layers = 4, dark = 0 }: { layers?: number; dark?: number } = {}): void {
  const { r } = pen;
  const wide = long(f(0, 0.5), f(1, 0.5));
  const n = Math.round(wide / pen.least(1.15, 1.75));
  for (let layer = 0; layer < layers; layer++) {
    const low = (layer + 1) / layers;
    const phase = r.between(0, 1000);
    for (let i = 0; i < n; i++) {
      const s = (i + r.between(0.1, 0.9)) / n;
      // Straw lies in bundles: some catch the light, some hang in the shade of the next.
      const d = clamp(0.2 + dark * 0.5 + 0.34 * s + 0.12 * low + 0.26 * sway(phase + s * wide * 0.16));
      if (r() > d * 1.25 + 0.06) continue;
      const end = low + r.between(-0.09, 0.03);
      const start = end - (r.between(0.35, 1.05) * (0.7 + 0.5 * d)) / layers;
      const a = f(s, Math.max(0, start));
      const b = f(s + r.between(-0.008, 0.008), Math.min(1.02, end));
      pen.touch(a[0], a[1], mix(a[0], b[0], 0.5) + r.between(-0.3, 0.3), mix(a[1], b[1], 0.5), b[0], b[1], { w: 0.38 + 0.5 * d, press: press.gather });
    }
  }
}

/** The straw's cut edge: a thick soft lip, ruled short and dark underneath. */
export function eaves(pen: Pen, a: Pt, b: Pt, thick: number, dark = 0.5): void {
  const { r } = pen;
  const n = Math.round(long(a, b) / pen.least(1.05, 1.8));
  const lip = smooth([a, along(a, b, 0.33), along(a, b, 0.67), b]);
  const low = smooth([[a[0] + 0.6, a[1] + thick * 0.8], [mix(a[0], b[0], 0.33), mix(a[1], b[1], 0.33) + thick * 1.05], [mix(a[0], b[0], 0.67), mix(a[1], b[1], 0.67) + thick], [b[0] - 0.4, b[1] + thick * 0.8]]);
  const shape = [...lip, ...low.slice().reverse()];
  pen.body(shape, tint('thatch', 0.9));
  pen.wash(shape, { pigment: 'bark', tone: 0.2 + 0.3 * dark, rim: 0.3, slip: [0, 0.2] });
  for (let i = 0; i < n; i++) {
    const t = (i + r()) / n;
    const p = lip[Math.round(t * (lip.length - 1))];
    const h = thick * r.between(0.65, 1.12);
    pen.touch(p[0], p[1] + r.between(0, 0.5), p[0] + r.between(-0.2, 0.2), p[1] + h * 0.5, p[0] + r.between(-0.3, 0.3), p[1] + h, { w: 0.55 + 0.35 * dark, press: press.even });
  }
  pen.stroke(low, { w: 1.1, press: press.even, dry: 0.15, curved: false });
}

/** Slates or tiles in rows, whole in the shade and half forgotten in the light. */
export function tiles(pen: Pen, f: Face, rows: number, { much = 0.6, wavy = false, pigment = 'slate' as Pigment, dark = 0 } = {}): void {
  const { r } = pen;
  const count = Math.max(1, Math.min(rows, Math.floor(long(f(0.5, 0), f(0.5, 1)) / pen.least(1.4, 3))));
  const wide = long(f(0, 0.5), f(1, 0.5));
  const cols = Math.max(3, Math.round(wide / pen.least(wavy ? 2.5 : 3.2, 3.6)));
  const salt = r.between(0, 1000);
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const row: Pt[] = [];
    for (let j = 0; j <= cols * 2; j++) {
      const s = j / (cols * 2);
      row.push(f(s, t + (wavy ? (j & 1 ? 0.2 : -0.12) / count : 0.05 * sway(salt + j * 0.8 + i * 7)) - 0.02));
    }
    if (i < count) {
      const phase = salt + i * 13;
      pen.stroke(row, { w: 0.62 + 0.3 * dark, press: press.flat, weight: (_x, _y, u) => (sway(phase + u * wide * 0.11) * 0.5 + 0.5 > much + 0.35 * u + 0.2 * dark ? 0 : 0.7 + 0.4 * u) });
    }
    for (let j = 0; j < cols; j++) {
      const s = (j + (i & 1 ? 0.5 : 0) + r.between(-0.12, 0.12)) / cols;
      if (s > 1 || s < 0.01) continue;
      const told = sway(salt + i * 13 + s * wide * 0.11) * 0.5 + 0.5 < much + 0.35 * s + 0.2 * dark;
      if (r.chance(0.13)) pen.wash([f(s, t - 1 / count), f(Math.min(1, s + 1 / cols), t - 1 / count), f(Math.min(1, s + 1 / cols), t), f(s, t)], { pigment: r.chance(0.3) ? 'ochre' : pigment, tone: 0.36, rim: 0.2, slip: [0, 0] });
      if (!told || r.chance(0.2)) continue;
      const a = f(s, t - 0.95 / count);
      const b = f(s, t - 0.05 / count);
      pen.touch(a[0], a[1], mix(a[0], b[0], 0.5) + 0.1, mix(a[1], b[1], 0.5), b[0], b[1], { w: 0.5 + 0.25 * dark, press: press.even });
    }
  }
}

/** A window with bars. It is dark inside; the panes catch a little sky. */
export function pane(pen: Pen, f: Face, cols: number, rows: number, { frame = 'white' as Pigment, sill = true, arch = 0 } = {}): void {
  const { r } = pen;
  const c = cornersOf(f);
  const top = arch ? smooth([f(0, 0.2), f(0.2, -arch * 0.6), f(0.5, -arch), f(0.8, -arch * 0.6), f(1, 0.2)]) : [c[0], c[1]];
  const hole: Pt[] = [...top, c[2], c[3]];
  pen.body(hole, tint(frame, 0.3));
  const glass = part(f, 0.1, 0.09, 0.92, 0.94);
  const inner: Pt[] = arch ? [...smooth([glass(0, 0.2), glass(0.2, -arch * 0.5), glass(0.5, -arch * 0.9), glass(0.8, -arch * 0.5), glass(1, 0.2)]), glass(1, 1), glass(0, 1)] : cornersOf(glass);
  pen.body(inner, tint('glass', 0.8));
  pen.wash(inner, { pigment: 'glass', tone: 0.7, rim: 0.5, slip: [0.5, 0.4] });
  pen.hatch(inner, { angle: 0.85, gap: 1, w: 0.5, dark: () => 0.5 });
  const bar = pen.least(0.62, 1);
  for (let i = 1; i < cols; i++) pen.stroke([glass(i / cols, arch ? -arch * 0.7 : 0), glass(i / cols, 1)], { ink: 'paper', w: (bar * pen.k) / pen.nib, press: press.flat, tremble: 0.5 });
  for (let i = 1; i < rows; i++) pen.stroke([glass(0, i / rows), glass(1, i / rows)], { ink: 'paper', w: (bar * pen.k) / pen.nib, press: press.flat, tremble: 0.5 });
  pen.stroke(hole, { closed: true, curved: false, w: 0.85, press: press.flat, light: 0.25 });
  if (sill) {
    const a = f(-0.12, 1.02);
    const b = f(1.14, 1.02);
    line(pen, a, b, { w: 1.6 });
    // The sill's own short shadow on the wall.
    for (let i = 0; i < 4; i++) {
      const p = f(0.1 + i * 0.28, 1.08);
      pen.touch(p[0], p[1], p[0] + 0.3, p[1] + 0.9, p[0] + 0.5, p[1] + r.between(1.2, 2), { w: 0.5, press: press.taper });
    }
  }
}

/** A plank door in its frame, with hinges and a latch. */
export function door(pen: Pen, f: Face, { pigment = 'slate' as Pigment, arch = 0, planks = 4 } = {}): void {
  const c = cornersOf(f);
  const top = arch ? smooth([f(0, 0.12), f(0.18, -arch * 0.55), f(0.5, -arch), f(0.82, -arch * 0.55), f(1, 0.12)]) : [c[0], c[1]];
  const leaf: Pt[] = [...top, c[2], c[3]];
  pen.body(leaf, tint(pigment, 0.7));
  pen.within(leaf, () => {
    pen.wash(leaf, { pigment, tone: 0.45, rim: 0.7, slip: [0.6, 0.5], bloom: 0.4 });
    // Set back in the wall: the frame's shade falls along the top and the left.
    pen.hatch([f(-0.1, -arch - 0.1), f(1.1, -arch - 0.1), f(1.1, 0.16), f(0.2, 0.14), f(0.16, 1), f(-0.1, 1)], { angle: 0.85, gap: 1, w: 0.6, dark: () => 0.75 });
  });
  const n = Math.max(2, Math.min(planks, Math.floor(long(c[0], c[1]) / pen.least(1.4, 2.2))));
  for (let i = 1; i < n; i++) line(pen, f(i / n, arch ? -arch * 0.8 : 0.02), f(i / n, 1), { w: 0.55 }, 0);
  for (const t of [0.24, 0.76]) pen.stroke([f(0.02, t), f(0.3, t - 0.01), f(0.52, t)], { w: 1, press: press.taper });
  const knob = f(0.84, 0.55);
  pen.dot(knob[0], knob[1], 1.5);
  pen.stroke(leaf, { closed: true, curved: false, w: 1.1, press: press.flat, light: 0.2 });
  line(pen, f(-0.14, 1.01), f(1.18, 1.01), { w: 1.5 });
}

/** A chimney of brick or stone with a pot. `x, y` is the middle of its foot on the roof. Returns its mouth. */
export function chimney(pen: Pen, x: number, y: number, wide: number, high: number, { pigment = 'tile' as Pigment, pot = true } = {}): Pt {
  const { r } = pen;
  const d = wide * 0.55;
  const front: Pt[] = [[x - wide / 2, y - high], [x + wide / 2, y - high], [x + wide / 2, y + wide * 0.25], [x - wide / 2, y - wide * 0.1]];
  const side: Pt[] = [[x + wide / 2, y - high], [x + wide / 2 + d * 0.56, y - high - d * 0.38], [x + wide / 2 + d * 0.56, y - d * 0.1], [x + wide / 2, y + wide * 0.25]];
  plane(pen, front, { pigment, tone: 0.55 });
  plane(pen, side, { pigment, tone: 0.6, dark: 0.7 });
  const rows = Math.max(2, Math.floor(high / pen.least(1.5, 2.4)));
  const f: Face = (s, t) => along(along(front[0], front[1], s), along(front[3], front[2], s), t);
  for (let i = 1; i < rows; i++) {
    if (r.chance(0.2)) continue;
    const a = f(r.between(0, 0.3), i / rows);
    const b = f(r.between(0.7, 1), i / rows);
    pen.stroke([a, b], { w: 0.5 });
    const s = i & 1 ? 0.3 : 0.62;
    pen.stroke([f(s, i / rows), f(s, (i - 0.95) / rows)], { w: 0.45 });
  }
  pen.hatch(side, { angle: 1.3, gap: 0.9, w: 0.55, dark: () => 0.7 });
  pen.stroke([front[3], front[0], front[1], front[2]], { curved: false, w: 0.95, press: press.flat });
  pen.stroke([side[0], side[1], side[2]], { curved: false, w: 1.2, press: press.flat });
  // A course that juts out under the top.
  const cap: Pt[] = [[x - wide * 0.62, y - high - 1.6], [x + wide * 0.62, y - high - 1.6], [x + wide * 0.62 + d * 0.56, y - high - 1.6 - d * 0.38], [x + wide * 0.62 + d * 0.56, y - high + 0.4 - d * 0.38], [x + wide * 0.62, y - high + 0.6], [x - wide * 0.62, y - high + 0.6]];
  pen.body(cap, tint(pigment, 0.7));
  pen.stroke(cap, { closed: true, curved: false, w: 0.9, press: press.flat, light: 0.3 });
  const mouth: Pt = [x + d * 0.24, y - high - (pot ? 6.4 : 2.4)];
  if (pot) {
    const p: Pt[] = [[mouth[0] - 1.7, y - high - 2], [mouth[0] - 1.3, mouth[1]], [mouth[0] + 1.3, mouth[1]], [mouth[0] + 1.8, y - high - 2]];
    pen.body(p, tint('sienna', 0.8));
    pen.wash(p, { pigment: 'road', tone: 0.35, slip: [0.9, 0], rim: 0.4 });
    pen.stroke(p, { closed: true, curved: false, w: 0.85, light: 0.4, press: press.flat });
    pen.touch(mouth[0] - 1.7, mouth[1], mouth[0], mouth[1] - 0.6, mouth[0] + 1.7, mouth[1], { w: 1.3 });
  }
  return mouth;
}

/** The dark that a roof throws on the wall under it. */
export function underEaves(pen: Pen, f: Face, deep: number, strength = 0.8): void {
  const band = part(f, 0, 0, 1, deep);
  pen.wash(resample(cornersOf(band), 4, true), { pigment: 'shade', tone: 0.36 * strength, rim: 0.4, slip: [0, 0], loose: 0.8 });
  const top = f(0.5, 0)[1];
  const low = f(0.5, deep)[1];
  pen.hatch(cornersOf(band), { angle: 1.05, gap: 1.15, w: 0.55, dark: (_x, y) => strength * (1 - ease(top + (low - top) * 0.45, low, y) * 0.8) });
}
