import { blob, clamp, mix, smooth, type Pt } from '../curve.ts';
import { tint } from '../paints.ts';
import { press, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';
import { cushion, foot, groundShadow, limb, roots, SUMMER, type Clump, type Leaves } from './plants.ts';

/** Places a cushion by angle and distance from the middle of a crown. */
const round = (pen: Pen, crown: Clump, angle: number, far: number, size: number, flat = 0.78): Clump => {
  const rx = size * pen.r.between(0.86, 1.16);
  const f = far * pen.r.between(0.93, 1.07);
  const a = angle + pen.r.between(-0.12, 0.12);
  return { x: crown.x + Math.cos(a) * f * crown.rx, y: crown.y + Math.sin(a) * f * crown.ry, rx, ry: rx * flat * pen.r.between(0.9, 1.1), turn: pen.r.between(-0.2, 0.2) };
};
const heap = (pen: Pen, crown: Clump, look: Leaves, clumps: Clump[]) => {
  for (const c of clumps.sort((a, b) => a.y - b.y)) cushion(pen, c, crown, look);
};

/** Broad and heavy, limbs to both sides, sky between the cushions. Some are squat, some tall, some lean from the wind. */
const oak: Picture = {
  box: [-50, -97, 58, 12],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 2, 0, 46, 8);
    const way = r.chance(0.5) ? 1 : -1;
    const lean = way * r.between(0, 6);
    const tall = r.between(0.88, 1.12);
    const crown: Clump = { x: lean, y: -20 - 32 * tall, rx: 36 * r.between(0.92, 1.06) / Math.sqrt(tall), ry: 32 * tall };
    const back: Clump[] = [];
    const n = r.whole(6, 8);
    const start = r.between(-0.3, 0.3);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 1.06 + start * 0.4 + (Math.PI * 1.12 * i) / (n - 1);
      back.push(round(pen, crown, a, 0.64 + 0.1 * Math.abs(Math.cos(a)), r.between(9.5, 14.5) - 1.5 * Math.abs(Math.cos(a))));
    }
    heap(pen, crown, SUMMER, back);
    const x = lean * 0.4;
    const y = -24 - 4 * (tall - 1);
    limb(pen, [[x + 1, y + 4], [x - 9, y - 9], [x - 22, y - r.between(9, 18)]], 3.4, 1.2, { under: 0.5 });
    limb(pen, [[x + 1, y + 5], [x + 11, y - 7], [x + 24, y - r.between(8, 16)]], 3.6, 1.2, { under: 0.5 });
    limb(pen, [[x + 0.5, y], [x - way * 3, y - 14], [x + lean * 0.4, y - 32]], 4.4, 1.6, { under: 0.4 });
    limb(pen, [[0, 1.2], [way * r.between(-2, 1), -9], [x + way * r.between(-0.6, 1.4), -18], [x, -31]], r.between(7.8, 9.6), 5, { under: 0.45 });
    roots(pen, 0, 0.8, 8);
    const front = [
      round(pen, crown, 2.7 + start, 0.6, 13), round(pen, crown, 0.45 + start, 0.62, 13), round(pen, crown, -2.2 + start, 0.28, 14),
      round(pen, crown, -0.7 + start, 0.32, r.between(11, 14)), round(pen, crown, 1.9 + start, 0.24, 11),
    ];
    // One cushion fewer here and there: the gap shows the limbs.
    if (r.chance(0.6)) front.splice(r.pick([2, 4]), 1);
    heap(pen, crown, SUMMER, front);
    foot(pen, 0, 1.6, 20, 5);
  },
};

const FLAME: Leaves = { ...SUMMER, size: 2.7, mark: 'flick', pale: 'meadow', shade: 'sap', deep: 'deep' };

/** A Lombardy poplar: one tall flame. */
const poplar: Picture = {
  box: [-23, -120, 34, 9],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 28, 5.5);
    limb(pen, [[0, 1], [0.4, -12], [0, -26]], 4.6, 3, { under: 0.6 });
    roots(pen, 0, 0.6, 4);
    const lean = r.between(-5, 5);
    const stout = r.between(0.85, 1.2);
    const crown: Clump = { x: lean * 0.5, y: -62, rx: 14, ry: 50 };
    const clumps: Clump[] = [];
    const rows = 7;
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1);
      const y = -103 + (stout - 0.85) * 18 + t * (80 - (stout - 0.85) * 18);
      const half = 9.5 * stout * Math.pow(Math.sin(Math.PI * (0.12 + 0.72 * t)), 0.7);
      const ry = r.between(11, 14) * (0.8 + 0.3 * t);
      if (i > 0) {
        clumps.push({ x: lean * (1 - t) - half * r.between(0.5, 0.75), y: y + r.between(-3, 3), rx: half * 0.62, ry, turn: -0.12 });
        clumps.push({ x: lean * (1 - t) + half * r.between(0.5, 0.75), y: y + r.between(-3, 3), rx: half * 0.66, ry, turn: 0.12 });
      }
      clumps.push({ x: lean * (1 - t) + r.between(-1, 1), y: y - 3, rx: half * 0.78, ry: ry * 1.05, turn: 0 });
    }
    heap(pen, crown, FLAME, clumps);
    foot(pen, 0, 1, 14, 5);
  },
};

const CEDAR: Leaves = { ...SUMMER, size: 2.9, mark: 'dash', pale: 'meadow', odd: 'meadow', shade: 'fir', deep: 'deep', weight: 1.05, light: 0.5 };

/** Wide and level: shelves of leaves on long arms, wider than it is tall. */
const spreading: Picture = {
  box: [-66, -83, 68, 10],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 2, 0, 58, 8);
    const way = r.chance(0.5) ? 1 : -1;
    const lift = r.between(-4, 4);
    const crown: Clump = { x: 0, y: -48, rx: 50, ry: 30 };
    const shelf = (x: number, y: number, rx: number, ry: number): Clump =>
      ({ x: way * x + r.between(-4, 4), y: y + (lift * x) / 38 + r.between(-2.4, 2.4), rx: rx * r.between(0.84, 1.14), ry: ry * r.between(0.88, 1.14), turn: r.between(-0.07, 0.07) + way * x * 0.0022 });
    const arm = (...line: [number, number][]): Pt[] => line.map(([x, y]) => [way * x, y + (lift * x) / 38]);
    heap(pen, crown, CEDAR, [shelf(-25, -56, 20, 7.5), shelf(27, -58, 19, 7.5), shelf(-2, -66, 22, 8.5)]);
    limb(pen, arm([0, -20], [-14, -33], [-34, -37]), 4, 1.2, { under: 0.5 });
    limb(pen, arm([1, -22], [16, -36], [37, -41]), 4, 1.2, { under: 0.5 });
    limb(pen, arm([0.5, -28], [-6, -43], [-15, -50]), 3.2, 1.1, { under: 0.4 });
    limb(pen, arm([1, -30], [8, -45], [17, -51]), 3.2, 1.1, { under: 0.4 });
    limb(pen, arm([-0.4, 1.2], [r.between(-1, 2), -10], [r.between(-1.4, 0.4), -22], [1.5, -40], [0, -58]), 8, 2, { under: 0.3 });
    roots(pen, way * -0.4, 0.8, 7.6);
    const low = [shelf(-37, -38.5, 18, 7), shelf(38, -42.5, 19, 7), shelf(9, -46, 17, 6.5), shelf(-15, -49, 14, 6)];
    if (r.chance(0.5)) low.pop();
    low.push(shelf(-1, -58, 13, 5.5));
    heap(pen, crown, CEDAR, low);
    foot(pen, 0, 1.6, 20, 5);
  },
};

const ORCHARD: Leaves = { ...SUMMER, size: 3.2, pale: 'young', odd: 'meadow', shade: 'sap', deep: 'leaf', weight: 0.92, light: 0.42 };

/** Small, old and crooked, with a prop under one arm and apples that nobody has picked. */
const orchard: Picture = {
  box: [-33, -64, 36, 9],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 33, 6);
    const way = r.chance(0.5) ? 1 : -1;
    const crown: Clump = { x: way * 3, y: -38, rx: 25, ry: 19 };
    heap(pen, crown, ORCHARD, [round(pen, crown, -1.6, 0.6, 10.5), round(pen, crown, -2.6, 0.7, 9), round(pen, crown, -0.6, 0.72, 9)]);
    limb(pen, [[way * 2, -14], [way * -6, -22], [way * -17, -30]], 3, 1, { under: 0.4 });
    limb(pen, [[way * 3, -15], [way * 10, -24], [way * 17, -33]], 2.8, 1, { under: 0.4 });
    limb(pen, [[way * 3, -18], [way * 2, -28], [way * 5, -40]], 2.8, 1);
    limb(pen, [[0, 0.8], [way * -1.8, -5], [way * 2.4, -11], [way * 2.6, -20]], 5.8, 3.4, { under: 0.35 });
    // The prop: a forked pole.
    const px = way * 15;
    pen.stroke([[px + way * 2, 0.6], [px, -14], [px - way * 0.8, -26]], { w: 1.5, press: press.even });
    pen.touch(px - way * 0.4, -23, px + way * 1.5, -25, px + way * 2.4, -28, { w: 1.1 });
    roots(pen, 0, 0.6, 5);
    const front = [round(pen, crown, 2.6, 0.62, 9.5), round(pen, crown, 0.55, 0.64, 10), round(pen, crown, -1.1, 0.2, 11)];
    heap(pen, crown, ORCHARD, front);
    const seen: Pt[] = [];
    for (let i = 0; i < 40 && seen.length < 8; i++) {
      const c = r.pick(front);
      const a = r.between(0, 6.28);
      const d = Math.sqrt(r()) * 0.8;
      const p: Pt = [c.x + Math.cos(a) * c.rx * d, c.y + Math.sin(a) * c.ry * d];
      if (seen.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 6)) seen.push(p);
    }
    for (const [x, y] of seen) apple(pen, x, y, 2);
    apple(pen, way * -9 + r.between(-2, 2), 1.8, 1.7);
    apple(pen, way * -17 + r.between(-2, 2), 3.4, 1.7);
    foot(pen, 0, 1.2, 16, 4);
  },
};

function apple(pen: Pen, x: number, y: number, size: number): void {
  const s = pen.least(size, 1.6);
  const skin = blob(pen.r, x, y, s, s * 0.95, { points: 6, rough: 0.04 });
  pen.body(skin, tint('lamp', 0.95));
  pen.brush([[x + s * 0.5, y - s * 0.6], [x + s * 0.62, y + s * 0.1], [x, y + s * 0.6]], 'road', 0.7, { w: (s * pen.k * 0.8) / pen.nib, press: press.swell });
  pen.stroke(skin, { closed: true, w: 0.8, light: 0.6, press: press.flat, tremble: 0.4 });
  pen.touch(x, y - s * 0.7, x + s * 0.1, y - s * 1.2, x + s * 0.5, y - s * 1.6, { w: 0.8 });
}

/** A weeping willow: strands that fall from a round head almost to the ground. */
const willow: Picture = {
  box: [-54, -89, 55, 10],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 2, 0, 46, 7.5);
    const lean = r.between(-6, 6);
    const bend = r.between(-2.2, 2.2);
    const back = [[-9, -74, -29, -20, 7, 0.15], [9, -74, 30, -18, 7, 0.95], [-2, -76, -13, -36, 8, 0.6], [3, -76, 12, -34, 8, 0.95]];
    for (const [a, b, c, d, e, f] of back) lock(pen, a + lean, b, c + lean, d + r.between(-4, 4), e, f);
    limb(pen, [[0, -24], [-5, -40], [-13, -54]], 3.2, 1.2, { under: 0.6 });
    limb(pen, [[0, -24], [6, -40], [12, -56]], 3.2, 1.2, { under: 0.6 });
    limb(pen, [[0, 1.2], [bend, -10], [lean * 0.3 - bend * 0.5, -24], [lean, -62]], r.between(6.6, 8.6), 2.4, { under: 0.7 });
    roots(pen, 0, 0.8, 7);
    const front = [
      [-10, -74, -37, -12, 5.5, 0], [11, -74, 38, -10, 5.5, 0.95], [-7, -78, -22, -27, 7, 0.1], [8, -78, 23, -24, 7, 0.66],
      [1, -81, 1, -44, 8, 0.4], [-3, -81, -10, -40, 7, 0.16], [4, -81, 12, -38, 7, 0.52],
    ];
    front.forEach(([a, b, c, d, e, f], i) => {
      if (i < 4 && r.chance(0.12)) return;
      lock(pen, a + lean, b, c + lean + r.between(-2, 2), d + r.between(-11, 6), e, f);
    });
    foot(pen, 0, 1.6, 20, 5);
  },
};

/** One lock of a willow: strands from a point on the head, over, and down to a ragged hem. */
function lock(pen: Pen, x0: number, y0: number, x1: number, hem: number, wide: number, shade: number): void {
  const { r } = pen;
  const out = Math.sign(x1);
  const far = Math.abs(x1 - x0);
  const strand = (off: number, end: number): Pt[] => [
    [x0 + off * 0.45, y0 + Math.abs(off) * 0.22],
    [mix(x0, x1, 0.62) + off * 0.75, y0 - 3 - far * 0.05 + Math.abs(off) * 0.3 + far * 0.1],
    [x1 + off * 0.98, mix(y0, hem, 0.36)],
    [x1 + off + out * 0.6, mix(y0, hem, 0.7)],
    [x1 + off + out * 0.4, end],
  ];
  const tips = Math.max(2, Math.round((wide * 2) / pen.least(4.4, 5)));
  const ends = Array.from({ length: tips }, () => hem + r.between(-11, 4));
  const hang = (u: number) => {
    const at = clamp((u * 0.5 + 0.5) * tips, 0, tips - 0.001);
    const f = Math.abs((at % 1) - 0.5) * 2;
    return ends[Math.floor(at)] - f * f * 9;
  };
  const left = smooth(strand(-wide, hang(-1)));
  const right = smooth(strand(wide, hang(1)));
  const low: Pt[] = [];
  for (let i = 1; i < tips * 6; i++) low.push([x1 + out * 0.4 + ((i / (tips * 6)) * 2 - 1) * wide, hang((i / (tips * 6)) * 2 - 1)]);
  const shape = [...left, ...low, ...right.slice().reverse()];
  pen.body(shape, tint('young', 0.42 + 0.34 * shade));
  pen.wash(shape, { pigment: 'meadow', tone: 0.3 + 0.4 * shade, rim: 0.3, slip: [0.3, 0.3], bloom: 0.4 });
  const split = low.findIndex(([x]) => x > x1 + wide * 0.1);
  pen.wash([...smooth(strand(wide * 0.1, hang(0.1))), ...low.slice(split), ...right.slice().reverse()], { pigment: 'sap', tone: 0.14 + 0.44 * shade, rim: 0.4, slip: [0, 0] });
  const strands = Math.max(3, Math.round((wide * 2) / pen.least(1.15, 1.9)));
  const every = Math.max(1, Math.round(pen.least(3.4, 5) / 2.6));
  for (let i = 0; i <= strands; i++) {
    const u = clamp((i / strands) * 2 - 1 + r.between(-0.07, 0.07), -1, 1);
    const d = clamp(0.24 + 0.36 * u + 0.5 * shade);
    if (r() > 0.42 + d) continue;
    const line = smooth(strand(u * wide, hang(u) + r.between(-2, 2)));
    const from = r.chance(0.5) ? r.between(0, 0.15) : r.between(0.2, 0.55);
    const piece = line.slice(Math.floor(from * line.length), Math.ceil(r.between(0.85, 1.02) * line.length));
    if (piece.length < 3) continue;
    pen.stroke(piece, { w: 0.42 + 0.5 * d, press: press.swell, curved: false });
    for (let j = 1; j < piece.length; j += every) {
      if (r() > 0.25 + d * 0.65) continue;
      const [x, y] = piece[j];
      const side = r.chance(0.5) ? 1 : -1;
      pen.touch(x, y, x + side * 1.1, y + 0.8, x + side * 1.5, y + pen.least(3, 3.2), { w: 0.5 + 0.42 * d, press: press.taper });
    }
  }
}

/** A spruce: boughs in tiers, each a fan of hanging needles. */
const spruce: Picture = {
  box: [-32, -108, 37, 8],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 34, 6);
    limb(pen, [[0, 1], [0.2, -8], [0, -16]], 4.6, 4, { under: 0.8 });
    roots(pen, 0, 0.6, 4);
    const lean = r.between(-3, 3);
    const tall = r.between(0.78, 1.03);
    firTiers(pen, { top: -101 * tall, low: -7, half: r.between(18, 27.5), tiers: r.whole(6, 10), lean, snow: false });
    foot(pen, 0, 1, 14, 4.5);
  },
};

interface Tiers {
  top: number;
  low: number;
  half: number;
  tiers: number;
  lean: number;
  snow: boolean;
}

/** The boughs of a spruce as skirts, one over the other from the ground up, each with a hem of hanging fans. */
export function firTiers(pen: Pen, { top, low, half, tiers, lean, snow }: Tiers): void {
  const { r } = pen;
  for (let i = tiers - 1; i >= 0; i--) {
    const t = (i + 1) / tiers;
    const wide = half * (0.07 + 0.93 * Math.pow(t, 0.92)) * r.between(0.9, 1.1);
    const y = mix(top + 6, low, Math.pow(t, 0.94));
    const high = ((low - top) / tiers) * (1.55 + 0.25 * t);
    skirt(pen, [lean * (1 - t), y - high], wide, high, snow);
  }
  pen.stroke([[lean, top + 8], [lean * 1.05, top + 2], [lean * 1.1, top - 3.5]], { w: 1.2, press: press.taper });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) pen.touch(lean, top + i * 2.6, lean + s * 1.4, top + 0.6 + i * 2.6, lean + s * (1.8 + i), top + 3 + i * 3, { w: 0.8 + (s > 0 ? 0.3 : 0), press: press.taper });
}

function skirt(pen: Pen, [x, y]: Pt, wide: number, high: number, snow: boolean): void {
  const { r } = pen;
  interface Fan { u: number; tip: Pt; root: Pt; half: number }
  const fans: Fan[] = [];
  const n = Math.max(3, Math.round((wide * 2) / pen.least(5.2, 6)));
  for (let i = 0; i < n; i++) {
    const u = clamp((n === 1 ? 0 : (i / (n - 1)) * 2 - 1) + r.between(-0.5, 0.5) / n, -1, 1);
    // The hem is seen from a little above: its middle hangs lowest, and the tips at the sides lift.
    const drop = high * (1 - 0.2 * u * u) + r.between(-0.07, 0.09) * high;
    const tip: Pt = [x + u * wide * r.between(0.94, 1.06), y + drop];
    fans.push({ u, tip, root: [x + u * wide * 0.52, y + high * (0.42 + 0.08 * (1 - u * u))], half: (wide / n) * r.between(1.15, 1.45) + 0.8 });
  }
  fans.sort((a, b) => Math.abs(b.u) - Math.abs(a.u));

  // The cone the fans hang from, dark, because the skirt above throws its shade on it.
  const cone: Pt[] = [[x, y - 1], [x + wide * 0.5, y + high * 0.5], [x + wide * 0.62, y + high * 0.72], [x, y + high * 0.86], [x - wide * 0.62, y + high * 0.72], [x - wide * 0.5, y + high * 0.5]];
  pen.body(smooth(cone, true, 4), tint('fir', 0.95));
  pen.wash(smooth(cone, true, 4), { pigment: 'deep', tone: 0.5, rim: 0, slip: [0, 0] });

  for (const { u, tip, root, half } of fans) {
    const dark = clamp(0.36 + 0.56 * u);
    const dx = tip[0] - root[0];
    const dy = tip[1] - root[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const at = (t: number, off: number): Pt => [root[0] + dx * t + nx * off * half, root[1] + dy * t + ny * off * half];
    const rag = (sign: number): Pt[] => {
      const out: Pt[] = [];
      const teeth = Math.max(2, Math.round((l * 1.05) / pen.least(1.7, 2.6)));
      for (let i = 0; i < teeth; i++) {
        const t = 0.25 + (0.7 * i) / teeth;
        const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.95;
        out.push(at(t + 0.02, sign * w * 0.72), at(t + 0.16, sign * w * r.between(0.95, 1.2)));
      }
      return out;
    };
    const shape: Pt[] = [at(-0.25, -0.35), ...rag(-1), tip, ...rag(1).reverse(), at(-0.25, 0.35)];
    pen.body(shape, tint('fir', 0.3 + 0.5 * dark));
    pen.wash(shape, { pigment: u < -0.2 ? 'sap' : 'fir', tone: 0.16 + 0.55 * dark, rim: 0.5, slip: [0.2, 0.2] });
    if (snow) {
      const cap = smooth([at(-0.4, 0), at(0, -0.7), at(0.42, -0.72), at(0.72, 0), at(0.5, 0.66), at(0.02, 0.62)], true, 5);
      pen.body(cap, tint('frost', 0.1, 'white'));
      pen.wash(cap, { pigment: 'frostShade', tone: 0.06 + 0.5 * dark, rim: 0.5, slip: [0.9, 0.9] });
      pen.stroke(cap, { closed: true, w: 0.72, light: 0.75, press: press.flat, weight: (_, py) => (py < root[1] + 0.2 * l ? 0 : 1) });
    }
    // Needles: strokes that fan out from the middle rib, whole in the shade, few in the light.
    const needles = Math.max(4, Math.round((l * 2.1) / pen.least(1.3, 1.9)));
    for (let i = 0; i < needles; i++) {
      const sign = i & 1 ? 1 : -1;
      const t = 0.1 + (0.86 * i) / needles;
      const d = clamp(dark + sign * 0.16);
      if ((snow && t < 0.55) || r() > 0.4 + d * 0.85) continue;
      const w = Math.sin(Math.PI * Math.pow(clamp(t + 0.12), 0.8));
      const a = at(t - 0.1, sign * 0.06);
      const m = at(t + 0.05, sign * w * 0.55);
      const e = at(t + 0.2, sign * w * r.between(0.95, 1.25));
      pen.touch(a[0], a[1], m[0], m[1], e[0], e[1], { w: 0.5 + 0.62 * d, press: press.taper });
    }
    if (!snow) pen.stroke([at(0, 0), at(0.5, 0.05), at(1.04, 0)], { w: 0.62 + 0.4 * dark, press: press.swell });
  }
}

/** One thin arm from the trunk to its tip, with a fringe. `dark` is how far it is turned from the light. */
function fringe(pen: Pen, from: Pt, tip: Pt, deep: number, dark: number): void {
  const { r } = pen;
  const mid: Pt = [mix(from[0], tip[0], 0.55), mix(from[1], tip[1], 0.8) + deep * 0.1];
  const spine = smooth([from, mid, tip], false, 6);
  const n = spine.length;
  const at = (t: number): Pt => {
    const i = clamp(Math.floor(t * (n - 1)), 0, n - 2);
    const f = t * (n - 1) - i;
    return [mix(spine[i][0], spine[i + 1][0], f), mix(spine[i][1], spine[i + 1][1], f)];
  };
  const long = Math.hypot(tip[0] - from[0], tip[1] - from[1]);
  const side = Math.sign(tip[0] - from[0]);
  const teeth = Math.max(3, Math.round(long / pen.least(1.7, 2.6)));
  const hang = (t: number) => deep * Math.pow(Math.sin(Math.PI * clamp(0.16 + 0.76 * t)), 0.7);
  const hem: Pt[] = [];
  for (let i = teeth; i >= 0; i--) {
    const [x, y] = at(i / teeth);
    const h = hang(i / teeth);
    hem.push([x + side * h * 0.3, y + h * r.between(0.7, 1.15)], [x + side * h * 0.1 - side * 0.5, y + h * 0.45]);
  }
  const shape = [...spine, ...hem];
  pen.body(shape, tint('young', 0.62 + 0.3 * dark));
  pen.wash(shape, { pigment: 'sap', tone: 0.26 + 0.42 * dark, rim: 0.5, slip: [0.2, 0.3] });
  for (let i = 0; i <= teeth; i++) {
    const t = clamp((i + r.between(-0.35, 0.35)) / teeth);
    const [x, y] = at(t);
    const h = hang(t);
    pen.touch(x, y, x + side * h * 0.05, y + h * 0.55, x + side * h * 0.32, y + h * r.between(0.8, 1.25), { w: 0.5 + 0.5 * dark, press: press.taper });
    if (r.chance(0.5)) pen.touch(x, y, x + side * 0.6, y - h * 0.2, x + side * 1.5, y - h * r.between(0.3, 0.5), { w: 0.55, press: press.taper });
  }
  pen.stroke(spine, { w: 0.7 + 0.4 * dark, press: press.taper, curved: false });
}

const PINE: Leaves = { ...SUMMER, size: 2.6, mark: 'flick', pale: 'needle', odd: 'needle', shade: 'fir', deep: 'deep', light: 0.5, weight: 1.05 };

/** A Scots pine: a long bare stem that glows like fox fur, and flat clouds of needles far up. */
const pine: Picture = {
  box: [-41, -120, 41, 8],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 34, 6);
    const w = r.chance(0.5) ? 1 : -1;
    const crown: Clump = { x: w * 4, y: -88, rx: 28, ry: 26 };
    const pad = (x: number, y: number, rx: number, ry: number): Clump =>
      ({ x: w * x + r.between(-2, 2), y: y + r.between(-1.5, 1.5), rx: rx * r.between(0.9, 1.1), ry: ry * r.between(0.9, 1.1), turn: r.between(-0.12, 0.12) });
    heap(pen, crown, PINE, [pad(-6, -92, 12, 7), pad(17, -96, 11, 7)]);
    limb(pen, [[w * 2.4, -62], [w * -6, -70], [w * -15, -76]], 2.2, 0.9, { bark: 'road' });
    limb(pen, [[w * 3.6, -70], [w * 11, -79], [w * 20, -84]], 2.2, 0.9, { bark: 'road' });
    limb(pen, [[0, 1], [w * r.between(-3, 1), -22], [w * r.between(0, 2.4), -46], [w * 4.4, -72], [w * 3.4, -96]], 5.6, 1.8, { bark: 'road', under: 0.3 });
    for (const [y, s, l] of [[-40, 1, 5], [-48, -1, 6], [-54, 1, 4]]) {
      const x = w * (0.4 + (-y - 40) * 0.08);
      pen.touch(x + s * 1.6, y, x + s * l * 0.7, y - 0.6, x + s * l, y - r.between(1.5, 3), { w: 1.1, press: press.taper });
    }
    roots(pen, 0, 0.6, 5);
    heap(pen, crown, PINE, [pad(-17, r.between(-82, -72), 12, 6), pad(21, r.between(-90, -80), 12, 6.5), ...(r.chance(0.7) ? [pad(5, -84, 11, 6)] : []), pad(4, -103, 14, 8)]);
    foot(pen, 0, 1, 16, 4.5);
  },
};

/** A larch: long thin arms that sag and lift again, with light coming through between them. */
const larch: Picture = {
  box: [-34, -100, 34, 10],
  draw(pen) {
    const { r } = pen;
    groundShadow(pen, 1, 0, 30, 5, 0.8);
    const lean = r.between(-3, 3);
    const top = -98;
    const at = (t: number): Pt => [lean * t * t, 1 + (top - 1) * t];
    const arms: { t: number; s: number; long: number }[] = [];
    const rows = 13;
    for (let i = 0; i < rows; i++) {
      for (const s of [-1, 1]) {
        const t = 0.1 + (0.88 * (i + r.between(-0.35, 0.35) + (s > 0 ? 0.5 : 0))) / rows;
        if (t < 0.985) arms.push({ t, s, long: (25 * Math.pow(1 - t, 0.8) + 3) * r.between(0.78, 1.12) });
      }
    }
    const arm = ({ t, s, long }: (typeof arms)[number], k = 1) => {
      const [x, y] = at(t);
      fringe(pen, [x, y], [x + s * long * k, y + long * r.between(0.16, 0.34)], 2.4 + long * 0.17, s > 0 ? 0.8 : 0.28);
    };
    for (const a of arms) arm(a);
    limb(pen, [at(0), at(0.3), at(0.65), at(0.985)], 4.2, 0.6, { bark: 'wood' });
    roots(pen, 0, 0.6, 3.8);
    // Arms that come towards us hide the stem here and there.
    for (const a of arms) if (r.chance(0.42)) arm({ ...a, t: a.t + 0.02 }, 0.5);
    foot(pen, 0, 1, 12, 4.5);
  },
};

export const trees = { oak, poplar, spreading, orchard, willow, spruce, pine, larch } satisfies Record<string, Picture>;
