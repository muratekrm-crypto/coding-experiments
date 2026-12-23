// What grows and lies low: bushes, grass, flowers, stones, wood.
import { blob, clamp, ease, mix, smooth, swellFrom, type Pt } from '../curve.ts';
import { tint, type Pigment } from '../paints.ts';
import { press, type Line, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { cushion, foot, groundShadow, SUMMER, type Clump, type Leaves } from './plants.ts';

const heap = (pen: Pen, crown: Clump, look: Leaves, clumps: Clump[]) => {
  for (const c of clumps.sort((a, b) => a.y + a.ry - b.y - b.ry)) cushion(pen, c, crown, look);
};

const bush: Picture = {
  box: [-29, -35, 34, 8],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 4, -1, 28, 6);
    const crown: Clump = { x: 0, y: -13, rx: 22, ry: 15 };
    const c = (x: number, y: number, rx: number, ry: number): Clump => ({ x: x + r.between(-2, 2), y: y + r.between(-1.5, 1.5), rx: rx * r.between(0.88, 1.12), ry: ry * r.between(0.88, 1.12) });
    heap(pen, crown, { ...SUMMER, size: 2.7 }, [c(-4, -20, 11, 8.5), c(8, -18, 10, 8), c(-13, -10, 9.5, 8), c(14, -9, 9.5, 7.5), c(1, -9, 11, 8)]);
    foot(pen, 0, 0.6, 44, 4);
  },
};

/** A piece of hedge. Pieces set side by side and overlapping a little grow into one. */
const hedge: Picture = {
  box: [-37, -29, 38, 7],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 12, -1, 22, 5);
    const crown: Clump = { x: 0, y: -10, rx: 34, ry: 11 };
    const look: Leaves = { ...SUMMER, size: 2.3, odd: 'meadow', shade: 'leaf', deep: 'deep', weight: 1.12, light: 0.6 };
    const row: Clump[] = [];
    for (let i = 0; i < 5; i++) row.push({ x: -21 + i * 10.5 + r.between(-2, 2), y: -14.5 + r.between(-1.6, 1.6), rx: 8.4 * r.between(0.9, 1.12), ry: 6.6 * r.between(0.9, 1.1) });
    for (let i = 0; i < 6; i++) row.push({ x: -23 + i * 9.2 + r.between(-1.6, 1.6), y: -6.6 + r.between(-1, 1), rx: 7 * r.between(0.9, 1.12), ry: 6 * r.between(0.9, 1.1) });
    heap(pen, crown, look, row);
    // Twigs that the shears missed.
    for (let i = 0; i < 6; i++) {
      const x = r.between(-24, 24);
      const y = -20 + r.between(-0.5, 1.5);
      const lean = r.between(-1.5, 2);
      pen.touch(x, y + 2, x + lean * 0.3, y - 1, x + lean, y - r.between(2, 4), { w: 0.62, press: press.taper });
    }
    foot(pen, 0, 0.6, 54, 4);
  },
};

/** A blade of grass, with a breath of colour on its shaded side when it is broad enough. */
function blade(pen: Pen, x: number, y: number, tall: number, lean: number, o: Line = {}): Pt {
  const tip: Pt = [x + lean, y - tall];
  pen.touch(x, y, x + lean * 0.12, y - tall * 0.66, tip[0], tip[1], { press: press.taper, ink: 'deep', ...o });
  return tip;
}

const grass = (tall: number, wide: number, blades: number, more?: (pen: Pen) => void, above = 0): Picture => ({
  box: [-wide * 0.5 - tall * 0.5 - 1.6 - above / 2, -tall * 1.12 - 1.4 - above, wide * 0.52 + tall * 0.55 + 2 + above / 2, 3.6],
  draw(pen) {
    const { r } = pen;
    const n = Math.max(3, Math.min(blades, Math.round(wide / pen.least(0.5, 1.2))));
    pen.wash(blob(r, 0.5, -tall * 0.2, wide * 0.6, tall * 0.26, { rough: 0.2 }), { pigment: 'sap', tone: 0.26, rim: 0.2, loose: 1.4 });
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const h = tall * (1 - 0.42 * u * u) * r.between(0.72, 1.18);
      blade(pen, u * wide * 0.36 + r.between(-0.4, 0.4), r.between(-0.5, 0.7), h, (u * 0.62 + r.between(-0.16, 0.2)) * tall, { w: r.between(0.75, 1.15) + 0.15 * u });
    }
    more?.(pen);
  },
});

const tufts = {
  tuft1: grass(6.5, 5, 4),
  tuft2: grass(8, 9, 8),
  tuft3: grass(6, 13, 9),
  // Old grass with ears.
  tuft4: grass(10, 7, 6, (pen) => {
    const { r } = pen;
    for (let i = 0; i < 3; i++) {
      const lean = r.between(-3, 5);
      const [x, y] = blade(pen, r.between(-1.5, 1.5), 0, r.between(10, 12.4), lean, { w: 0.6, ink: 'hair' });
      for (let j = 0; j < 4; j++) pen.touch(x - lean * 0.05 * j, y + j * 0.9, x + 0.5, y + j * 0.9 - 0.4, x + (j & 1 ? 0.9 : -0.6), y + j * 0.9 - 1, { w: 0.9, ink: 'hair', press: press.swell });
    }
  }, 2.4),
  // Plantain: broad leaves flat on the ground.
  tuft5: grass(5, 6, 3, (pen) => {
    const { r } = pen;
    for (const s of [-1, 1, -0.45, 0.5]) {
      const long = 5.6 * r.between(0.85, 1.15);
      const rise = Math.abs(s) < 0.6 ? 4 : 1.7;
      const leaf = smooth([[0, 0.4], [s * long * 0.5, -rise * 1.1 - 0.9], [s * long, -rise], [s * long * 0.55, -rise * 0.35]], true, 5);
      pen.body(leaf, tint(s > 0 ? 'sap' : 'meadow', 0.75));
      pen.wash(leaf, { pigment: 'sap', tone: s > 0 ? 0.55 : 0.25, rim: 0.4, slip: [0.2, 0.2] });
      pen.stroke(leaf, { closed: true, w: 0.72, light: 0.5, press: press.flat, ink: 'deep' });
      pen.touch(0, 0.2, s * long * 0.5, -rise * 0.75, s * long * 0.9, -rise, { w: 0.5, ink: 'deep', press: press.taper });
    }
  }),
};

/** Stems from one foot, each with its head. */
const flowers = (box: Picture['box'], stems: [number, number, number][], head: (pen: Pen, x: number, y: number, k: number) => void, leaves: (pen: Pen, a: Pt, b: Pt) => void): Picture => ({
  box,
  draw(pen) {
    const { r } = pen;
    pen.wash(blob(r, 0.4, -1.2, 5, 1.6, { rough: 0.2 }), { pigment: 'sap', tone: 0.26, rim: 0.2, loose: 1.4 });
    const tips: [number, number, number][] = [];
    for (const [x, lean, tall] of stems) {
      const h = tall * r.between(0.86, 1.1);
      const l = lean + r.between(-1, 1);
      const a: Pt = [x, r.between(-0.3, 0.6)];
      pen.touch(a[0], a[1], x + l * 0.1, -h * 0.6, x + l, -h, { w: 0.8, ink: 'deep', press: press.even });
      leaves(pen, a, [x + l, -h]);
      tips.push([x + l, -h, r.between(0.9, 1.12)]);
    }
    for (let i = 0; i < 4; i++) blade(pen, r.between(-3.5, 3.5), 0.4, r.between(3, 5), r.between(-2.4, 2.8), { w: 0.75 });
    for (const [x, y, k] of tips.sort((a, b) => a[1] - b[1])) head(pen, x, y, k);
  },
});

const thinLeaves = (pen: Pen, [x, y]: Pt, [tx, ty]: Pt) => {
  for (const [t, s] of [[0.25, -1], [0.45, 1], [0.62, -1]]) {
    const px = mix(x, tx, t * t);
    const py = mix(y, ty, t);
    pen.touch(px, py, px + s * 1.1, py - 0.5, px + s * 2, py - 1.7, { w: 0.85, ink: 'deep', press: press.swell });
  }
};

const daisy = flowers([-14, -23, 16, 4], [[-1, -4, 11], [0, 1, 15], [1, 5, 10.5]], (pen, x, y, k) => {
  const { r } = pen;
  const s = pen.least(2.9 * k, 3);
  const disc = blob(r, x, y, s, s * 0.74, { points: 9, rough: 0.12 });
  pen.body(disc, tint('frost', 0.15, 'white'));
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r.between(-0.12, 0.12);
    pen.touch(x + Math.cos(a) * s * 0.35, y + Math.sin(a) * s * 0.26, x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s * 0.55, x + Math.cos(a) * s * 1.02, y + Math.sin(a) * s * 0.76, { w: 0.5 + 0.2 * (Math.cos(a) + Math.sin(a)), press: press.gather, tone: 0.8 });
  }
  pen.stroke(disc, { closed: true, w: 0.62, light: 0.6, press: press.flat });
  const eye = blob(r, x - 0.1, y - 0.2, s * 0.38, s * 0.3, { points: 6, rough: 0.08 });
  pen.body(eye, tint('lamp', 0.95));
  pen.stroke(eye, { closed: true, w: 0.6, light: 0.8, press: press.flat });
}, thinLeaves);

const buttercup = flowers([-14, -19, 17, 4], [[-1, -4.6, 9], [0, -0.6, 12.5], [0.4, 3.6, 8.5], [1, 5.4, 12]], (pen, x, y, k) => {
  const { r } = pen;
  const s = pen.least(2.1 * k, 2.3);
  // Five round petals, seen from a little above
  const from = r.between(0, 1.2);
  const petals: Pt[] = [];
  for (let i = 0; i < 20; i++) {
    const a = from + (i / 20) * 6.2832;
    const d = s * (i % 4 === 0 ? 0.66 : i % 4 === 2 ? 1.08 : 1) * r.between(0.96, 1.05);
    petals.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.72]);
  }
  pen.body(petals, tint('lamp', 0.85));
  pen.wash(petals, { pigment: 'ochre', tone: 0.4, slip: [0.7, 0.7], rim: 0.5 });
  pen.stroke(petals, { closed: true, w: 0.7, light: 0.55, press: press.flat, tremble: 0.5 });
  for (let i = 0; i < 5; i++) {
    const a = from + (i / 5) * 6.2832;
    pen.touch(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.5, x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.36, x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.2, { w: 0.5, press: press.taper });
  }
  pen.dot(x, y, 0.95, { ink: 'road' });
}, thinLeaves);

const harebell = flowers([-18, -22, 21, 4], [[-0.6, -5, 12], [0, 2.4, 16.5], [0.8, 6, 11]], (pen, x, y, k) => {
  const { r } = pen;
  const s = pen.least(2 * k, 2.1);
  const w = r.chance(0.5) ? 1 : -1;
  // The stem nods, the bell hangs.
  pen.touch(x, y, x + w * s * 0.5, y - s * 0.9, x + w * s * 1.1, y - s * 0.1, { w: 0.7, ink: 'deep' });
  const cx = x + w * s * 1.1;
  const bell = smooth([[cx, y - s * 0.2], [cx + s * 0.72, y + s * 0.4], [cx + s * 0.95, y + s * 1.7], [cx + s * 0.3, y + s * 1.4], [cx, y + s * 1.85], [cx - s * 0.35, y + s * 1.4], [cx - s * 0.95, y + s * 1.65], [cx - s * 0.68, y + s * 0.4]], true, 4);
  pen.body(bell, tint('frostShade', 0.75));
  pen.wash(bell, { pigment: 'river', tone: 0.34, slip: [0.5, 0.4], rim: 0.8 });
  pen.stroke(bell, { closed: true, w: 0.76, light: 0.5, press: press.flat });
  pen.touch(cx + s * 0.35, y + s * 0.3, cx + s * 0.5, y + s * 0.8, cx + s * 0.52, y + s * 1.4, { w: 0.55 });
}, thinLeaves);

const parsley = flowers([-18, -30, 19, 4], [[-1, -6, 14], [0.4, 1, 21], [1, 7, 13]], (pen, x, y, k) => {
  const { r } = pen;
  const s = 5 * k;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    const hx = x + u * s;
    const hy = y - s * (0.72 - 0.42 * u * u) + r.between(-0.3, 0.3);
    pen.touch(x, y, x + u * s * 0.3, y - s * 0.3, hx, hy, { w: 0.55, ink: 'deep' });
    const puff = blob(r, hx, hy - 0.3, pen.least(1.35, 1.7), pen.least(0.95, 1.2), { points: 7, rough: 0.2 });
    pen.body(puff, tint('frost', 0.2, 'white'));
    pen.stroke(puff, { closed: true, w: 0.55, light: 0.9, press: press.flat });
    pen.dot(hx + 0.3, hy - 0.1, 0.5);
  }
}, (pen, [x, y], [tx, ty]) => {
  for (const [t, s] of [[0.3, -1], [0.5, 1]]) {
    const px = mix(x, tx, t * t);
    const py = mix(y, ty, t);
    for (let i = 0; i < 4; i++) pen.touch(px + s * i * 0.9, py - i * 0.3, px + s * (i * 0.9 + 0.8), py - i * 0.3 - 0.9, px + s * (i * 0.9 + 1.1), py - i * 0.3 - 1.4 + (i & 1 ? 2 : 0), { w: 0.7, ink: 'deep', press: press.taper });
  }
});

const reeds: Picture = {
  box: [-20, -49, 25, 7],
  draw(pen) {
    const { r } = pen;
    pen.wash(blob(r, 1, -11, 10, 12, { rough: 0.15 }), { pigment: 'meadow', tone: 0.42, rim: 0.25, loose: 2 });
    const n = Math.round(22 / pen.least(1.4, 2.4));
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const tall = 31 * (1 - 0.3 * u * u) * r.between(0.62, 1.12);
      const x = u * 9 + r.between(-0.8, 0.8);
      const lean = u * 6 + r.between(-2, 3.4);
      const broad = r.between(0.72, 1.2);
      const y = r.between(-0.6, 1);
      pen.brush([[x + 0.3, y], [x + lean * 0.15, y - tall * 0.6], [x + lean, y - tall]], u > 0 ? 'sap' : 'meadow', 0.7, { w: 2.1, press: press.taper });
      // Now and then a leaf breaks and hangs.
      if (r.chance(0.18)) {
        const kx = x + lean * 0.5;
        const ky = y - tall * 0.72;
        pen.stroke([[x, y], [x + lean * 0.14, y - tall * 0.4], [kx, ky]], { w: broad, press: press.even });
        pen.touch(kx, ky, kx + lean * 0.4 + 2, ky + 0.4, kx + lean * 0.5 + 4, ky + 6, { w: broad * 0.85, press: press.taper });
      } else pen.touch(x, y, x + lean * 0.12, y - tall * 0.62, x + lean, y - tall, { w: broad * (u > 0.2 ? 1.1 : 0.85), press: press.taper });
    }
    // Bulrushes.
    for (const [x, lean, tall] of [[-3, -3.5, 37], [1.6, 1.4, 41], [5, 6, 33]]) {
      const h = tall * r.between(0.92, 1.05);
      const tx = x + lean + r.between(-1, 1);
      pen.touch(x, 0, x + lean * 0.2, -h * 0.6, tx, -h, { w: 0.9, press: press.even });
      const a = (tx - x) * 0.028;
      const head = smooth([[tx - 1.2 - a, -h + 9], [tx - 1.35, -h + 5], [tx - 0.9 + a, -h + 1], [tx + 0.9 + a, -h + 1], [tx + 1.35, -h + 5], [tx + 1.1 - a, -h + 9]], true, 5);
      pen.body(head, tint('road', 0.85));
      pen.wash(head, { pigment: 'bark', tone: 0.5, slip: [0.7, 0], rim: 0.6 });
      pen.stroke(head, { closed: true, w: 0.95, light: 0.5, press: press.flat });
      pen.hatch(head, { angle: 1.5, gap: 0.8, w: 0.5, dark: (px) => 0.4 + (px - tx) * 0.4 });
      pen.touch(tx, -h + 1, tx + a, -h - 1.5, tx + a * 2, -h - 4, { w: 0.7, press: press.taper });
    }
    for (let i = 0; i < 5; i++) {
      const x = r.between(-13, 3);
      const y = r.between(0.4, 2.8);
      pen.stroke([[x, y], [x + r.between(4, 7), y - 0.3], [x + r.between(9, 14), y + 0.1]], { w: 0.55, tone: 0.7, press: press.swell });
    }
  },
};

/** A boulder with three planes: a lit top, a front that turns away, and a side ruled dark. */
export function boulder(pen: Pen, x: number, y: number, w: number, h: number, o: { pigment?: Pigment; moss?: boolean } = {}): void {
  const { r } = pen;
  const { pigment = 'stone', moss = false } = o;
  const at = (u: number, v: number, j = 0.035): Pt => [x + w * (u + r.between(-j, j)), y - h * (v + r.between(-j, j))];
  const peak = r.between(-0.16, 0.1);
  const shoulder = at(-0.42, r.between(0.5, 0.68));
  const top = at(peak - 0.12, 0.98);
  const top2 = at(peak + 0.14, 0.93);
  const right = at(0.4, r.between(0.5, 0.66));
  const knots: Pt[] = [at(-0.5, 0.1), shoulder, at(-0.3, 0.84), top, top2, at(0.27, 0.82), right, at(0.5, 0.14), at(0.38, -0.05), at(0.05, -0.1), at(-0.36, -0.05)];
  // Broken stone: corners are only just rounded.
  const shape: Pt[] = [];
  for (let i = 0; i < knots.length; i++) {
    const a = knots[(i + knots.length - 1) % knots.length];
    const p = knots[i];
    const b = knots[(i + 1) % knots.length];
    shape.push([mix(p[0], a[0], 0.2), mix(p[1], a[1], 0.2)], p, [mix(p[0], b[0], 0.2), mix(p[1], b[1], 0.2)]);
  }
  const edge = at(r.between(0.02, 0.12), r.between(0.5, 0.6));
  const low = at(r.between(0.08, 0.16), -0.09);
  const side: Pt[] = [top2, knots[5], right, knots[7], knots[8], low, edge];
  const front: Pt[] = [shoulder, [mix(shoulder[0], edge[0], 0.5), mix(shoulder[1], edge[1], 0.5) - h * 0.05], edge, low, knots[10], knots[0]];
  pen.body(shape, tint(pigment, 0.34));
  pen.within(shape, () => {
    pen.wash(front, { pigment, tone: 0.42, rim: 0.4, slip: [0, 0], bloom: 0.5 });
    pen.wash(side, { pigment, tone: 0.5, rim: 0.3, slip: [0, 0] });
    pen.wash(side, { pigment: 'shade', tone: 0.36, rim: 0.4, slip: [0, 0] });
    if (moss) pen.wash(blob(r, x + w * (peak - 0.14), y - h * 0.84, w * 0.3, h * 0.2, { rough: 0.3 }), { pigment: 'sap', tone: 0.6, rim: 0.6, slip: [0, 0] });
  });
  pen.hatch(side, { angle: 0.95, gap: 1.25, w: 0.55, bow: 0.06, dark: (px, py) => clamp(0.42 + ((px - x) / w) * 0.7 + ((py - y + h * 0.5) / h) * 0.3), cross: 0.62 });
  pen.hatch(front, { angle: 1.2, gap: 1.5, w: 0.46, dark: (px, py) => clamp(0.02 + ((px - x) / w) * 0.5 + ((py - y + h * 0.4) / h) * 0.7) });
  pen.stroke([top2, [mix(top2[0], edge[0], 0.5) + w * 0.02, mix(top2[1], edge[1], 0.5)], edge, [mix(low[0], edge[0], 0.4) - w * 0.02, mix(low[1], edge[1], 0.4)]], { w: 0.72, press: press.taper });
  pen.stroke([edge, [mix(shoulder[0], edge[0], 0.55), mix(shoulder[1], edge[1], 0.5) - h * 0.04], [mix(shoulder[0], edge[0], 0.2), mix(shoulder[1], edge[1], 0.2)]], { w: 0.6, press: press.taper, dry: 0.3 });
  pen.stroke(shape, { closed: true, w: 1.05, light: 0.66, press: press.flat, tremble: 0.7 });
  if (w * pen.k > 16) {
    const [cx, cy] = at(-0.24, 0.42, 0.06);
    pen.stroke([[cx, cy], [cx + w * 0.06, cy + h * 0.12], [cx + w * 0.03, cy + h * 0.22], [cx + w * 0.08, cy + h * 0.32]], { w: 0.6, press: press.taper });
  }
}

const stones: Picture = {
  box: [-21, -19, 28, 8],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 7, 1, 20, 4.5);
    boulder(pen, -2 + r.between(-1, 1), -1, 24 * r.between(0.88, 1.08), 14 * r.between(0.8, 1.12), { moss: r.chance(0.7) });
    boulder(pen, 12 + r.between(-1, 1), 1.4, 13 * r.between(0.9, 1.1), 7.4 * r.between(0.85, 1.15));
    boulder(pen, -14 + r.between(-1, 1), 1.6, 7.6 * r.between(0.8, 1.1), 4.8);
    foot(pen, -4, 1.8, 26, 4);
    foot(pen, 13, 2.8, 10, 3);
  },
};

const pebbles: Picture = {
  box: [-11, -7, 15, 5],
  draw(pen) {
    const { r } = pen;
    for (const [x, y, w] of [[-5, -1, 6], [2, 0.6, 7.6], [8, -0.6, 4.6]]) {
      groundShadow(pen, x + w * 0.2, y + 0.4, w * 0.8, 1.6, 0.7);
      boulder(pen, x + r.between(-1, 1), y, w * r.between(0.85, 1.1), w * 0.62);
    }
  },
};

const log: Picture = {
  box: [-31, -23, 36, 9],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, -18, 0.6, 52, 5.5);
    const w = 6.4;
    // It lies from lower left to upper right; we look at the sawn end on the left.
    const a: Pt = [-22, -6];
    const b: Pt = [27, -11];
    const top = smooth([[a[0], a[1] - w], [-6, -13.6], [10, -15], [b[0], b[1] - w * 0.86]]);
    const low = smooth([[a[0], a[1] + w], [-5, 0.4], [11, -2], [b[0], b[1] + w * 0.86]]);
    const bark = [...top, [b[0] + 2.6, b[1] - 1] as Pt, ...low.slice().reverse()];
    const stub: Pt[] = [[6, -14], [8, -19.6], [11.4, -20.6], [11.6, -14]];
    pen.body(stub, tint('bark', 0.45));
    pen.wash(stub, { pigment: 'bark', tone: 0.4, rim: 0.4 });
    pen.stroke([stub[0], stub[1], stub[2], stub[3]], { curved: false, w: 1 });
    pen.hatch(stub, { angle: 1.4, gap: 1.2, w: 0.55, dark: (x) => clamp((x - 7) * 0.25) });
    pen.body(bark, tint('bark', 0.4));
    pen.wash(bark, { pigment: 'bark', tone: 0.32, rim: 0.4, bloom: 0.5 });
    pen.within(bark, () => {
      pen.wash([...low.map(([x, y]): Pt => [x, y - w * 0.95]), ...low.slice().reverse()], { pigment: 'shade', tone: 0.5, rim: 0.3, slip: [0, 0] });
      pen.wash(smooth([[-14, -14], [-2, -17], [14, -17], [12, -12], [0, -10], [-10, -9.5]], true, 5), { pigment: 'sap', tone: 0.7, rim: 0.7, slip: [0, 0] });
    });
    const lines = Math.round((w * 2) / pen.least(1.25, 1.9));
    for (let i = 1; i < lines; i++) {
      const t = i / lines;
      const from = r.between(0, 0.25);
      const line = top.map((p, j): Pt => [mix(p[0], low[j][0], t), mix(p[1], low[j][1], t)]);
      const cut = line.slice(Math.floor(from * line.length), Math.ceil(r.between(0.6, 1) * line.length));
      if (cut.length > 2) pen.stroke(cut, { w: 0.4 + 0.5 * t, press: press.swell, dry: 0.55 - 0.4 * t });
    }
    pen.stroke(top, { w: 0.85, press: press.even, dry: 0.2 });
    pen.stroke(low, { w: 1.5, press: press.even });
    pen.touch(b[0], b[1] - w * 0.86, b[0] + 3.4, b[1] - 1, b[0], b[1] + w * 0.86, { w: 1.4 });
    const end = blob(r, a[0], a[1], w * 0.62, w * 1.02, { points: 9, rough: 0.05 });
    pen.body(end, tint('sienna', 0.35));
    pen.wash(end, { pigment: 'sienna', tone: 0.35, rim: 0.7 });
    for (const k of [0.74, 0.5, 0.28]) pen.stroke(swellFrom(end, a[0] - 0.3, a[1] + 0.3, k), { closed: true, w: 0.55, press: press.swell, dry: 0.4 });
    pen.stroke([[a[0], a[1]], [a[0] + 1, a[1] - 2.4], [a[0] + 2.2, a[1] - 5]], { w: 0.7, press: press.taper });
    pen.stroke(end, { closed: true, w: 1.1, light: 0.4, press: press.flat });
    toadstool(pen, -3, 1.6, 5.4);
    toadstool(pen, 1.6, 2.4, 3.8);
    foot(pen, -18, 2, 14, 4.5);
    foot(pen, 14, 0, 26, 4.5);
  },
};

function toadstool(pen: Pen, x: number, y: number, h: number): void {
  const { r } = pen;
  const lean = r.between(-0.12, 0.12) * h;
  const w = h * 0.62 * r.between(0.9, 1.15);
  const stem: Pt[] = [[x - h * 0.12, y], [x + lean - h * 0.09, y - h * 0.7], [x + lean + h * 0.1, y - h * 0.7], [x + h * 0.16, y]];
  pen.body(stem, tint('ochre', 0.12));
  pen.stroke([stem[0], stem[1]], { w: 0.7 });
  pen.stroke([stem[3], stem[2]], { w: 1 });
  const cx = x + lean;
  const cy = y - h * 0.66;
  const cap = smooth([[cx - w, cy], [cx - w * 0.72, cy - h * 0.3], [cx, cy - h * 0.46], [cx + w * 0.76, cy - h * 0.28], [cx + w, cy + h * 0.02], [cx + w * 0.4, cy + h * 0.1], [cx - w * 0.4, cy + h * 0.09]], true, 5);
  pen.body(cap, tint('ochre', 0.6));
  pen.wash(cap, { pigment: 'road', tone: 0.36, slip: [1.2, 0.9], rim: 0.6 });
  pen.stroke(cap, { closed: true, w: 0.95, light: 0.5, press: press.flat });
  pen.hatch(cap, { angle: 1.2, gap: 1, w: 0.5, bow: -0.15, dark: (px, py) => clamp(((px - cx) / w) * 0.7 + ((py - cy) / h) * 0.6 + 0.15) });
}

const mushrooms: Picture = {
  box: [-13, -17, 18, 5],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 2, 0.4, 14, 3, 0.8);
    toadstool(pen, 1, 0, 12 * r.between(0.9, 1.1));
    toadstool(pen, -5.4, 0.8, 7.6 * r.between(0.85, 1.1));
    toadstool(pen, 6.8, 1.4, 5.4 * r.between(0.85, 1.15));
    foot(pen, 0, 1.6, 20, 4);
  },
};

/** Snow over grass: a small round drift with a few tips looking out. */
const tuftSnow: Picture = {
  box: [-11, -12, 13, 4],
  draw(pen) {
    const { r } = pen;
    for (let i = 0; i < 6; i++) {
      const u = i / 2.5 - 1;
      blade(pen, u * 4, -2, r.between(5, 8), u * 3 + r.between(-1, 1.6), { w: 0.85, ink: 'hair' });
    }
    const drift = smooth([[-9, 0.6], [-6, -2.4], [-1.6, -4.4 * r.between(0.8, 1.15)], [3, -3.8], [7, -1.6], [10, 0.8], [0, 1.8]], true, 5);
    pen.body(drift, tint('frost', 0.12, 'white'));
    pen.wash(smooth([[0, -2.6], [5, -3], [10, 0.6], [2, 1.6], [-4, 1.2]], true, 5), { pigment: 'frostShade', tone: 0.5, rim: 0.5, slip: [0, 0] });
    pen.stroke(drift.slice(2, 27), { curved: false, w: 0.8, weight: (x) => ease(-9, 8, x) + 0.35, press: press.swell });
    pen.hatch(drift, { angle: 0.5, gap: 1.2, w: 0.45, ink: 'indigo', tone: 0.7, dark: (x, y) => clamp((x * 0.09 + y * 0.18) * 0.9) });
  },
};

export const meadow = { bush, hedge, ...tufts, daisy, buttercup, harebell, parsley, reeds, stones, pebbles, log, mushrooms, tuftSnow } satisfies Record<string, Picture>;
