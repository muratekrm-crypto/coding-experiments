import { stuff, type Stuff } from '../people/look.ts';
import { animal, clamp, curve, egg, limb, mix, placed, press, ripples, above, step, TAU, type Hand, type Motion, type Pt } from './hand.ts';
import type { Pigment } from '../paints.ts';

interface Sheep {
  wool: Pigment;
  tone: number;
  shade: Pigment;
  face: Stuff;
  legs: Stuff;
  /** the ink of eyes and nose on this face */
  mark: Pigment;
  size: number;
  /** a lamb is all legs and head */
  young: boolean;
  bell: boolean;
  fat: number;
}

interface Pose {
  /** body: up is negative; turned nose down is positive */
  dy: number;
  turn: number;
  /** where the head's middle is, and where it points: 0 forward, positive down */
  head: Pt;
  nod: number;
  /** 0 profile, 1 looks at us */
  front: boolean;
  ears: number;
  /** eyelids, 0 open */
  lid: number;
  /** the jaw to the side */
  chew: number;
  /** hind far, front far, hind near, front near, from where they stand */
  feet: readonly Pt[];
  tail: number;
}

const HIND = -8.2;
const FORE = 7.6;
const still: readonly Pt[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
const STAND: Pose = { dy: 0, turn: 0, head: [17.4, -22.4], nod: 0.55, front: false, ears: 0, lid: 0, chew: 0, feet: still, tail: 0 };

const pale = stuff('hair', 0.4, { wash: 'hair', tone: 0.14, shade: 'shade', on: 'cream' });
const black = stuff('ink', 0.74, { wash: 'bark', tone: 0.35, shade: 'ink' });
const smoke = stuff('shade', 0.72, { wash: 'shade', tone: 0.2, shade: 'ink' });

function draw(h: Hand, s: Sheep, p: Pose, afloat = false): void {
  const k = s.size;
  const at = (x: number, y: number): Pt => [x * k, y * k];
  const high = s.young ? -13.4 : -15.6;
  const [rx, ry] = s.young ? [9.4, 6.4] : [14 * s.fat, 9.6 * s.fat];
  const gap = s.young ? 0.72 : 1;
  const legs = (near: boolean) => {
    for (const i of near ? [2, 3] : [0, 1]) {
      const home = (i % 2 ? FORE : HIND) * gap + (near ? -0.8 : 1.4);
      const [fx, fy] = p.feet[i];
      const top: Pt = [home * 0.96 + p.turn * 4, high + 5 + p.dy];
      const foot: Pt = [home + fx, (near ? 0 : -2.3) + fy];
      // The hind leg has its hock behind, the fore leg a knee that gives a little.
      const bend = i % 2 ? 0.5 - fy * 0.34 : -1.5 + fy * 0.2;
      const mid: Pt = [mix(top[0], foot[0], 0.55) + bend, mix(top[1], foot[1], 0.52)];
      const curl = clamp(-fy / 3);
      h.mass(limb([[...at(top[0], top[1]), 2.1 * k], [...at(mid[0], mid[1]), 1.45 * k], [...at(foot[0] - 0.2 - curl, foot[1] - 1.7), 1.15 * k]]), s.legs, { shade: near ? 1 : 0, w: 0.8 });
      const hoof = placed([[-1.3, -2], [1, -2.1], [1.9, 0], [-1.5, 0]], foot[0] - curl * 0.8, foot[1], curl * 0.8).map(([x, y]) => at(x, y));
      h.mass([hoof], smoke, { w: 0.7 });
    }
  };
  const body = () => {
    // The tail is a tuft of the same wool.
    const tail = egg(-rx * 0.98 * k, (high - 0.5) * k, 3 * k, (s.young ? 5.2 : 3.8) * k, 0.35 + p.tail);
    h.wool(tail, { pigment: s.wool, tone: s.tone, shade: s.shade, size: 2.8 * k, marks: 0.4 });
    const shape = curve([[-rx, high - 1], [-rx * 0.82, high - ry * 0.72], [-rx * 0.3, high - ry * 1.02], [rx * 0.4, high - ry * 0.94], [rx * 0.94, high - ry * 0.62], [rx * 1.02, high + ry * 0.1], [rx * 0.7, high + ry * 0.78], [0, high + ry * 0.98], [-rx * 0.72, high + ry * 0.8]].map(([x, y]) => at(x, y)));
    h.wool(shape, { pigment: s.wool, tone: s.tone, shade: s.shade, size: (s.young ? 3.2 : 4.2) * k, marks: 0.8 });
  };
  const [hx, hy] = p.head;
  const front = () => {
    // The neck, woolly up to the ears
    const from: Pt = [rx * 0.72, high - ry * 0.34 + p.dy];
    const long = Math.hypot(hx - from[0], hy - from[1]);
    const d: Pt = [(hx - from[0]) / (long || 1), (hy - from[1]) / (long || 1)];
    const neck = curve([
      [from[0] - d[1] * 5.6 * gap, from[1] + d[0] * 5.6 * gap], [hx - d[0] * 2 - d[1] * 3.4, hy - d[1] * 2 + d[0] * 3.4], [hx + d[0] * 0.4, hy + d[1] * 0.4],
      [hx - d[0] * 2 + d[1] * 3.4, hy - d[1] * 2 - d[0] * 3.4], [from[0] + d[1] * 5.2 * gap, from[1] - d[0] * 5.2 * gap], [from[0] - d[0] * 4, from[1] - d[1] * 4],
    ].map(([x, y]) => at(x, y)));
    h.wool(neck, { pigment: s.wool, tone: s.tone, shade: s.shade, size: 3.2 * k, marks: 0.5 });
    if (s.bell) {
      const b: Pt = at(hx - d[0] * 4 + 0.6, hy - d[1] * 4 + 6.6);
      h.mass([curve([[b[0] - 1.6, b[1] + 1.8], [b[0] - 1, b[1] - 1.2], [b[0] + 1, b[1] - 1.2], [b[0] + 1.6, b[1] + 1.8]])], stuff('brass', 0.95, { wash: 'brass', tone: 0.3 }), { w: 0.7 });
    }
    (p.front ? faceOn : profile)(h, s, p);
  };
  const upper = () => {
    h.moved(0, high * k, 0, p.dy * k, p.turn, body);
    front();
  };
  if (afloat) {
    h.within(above(0.4), upper);
    return;
  }
  legs(false);
  legs(true);
  upper();
}

function ear(h: Hand, s: Sheep, x: number, y: number, turn: number, long = 4.6): void {
  const k = s.size;
  const leaf = placed(curve([[0, -0.9], [long * 0.5, -1.45], [long, 0.1], [long * 0.5, 1.2], [0, 0.9]], true, 3), x, y, turn).map(([a, b]): Pt => [a * k, b * k]);
  h.mass([leaf], s.face, { w: 0.8 });
  const [a, b] = placed([[0.6, 0.1], [long * 0.66, 0.1]], x, y, turn);
  h.touch(a[0] * k, a[1] * k, ((a[0] + b[0]) / 2) * k, ((a[1] + b[1]) / 2 + 0.3) * k, b[0] * k, b[1] * k, { w: 0.5, ink: s.mark });
}

function profile(h: Hand, s: Sheep, p: Pose): void {
  const k = s.size;
  const [x, y] = p.head;
  const big = s.young ? 0.94 : 1;
  const put = (points: readonly Pt[]) => placed(points, x, y, p.nod, big).map(([a, b]): Pt => [a * k, b * k]);
  ear(h, s, x + 0.4, y - 1.6, -0.5 - p.ears, 3.6);
  // A long face with a roman nose; the jaw goes round when it chews.
  const jaw = p.chew;
  const skull = curve([[-3, -1], [-1.4, -3.5], [2, -3.2], [5.6, -1.7], [7.8, 0.1], [7.9, 1.7], [6.2, 2.7 + jaw * 0.6], [2, 2.9 + jaw * 0.3], [-1.6, 2.6]]);
  h.mass([put(skull)], s.face, { shade: 1.5 });
  // Mouth and nostril
  const line = (a: Pt, b: Pt, c: Pt, w = 0.7) => {
    const [q, m, e] = put([a, b, c]);
    h.touch(q[0], q[1], m[0], m[1], e[0], e[1], { w, ink: s.mark });
  };
  line([7.6, 1.6], [6.2, 1.7 + jaw * 0.5], [5, 1.2 + jaw * 0.2], 0.65);
  line([7.4, 0.1], [6.9, 0.2], [6.9, 0.8], 0.75);
  eye(h, s, put([[1.9, -1.3]])[0], p.lid, 1.25 * k);
  ear(h, s, x - 1.6, y - 1.2, 2.5 + p.ears, 4.4);
  // A cap of wool
  h.wool(put(curve([[-3.6, 0.6], [-3.2, -3], [-0.4, -4.4], [1.3, -3.2], [0.2, -1.5], [-1.4, -0.4]])), { pigment: s.wool, tone: s.tone, shade: s.shade, size: 2.4 * k, marks: 0.3 });
}

function eye(h: Hand, s: Sheep, [x, y]: Pt, lid: number, size: number): void {
  if (lid > 0.8) {
    h.touch(x - size * 0.8, y, x, y + size * 0.6, x + size * 0.8, y, { w: 0.8, ink: s.mark });
    return;
  }
  if (s.mark !== 'ink') h.spot(x, y, size * 1.5, { ink: 'cream' });
  h.spot(x, y, size * (s.mark === 'ink' ? 1.1 : 0.8));
  // Half closed: the look of somebody who has seen this before
  if (lid > 0.2) h.touch(x - size * 0.95, y - size * 0.25, x, y - size * 0.55, x + size * 0.95, y - size * 0.25, { w: 1, ink: s.mark });
}

/** Looks straight at you. */
function faceOn(h: Hand, s: Sheep, p: Pose): void {
  const k = s.size;
  const [x, y] = p.head;
  const big = s.young ? 0.96 : 1.04;
  const put = (points: readonly Pt[]) => placed(points, x, y, p.nod * 0.12, big).map(([a, b]): Pt => [a * k, b * k]);
  ear(h, s, x + 2.6, y - 1.6, 0.22 - p.ears, 5.2);
  ear(h, s, x - 2.6, y - 1.6, Math.PI - 0.22 + p.ears, 5.2);
  const j = p.chew;
  h.mass([put(curve([[-3.3, -2.6], [0, -4], [3.3, -2.6], [3, 1], [2.1 + j * 0.5, 4.4], [j * 0.6, 6], [-2.1 + j * 0.5, 4.4], [-3, 1]]))], s.face, { shade: 1.6 });
  const [l, r] = put([[-1.75, -0.6], [1.75, -0.6]]);
  eye(h, s, l, p.lid, 1.25 * k);
  eye(h, s, r, p.lid, 1.25 * k);
  const [a, b, c, d, e, f] = put([[-0.9, 3.2], [0.9, 3.2], [j * 0.4, 4], [j * 0.6, 4.7], [-1.2 + j * 0.6, 5.1], [1.2 + j * 0.6, 5.1]]);
  h.touch(a[0], a[1], c[0], c[1], d[0], d[1], { w: 0.65, ink: s.mark });
  h.touch(b[0], b[1], c[0], c[1], d[0], d[1], { w: 0.65, ink: s.mark });
  h.touch(e[0], e[1], d[0], d[1] - 0.4 * k, f[0], f[1], { w: 0.6, ink: s.mark });
  h.wool(put(curve([[-3.4, -2], [-2.6, -4.6], [0, -5.4], [2.6, -4.6], [3.4, -2], [1.2, -2.9], [-1.2, -2.9]])), { pigment: s.wool, tone: s.tone, shade: s.shade, size: 2.5 * k, marks: 0.3 });
}

/** Four feet one after another: hind, fore, other hind, other fore. */
const walk = (t: number, stride: number, stance: number, lift: number, order = [0.5, 0.75, 0, 0.25]): Pt[] =>
  order.map((o) => {
    const f = step(t + o, stride, stance, lift);
    return [f.x, f.y];
  });

const GRAZE: Partial<Pose> = { head: [19.4, -4.6], nod: 1.2, turn: 0.07 };
const pose = (s: Sheep, p: Partial<Pose>): Pose => {
  const q = { ...STAND, ...p };
  // A lamb's head sits higher and closer.
  return s.young ? { ...q, head: [q.head[0] - 5.6, q.head[1] + (q.head[1] < -12 ? 1.4 : 0.4)] } : q;
};
const STRIDE = 17;
const LEAP = 38;

const moves: Record<string, Motion<Sheep>> = {
  graze: {
    frames: 8, fps: 5, loop: true,
    draw: (h, t, s) => {
      // Two bites and a tug
      const bite = Math.sin(t * TAU * 2);
      const tug = t > 0.62 && t < 0.88 ? 1 : 0;
      draw(h, s, pose(s, { ...GRAZE, head: [19.4 - 1.1 * tug, -4.6 + 0.5 * bite - 1.1 * tug], nod: 1.2 - 0.12 * tug, chew: bite, ears: 0.12 * tug, tail: t > 0.3 && t < 0.5 ? 0.35 : 0 }));
      const x = (s.young ? 17 : 23) * s.size;
      for (const d of [-1.6, 0, 1.4]) h.touch(x + d, 0.6, x + d * 1.2, -1.6, x + d * 1.7 - tug, -3.2, { w: 0.6, press: press.taper });
    },
  },
  stand: {
    frames: 8, fps: 4, loop: true,
    draw: (h, t, s) => draw(h, s, pose(s, { chew: Math.sin(t * TAU * 2), dy: -0.25 * Math.sin(t * TAU), ears: t > 0.55 && t < 0.72 ? 0.4 : 0, lid: t > 0.86 ? 1 : 0.1 })),
  },
  look: {
    frames: 8, fps: 4, loop: true,
    draw: (h, t, s) => draw(h, s, pose(s, { front: true, head: [16.4, -23.4], chew: t < 0.5 ? Math.sin(t * TAU * 2) : 0, ears: t > 0.6 && t < 0.74 ? 0.35 : 0, lid: t > 0.86 ? 1 : 0.1 })),
  },
  walk: {
    frames: 8, fps: 8, loop: true, speed: STRIDE,
    draw: (h, t, s) => {
      const b = Math.sin(t * TAU * 2);
      draw(h, s, pose(s, { feet: walk(t, STRIDE, 0.64, 3), dy: 0.4 * b, turn: 0.018 * Math.sin(t * TAU), head: [17.8 + 0.4 * b, -21.8 + 0.7 * Math.sin(t * TAU * 2 + 1)], tail: 0.2 * Math.sin(t * TAU) }));
    },
  },
  run: {
    frames: 6, fps: 12, loop: true, speed: LEAP * 2, box: [-32, -42, 32, 6],
    draw: (h, t, s) => {
      // Fore feet together, hind feet together: the wool stays a little behind.
      const up = Math.sin(t * TAU + 0.6);
      draw(h, s, pose(s, { feet: walk(t, LEAP, 0.3, 6, [0.06, 0.52, 0, 0.44]), dy: -2.4 - 2.4 * up, turn: 0.13 * Math.sin(t * TAU - 0.7), head: [19, -24.4 - 2 * up], nod: 0.32, ears: 0.5 * up, tail: 0.5 }));
    },
  },
  swim: {
    frames: 8, fps: 7, loop: true, speed: 9,
    draw: (h, t, s) => {
      const b = Math.sin(t * TAU);
      draw(h, s, pose(s, { dy: (s.young ? 8 : 10.4) + 0.5 * b, turn: -0.08, head: [18.4, (s.young ? -13.4 : -14.6) + 0.6 * Math.sin(t * TAU + 0.8)], nod: 0, ears: -0.2, lid: 0 }), true);
      ripples(h, -14 * s.size * (s.young ? 0.7 : 1), 16 * s.size * (s.young ? 0.8 : 1), 0, t);
    },
  },
  offended: {
    frames: 8, fps: 3, loop: true, box: [-30, -46, 30, 9],
    draw: (h, t, s) => {
      const { r } = h;
      // Its field has shrunk to this.
      const top = -4;
      const w = 17 * s.size;
      const mound = curve([[-w - 4, 4], [-w, 0.4], [-w * 0.5, top], [w * 0.5, top - 0.4], [w, 0], [w + 4, 4], [w * 0.4, 6.6], [-w * 0.5, 6.4]]);
      h.mass([mound], stuff('meadow', 0.86, { wash: 'sap', tone: 0.3, shade: 'leaf' }), { shade: 2.4, w: 0.9, open: (_, y) => (y < 0 ? 0.35 : 1) });
      for (let i = 0; i < 15; i++) {
        const x = r.between(-w, w);
        const y = mix(top, 4, Math.abs(x) / w) + r.between(0, 3.4);
        h.touch(x, y, x + 0.4, y - 1.6, x + r.between(-0.6, 1.4), y - r.between(2.2, 3.8), { w: 0.7, press: press.taper, ink: r.chance(0.5) ? 'leaf' : 'ink' });
      }
      // Four feet close together, for there is no more room
      const feet: Pt[] = [[3.4, 0], [-3, 0], [3.8, 0], [-3.4, 0]];
      h.moved(0, 0, 0, top + 1.8, 0, () => draw(h, s, pose(s, { front: true, head: [15.6, -25], feet, lid: t > 0.86 ? 1 : 0.5, ears: t > 0.3 && t < 0.42 ? -0.5 : -0.2, dy: -0.25 * Math.sin(t * TAU), tail: t > 0.6 && t < 0.72 ? 0.4 : 0 })));
    },
  },
};

const grown = { size: 1, young: false, bell: false, fat: 1 };
const small = { size: 0.78, young: true, bell: false, fat: 1 };
const white = { wool: 'hair', tone: 0.08, shade: 'hair' } as const;
export const sheep = animal<Sheep>({
  box: [-24, -36, 31, 6],
  kinds: [
    { ...grown, ...white, face: black, legs: black, mark: 'cream', bell: true },
    { ...grown, ...white, wool: 'straw', tone: 0.24, face: pale, legs: pale, mark: 'ink', fat: 1.08, size: 0.96 },
    { ...grown, wool: 'bark', tone: 0.68, shade: 'ink', face: black, legs: black, mark: 'cream', size: 0.94, fat: 0.96 },
  ],
  moves,
});

const { graze, stand, look, walk: go, run, swim, offended } = moves;
export const lamb = animal<Sheep>({
  box: [-18, -30, 22, 5],
  kinds: [
    { ...small, ...white, face: black, legs: black, mark: 'cream' },
    { ...small, ...white, wool: 'straw', tone: 0.2, face: pale, legs: pale, mark: 'ink', size: 0.72 },
  ],
  moves: {
    graze, stand, look, walk: { ...go, speed: STRIDE * 0.78 }, run: { ...run, box: [-26, -36, 26, 6], speed: LEAP * 2 * 0.78 }, swim, offended: { ...offended, box: [-24, -38, 24, 9] },
    // For no reason whatever
    hop: {
      frames: 8, fps: 11, loop: false, next: 'stand', box: [-20, -44, 24, 5],
      draw: (h, t, s) => {
        const up = Math.max(0, Math.sin(clamp((t - 0.2) / 0.62) * Math.PI));
        const low = t < 0.2 ? Math.sin((t / 0.2) * Math.PI * 0.5) : t > 0.82 ? Math.sin(((1 - t) / 0.18) * Math.PI) : 0;
        const feet: Pt[] = [[-3, 0], [3, 0], [-3.4, 0], [3.4, 0]].map(([x, y]): Pt => [x * up * 1.4, y - 12 * up]);
        draw(h, s, pose(s, { feet, dy: -14 * up + 2.4 * low, turn: 0.2 * Math.sin(t * TAU), head: [17.4, -22.4 - 15 * up + 2 * low], ears: 0.8 * up, tail: 0.8 * up, nod: 0.3 }));
      },
    },
  },
});
