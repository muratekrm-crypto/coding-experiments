/** A plump little saloon that is nobody's model: a big enamel body to judge light and reflections on. */
import { all, ball, block, patch, ring, tube, turned, wobble } from '../../world/corner/shape.ts';
import type { P3, Shape } from '../../world/corner/shape.ts';

const NOSE = -1.84;
const TAIL = 1.82;
const WHEELS = { front: -1.14, rear: 1.08, y: 0.305, radius: 0.305, arch: 0.365, side: 0.70 };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const signed = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;

/** 0 at the very end of the car, 1 a hand further in: how the box closes at both ends. */
function closing(z: number): number {
  const s = clamp(Math.min(z - NOSE, TAIL - z) / 0.17, 0, 1);
  return (1 - (1 - s) ** 2.6) ** (1 / 2.6);
}

function halfWidth(z: number): number {
  return (0.8 - 0.07 * ease(-1.1, NOSE, z) - 0.05 * ease(1.2, TAIL, z)) * (0.86 + 0.14 * closing(z));
}
function top(z: number): number {
  return 0.905 - 0.115 * ease(-0.75, NOSE, z) - 0.055 * ease(1.1, TAIL, z);
}
function bottom(z: number): number {
  let y = 0.29 + 0.05 * ease(1.3, TAIL, z) + 0.04 * ease(-1.45, NOSE, z);
  for (const wheel of [WHEELS.front, WHEELS.rear]) {
    const d = z - wheel;
    if (Math.abs(d) < WHEELS.arch) y = Math.max(y, WHEELS.y + Math.sqrt(WHEELS.arch ** 2 - d * d));
  }
  return y;
}

/** The skin of the lower body: `a` once around the section, starting at the right side. Not yet cut for the wheels. */
function uncut(z: number, a: number): P3 {
  const [low, high] = [bottom(z), top(z)];
  const middle = (Math.min(low, 0.34) + high) / 2;
  const shut = closing(z);
  const half = ((high - Math.min(low, 0.34)) / 2) * (0.42 + 0.58 * shut);
  const power = 2 / 5.5;
  let x = signed(Math.cos(a), power) * halfWidth(z) * (0.9 + 0.1 * shut);
  let y = middle + signed(Math.sin(a), power) * half;
  // Sides lean in towards the top, with a pressed line that runs the whole length.
  x *= 1 - 0.055 * ease(0.62, 0.93, y) - 0.05 * ease(0.5, 0.3, y);
  const line = 0.755 - 0.012 * z;
  x += Math.sign(x) * 0.013 * Math.exp(-(((y - line) / 0.022) ** 2)) * shut * ease(0.6, 0.78, Math.abs(x));
  // A soft ridge down the bonnet.
  if (y > middle) y += 0.012 * Math.exp(-((x / 0.1) ** 2)) * ease(-0.7, -1.0, z) * shut;
  return [x, y, z];
}
function skin(z: number, a: number): P3 {
  const [x, y] = uncut(z, a);
  return [x, Math.max(y, bottom(z)), z];
}

/** Where the side of the car is at a height, for trim that lies on it. */
function side(z: number, y: number): number {
  let best = 0;
  let miss = Infinity;
  for (let i = -40; i <= 40; i++) {
    const [x, h] = skin(z, (i / 40) * Math.PI * 0.5);
    if (Math.abs(h - y) < miss) [miss, best] = [Math.abs(h - y), x];
  }
  return best;
}

/** The cabin: `h` 0 at the belt line to 1 at the gutter, `s` once around, starting at the right. */
function cabin(h: number, s: number, out = 0): P3 {
  const a = s * Math.PI * 2;
  const power = 2 / 7;
  const front = -0.74 + 0.5 * h;
  const back = 1.2 - 0.34 * h;
  const width = 0.735 - 0.115 * h + out;
  const bulge = 1 + 0.02 * Math.sin(h * Math.PI);
  return [signed(Math.cos(a), power) * width * bulge, 0.875 + 0.485 * h,
    (front + back) / 2 + signed(Math.sin(a), power) * ((back - front) / 2 + out) * bulge];
}

/** Openings of the cabin in its own coordinates. The corners of the section lie at 1/8, 3/8, 5/8, 7/8. */
const WINDOWS = [
  { s: [0.648, 0.852], h: [0.1, 0.9] },   // windscreen
  { s: [0.158, 0.342], h: [0.16, 0.86] }, // back
  ...[0, 1].flatMap((left) => [[-0.0985, -0.004], [0.011, 0.093]].map(([a, b]) => ({
    s: left ? [0.5 - (b as number), 0.5 - (a as number)] : [a as number, b as number], h: [0.13, 0.88],
  }))),
] as { s: [number, number]; h: [number, number] }[];

/** Height of the bonnet or the boot `x` away from the middle. */
function above(z: number, x: number): number {
  let [low, high] = [0, Math.PI / 2];
  for (let i = 0; i < 24; i++) {
    const a = (low + high) / 2;
    if (skin(z, a)[0] > x) low = a;
    else high = a;
  }
  return skin(z, high)[1];
}

/** Cells of the cabin's skin. Fine enough that the rubber around the windows covers their steps. */
const CABIN = { rows: 18, columns: 128 };

export interface Car { body: Shape; glass: Shape }

export function car(): Car {
  const zs = new Set<number>();
  for (let i = 0; i <= 42; i++) {
    const t = i / 42;
    // Closer together at both ends, where the box closes.
    zs.add(NOSE + (TAIL - NOSE) * (t + 0.075 * Math.sin(t * Math.PI * 2) * -1));
  }
  for (const wheel of [WHEELS.front, WHEELS.rear]) {
    for (let i = 0; i <= 14; i++) zs.add(wheel - Math.cos((i / 14) * Math.PI) * WHEELS.arch);
  }
  const line = [...zs].sort((a, b) => a - b).filter((z, i, l) => i === 0 || z - (l[i - 1] as number) > 0.003);
  const rows = line.length - 1;
  // Shaded as if there were no wheels: the edge of an arch is a cut, not a curve.
  const ends = [NOSE, TAIL].map((z) => patch(3, 60, (v, u) => {
    const [x, y] = uncut(z, (z < 0 ? -1 : 1) * u * Math.PI * 2);
    const middle = 0.6;
    return [x * (1 - v), middle + (y - middle) * (1 - v), z - Math.sign(-z) * 0.012 * v * (2 - v)];
  }));
  const shell = all(patch(rows, 60, (v, u) => uncut(line[Math.round(v * rows)] as number, u * Math.PI * 2)), ...ends).smooth().of('enamel', 'paint_a');
  for (let i = 0; i < shell.p.length; i += 3) shell.p[i + 1] = Math.max(shell.p[i + 1] as number, bottom(shell.p[i + 2] as number));
  shell.wear((p, n, m) => {
    const low = ease(0.62, 0.3, p[1]);
    m[2] = (low * 0.42 + ease(-0.15, -0.9, n[1]) * 0.6) * (0.25 + 0.75 * ease(NOSE + 0.1, NOSE + 0.5, p[2]));
    // Up under the arches: no light, all mud.
    if (p[1] > 0.36 && Math.abs(p[1] - bottom(p[2])) < 1e-3 && Math.abs(p[0]) < halfWidth(p[2]) * 0.93) {
      m[0] = 0.12;
      m[2] = 1;
    }
    // Rubbed on the lip of the arches and the edge of the bonnet.
    m[1] = 0.3 * ease(0.02, 0, Math.abs(p[1] - bottom(p[2])) * (p[1] > 0.4 ? 1 : 3)) * (0.4 + 0.6 * Math.abs(wobble(p[2] * 3, p[0], 1)[0]));
  });

  // Cabin: one skin, with the cells of the windows left out.
  const { rows: ch, columns: cs } = CABIN;
  const posts = patch(ch, cs, (v, u) => cabin(v, -u));
  const open = (h: number, s: number) => WINDOWS.some((w) => {
    const turnedS = s > w.s[1] + 0.5 ? s - 1 : s;
    return h > w.h[0] && h < w.h[1] && turnedS > w.s[0] && turnedS < w.s[1];
  });
  posts.index = posts.index.filter((_, i, list) => {
    const first = list[Math.floor(i / 6) * 6] as number;
    const [r, c] = [Math.floor(first / (cs + 1)), first % (cs + 1)];
    return !open((r + 0.5) / ch, ((1 - (c + 0.5) / cs) % 1 + 1) % 1);
  });
  posts.of('enamel', 'paint_b').wear((p, _n, m) => { m[2] = 0.3 * ease(0.93, 0.88, p[1]); });
  const roof = patch(8, 72, (v, u) => {
    const [x, , z] = cabin(1, -u, 0.012 * Math.sin(Math.min(1, v * 6) * Math.PI));
    const r = 1 - v;
    const middle = 0.31;
    return [x * r, 1.36 + 0.062 * (1 - r ** 5) ** 0.7, middle + (z - middle) * r];
  }).of('enamel', 'paint_b');
  const seals: Shape[] = [];
  const panes: Shape[] = [];
  for (const { s: [a, b], h: [c, d] } of WINDOWS) {
    const at = (u: number, v: number, out: number) => cabin(c + (d - c) * v, a + (b - a) * u, out);
    panes.push(patch(10, 14, (v, u) => at(1 - u, v, -0.008)).of('lens', 'tile_blue'));
    const rim: P3[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) rim.push(at(0.02 + 0.96 * (i / n), 0.02, 0.001));
    for (let i = 0; i < n; i++) rim.push(at(0.98, 0.02 + 0.96 * (i / n), 0.001));
    for (let i = 0; i < n; i++) rim.push(at(0.98 - 0.96 * (i / n), 0.98, 0.001));
    for (let i = 0; i < n; i++) rim.push(at(0.02, 0.98 - 0.96 * (i / n), 0.001));
    seals.push(tube(rim, 0.0135, { loop: true, steps: 1, segments: 6 }).of('rubber', 'rubber'));
  }

  const trim: Shape[] = [];
  const both = (make: (s: 1 | -1) => Shape) => trim.push(make(1), make(-1));
  // The chrome strip under the pressed line, broken at the doors.
  both((s) => all(...[[-1.62, -0.47], [-0.455, 0.36], [0.375, 1.66]].map(([from, to]) => tube(
    Array.from({ length: 9 }, (_, i) => {
      const z = (from as number) + (((to as number) - (from as number)) * i) / 8;
      return [s * (side(z, 0.712) + 0.003), 0.712, z] as const;
    }), (t) => 0.0125 * Math.min(1, 0.35 + 9 * Math.min(t, 1 - t)), { segments: 8, steps: 3 }))).of('chrome', 'chrome'));
  // Gaps of doors, bonnet and boot: thin dark grooves.
  const gap = (points: P3[]) => tube(points, 0.0032, { segments: 5, steps: 2 }).of('rubber', 'black');
  both((s) => all(...[-0.4625, 0.3675].map((z) => gap(Array.from({ length: 9 }, (_, i) => {
    const y = 0.33 + (i / 8) * 0.55;
    return [s * (side(z, y) - 0.0005), y, z] as const;
  }))), gap(Array.from({ length: 10 }, (_, i) => {
    const z = -0.76 - (i / 9) * 0.98;
    const x = 0.62 - 0.05 * (i / 9);
    return [s * x, above(z, x) - 0.0005, z] as const;
  }))));
  // Handles, mirror, arches.
  both((s) => all(
    ...[-0.04, 0.78].map((z) => tube([[s * side(z, 0.79), 0.79, z - 0.055], [s * (side(z, 0.79) + 0.03), 0.792, z - 0.045], [s * (side(z, 0.79) + 0.032), 0.792, z + 0.045], [s * side(z, 0.79), 0.79, z + 0.055]], 0.0095, { segments: 8, steps: 4 })),
    tube([[s * 0.73, 0.905, -0.6], [s * 0.8, 0.95, -0.63], [s * 0.86, 0.965, -0.635]], 0.008, { segments: 8, steps: 4 }),
    turned([[0, 0], [0.062, 0.002], [0.066, 0.008], [0.05, 0.028], [0, 0.036]], { round: 0.006, segments: 23 }).at(0, 0, 0, -90).at(s * 0.9, 0.975, -0.625, 0, s * -12),
  ).of('chrome', 'chrome'));
  both((s) => all(...[WHEELS.front, WHEELS.rear].map((z) => tube(Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI;
    const [y, zz] = [WHEELS.y + Math.sin(a) * WHEELS.arch, z - Math.cos(a) * WHEELS.arch];
    return [s * (side(zz, Math.max(y, 0.34)) - 0.004), y, zz] as const;
  }), 0.013, { segments: 8, steps: 2 }))).of('enamel', 'paint_a').wear((_p, _n, m) => { m[2] = 0.35; m[1] = 0.25; }));

  // Face: two round lamps in a dark panel with bars, a bumper that nearly smiles.
  const facing = (shape: Shape, x: number) => shape.at(0, 0, 0, -90).at(x, 0.64, NOSE - 0.05);
  for (const x of [0.52, -0.52]) {
    trim.push(facing(all(
      turned([[0.092, -0.046], [0.108, -0.04], [0.108, -0.004], [0.1, 0.01], [0.09, 0.006]], { round: 0.004, segments: 32 }).of('chrome', 'chrome'),
      // A silver bowl with a bulb in it, behind fluted glass.
      turned([[0.092, 0.0], [0.082, -0.016], [0.06, -0.029], [0.03, -0.036], [0, -0.037]], { round: 0.006, segments: 32 }).of('chrome', 'chrome'),
      ball(0.013, 14).scale(1, 1.4, 1).at(0, -0.014, 0).of('porcelain', 'white'),
    ), x));
    panes.push(facing(patch(6, 48, (v, u) => {
      const [a, r] = [u * Math.PI * 2, 0.093 * Math.cos(v * Math.PI * 0.5)];
      return [Math.sin(a) * r, 0.002 + 0.02 * Math.sin(v * Math.PI * 0.5) + 0.0011 * Math.sin(Math.sin(a) * r * 420), Math.cos(a) * r];
    }).of('lens', 'white'), x));
  }
  trim.push(block(0.8, 0.15, 0.03, { round: 0.02, cells: 0.05 }).at(0, 0.645, NOSE - 0.002).of('paint', 'black'));
  for (let i = 0; i < 5; i++) {
    trim.push(tube([[-0.385, 0, 0.004], [-0.2, 0, -0.012], [0, 0, -0.018], [0.2, 0, -0.012], [0.385, 0, 0.004]], 0.0068, { segments: 7, steps: 4 })
      .at(0, 0.592 + i * 0.0262 + (i % 2) * 0.0007, NOSE - 0.012).of('chrome', 'chrome'));
  }
  trim.push(turned([[0, 0], [0.034, 0], [0.034, 0.006], [0.02, 0.012], [0, 0.014]], { round: 0.003 }).at(0, 0, 0, -90).at(0, 0.645, NOSE - 0.038).of('enamel', 'mustard'));
  for (const [z, s] of [[NOSE, -1], [TAIL, 1]] as const) {
    const bar = tube([[-0.8, 0.40, z - s * 0.26], [-0.79, 0.405, z - s * 0.06], [-0.68, 0.41, z + s * 0.055], [-0.35, 0.402, z + s * 0.092], [0, 0.398, z + s * 0.1],
      [0.35, 0.402, z + s * 0.092], [0.68, 0.41, z + s * 0.055], [0.79, 0.405, z - s * 0.06], [0.8, 0.40, z - s * 0.26]], 0.034, { segments: 14, steps: 6, flat: 1.65 }).of('chrome', 'chrome');
    // Bumpers catch what the road throws up.
    bar.wear((p, n, m) => { m[2] = n[1] < 0 ? 0.35 : 0.12 * ease(0.5, 0.75, Math.abs(p[0])); });
    trim.push(bar, ...[-0.3, 0.3].map((x) => ball(0.03, 20).scale(0.75, 2.1, 0.8).at(x, 0.41, z + s * 0.125).of('rubber', 'rubber')));
  }
  both((s) => turned([[0.05, -0.03], [0.062, -0.02], [0.062, 0.012], [0.054, 0.018]], { round: 0.004, segments: 24 }).of('chrome', 'chrome').add(
    turned([[0.056, 0.004], [0.052, 0.022], [0.03, 0.034], [0, 0.038]], { round: 0.008, segments: 24 }).of('lens', 'red'),
  ).at(0, 0, 0, 90).at(s * 0.56, 0.66, TAIL + 0.022));
  // A plate without a word on it.
  trim.push(block(0.46, 0.105, 0.006, { round: 0.003, worn: 0.6 }).at(0, 0.475, NOSE - 0.125, 4).of('enamel', 'white'));

  // Seats and wheel, seen through the glass.
  trim.push(
    block(1.3, 0.02, 1.7, { round: 0.005 }).at(0, 0.89, 0.24).of('rubber', 'charcoal'),
    ...[-0.34, 0.34].map((x) => block(0.52, 0.34, 0.13, { round: 0.05, cells: 0.12 }).at(x, 1.02, 0.12, 10).of('vinyl', 'cream')),
    block(1.16, 0.34, 0.14, { round: 0.05, cells: 0.2 }).at(0, 1.0, 0.9, 12).of('vinyl', 'cream'),
    tube(ring(0.175, 20).map(([x, y]) => [x, y, 0] as const), 0.011, { loop: true, steps: 2, segments: 8 }).at(0.34, 1.0, -0.3, -28).of('bakelite', 'bakelite_black'),
    block(1.3, 0.09, 0.2, { round: 0.03, cells: 0.1 }).at(0, 0.925, -0.52).of('vinyl', 'charcoal'),
  );
  // What closes the view under the car.
  trim.push(block(1.15, 0.28, 3.2, { round: 0.04 }).at(0, 0.42, 0).of('cast', 'charcoal'));

  const tyres = [WHEELS.front, WHEELS.rear].flatMap((z) => [-1, 1].map((s) => {
    const R = WHEELS.radius;
    const lugs = Array.from({ length: 24 }, (_, i) => block(0.15, 0.018, 0.026, { round: 0, bow: 0, cells: 1 })
      .at(0, R - 0.006, 0, 0, i % 2 ? 9 : -9).at(0, 0, 0, (i / 24) * 360));
    return all(
      turned([[0.17, -0.07], [0.26, -0.088], [0.292, -0.07], [0.297, 0], [0.292, 0.07], [0.26, 0.088], [0.17, 0.07]], { round: 0.03, segments: 40 }).at(0, 0, 0, 0, 0, 90), ...lugs,
    ).of('rubber', 'rubber').wear((_p, _n, m) => { m[2] = 0.35; }).add(
      turned([[0, -0.03], [0.12, -0.03], [0.165, -0.06], [0.18, -0.07], [0.186, -0.06], [0.186, 0], [0, 0]].reverse() as [number, number][], { round: 0.006, segments: 35 })
        .at(0, 0, 0, 0, 0, 90).of('enamel', 'paint_b').wear((_p, _n, m) => { m[2] = 0.3; }),
      turned([[0.082, 0.03], [0.084, 0.05], [0.072, 0.07], [0.03, 0.082], [0, 0.084]], { round: 0.01, segments: 29 }).at(0, 0, 0, 0, 0, -90).of('chrome', 'chrome'),
    ).at(0, 0, 0, 40 * z, s > 0 ? 0 : 180).at(s * WHEELS.side, WHEELS.y, z);
  }));

  const body = all(shell, posts, roof, ...seals, ...trim, ...tyres);
  return { body, glass: all(...panes) };
}
