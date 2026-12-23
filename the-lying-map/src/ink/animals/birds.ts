// Birds of the air: songbirds, swallows, crows, and the heron who is above all that.
import type { Pigment } from '../paints.ts';
import { stuff, type Stuff } from '../people/look.ts';
import { animal, clamp, curve, egg, limb, mix, placed, press, step, TAU, type Hand, type Pt } from './hand.ts';
import { wing } from './wing.ts';

interface Bird {
  body: Stuff;
  back: Stuff;
  belly: Stuff;
  cap: Stuff;
  bill: Stuff;
  mark: Pigment;
  size: number;
}

const scale = (points: readonly Pt[], k: number): Pt[] => points.map(([x, y]): Pt => [x * k, y * k]);

interface Perch {
  /** nose up is negative */
  lean: number;
  head: Pt;
  nod: number;
  gape: number;
  shut?: boolean;
  tail: number;
  squash: number;
  legs: boolean;
}

/** A ball with a tail and an opinion. Feet at y = 0. */
function small(h: Hand, b: Bird, p: Perch): void {
  const k = b.size;
  if (p.legs) for (const x of [0.5, -0.5]) h.stroke(scale([[x, -2.2], [x + 0.2, -0.2], [x + 1.1, 0]], k), { w: 0.8, curved: false });
  h.moved(0, -2 * k, 0, 0, p.lean, () => {
    const tail = placed([[-3, -3.6], [-8.4, -3.3], [-8.8, -2.4], [-3, -2]], 0, 0, p.tail);
    h.mass([scale(tail, k)], b.back, { w: 0.75 });
    const body = curve([[-4, -3.8], [-1.6, -5.8 + p.squash], [1.6, -5.9 + p.squash], [3.8, -4], [3.2, -1.7], [0.6, -0.9], [-2.6, -1.8]]);
    const skull = egg(p.head[0], p.head[1], 2.3, 2.15);
    h.mass([scale(body, k), scale(skull, k)], b.body, { shade: 1.2, w: 0.9 });
    h.within(scale(body, k), () => h.fill([scale(egg(3.4, -2.4, 3.3, 2.7, 0.5), k)], b.belly));
    h.within(scale(skull, k), () => h.fill([scale(egg(p.head[0] - 0.7, p.head[1] - 1.7, 2.6, 1.7, 0.1), k)], b.cap));
    const beak = (turn: number, up: boolean) => scale(placed(up ? [[1.7, -0.7], [3.9, 0.1], [1.7, 0.4]] : [[1.6, 0.1], [3.5, 0.5], [1.5, 1]], p.head[0], p.head[1], p.nod + turn), k);
    if (p.gape) h.mass([beak(0.5 * p.gape, false)], b.bill, { w: 0.55 });
    h.mass([beak(-0.5 * p.gape, true)], b.bill, { w: 0.6 });
    const [ex, ey] = placed([[0.7, -0.3]], p.head[0], p.head[1], p.nod)[0];
    if (p.shut) h.touch((ex - 0.6) * k, ey * k, ex * k, (ey + 0.4) * k, (ex + 0.6) * k, ey * k, { w: 0.65 });
    else h.spot(ex * k, ey * k, 0.8 * k);
    if (!p.legs) return;
    h.mass([scale(curve([[2, -4.4], [1.4, -2.6], [-2, -2], [-5, -2.8], [-2.4, -4.6]]), k)], b.back, { w: 0.65 });
    h.touch(0.6 * k, -3 * k, -1.4 * k, -2.4 * k, -3.6 * k, -2.9 * k, { w: 0.5, ink: b.mark });
  });
}

const PERCH: Perch = { lean: -0.12, head: [2.6, -6.6], nod: 0, gape: 0, tail: 0, squash: 0, legs: true };

/** A note or two, written the way one writes them */
function note(h: Hand, x: number, y: number, u: number, k: number): void {
  if (u <= 0.02 || u >= 0.98) return;
  const w = Math.sin(u * Math.PI);
  const px = (x + 5 * u + Math.sin(u * 7)) * k;
  const py = (y - 6 * u) * k;
  h.spot(px, py, 1.05 * k * w);
  h.stroke([[px + 0.6 * k, py], [px + 0.7 * k, py - 3 * k * w], [px + 1.9 * k, py - 2.3 * k * w]], { w: 0.65, curved: false });
}

const robinless = stuff('straw', 0.75, { wash: 'ochre', tone: 0.15 });
const tit: Bird = { body: stuff('young', 0.55, { wash: 'straw', tone: 0.2 }), back: stuff('water', 0.85, { wash: 'river', tone: 0.12 }), belly: robinless, cap: stuff('river', 0.8), bill: stuff('ink', 0.7), mark: 'ink', size: 1 };
const sparrow: Bird = { body: stuff('hair', 0.45, { wash: 'hair', tone: 0.15 }), back: stuff('road', 0.75, { wash: 'bark', tone: 0.25 }), belly: stuff('cream', 0.5, { on: 'white' }), cap: stuff('road', 0.8), bill: stuff('shade', 0.7), mark: 'bark', size: 0.94 };
const finch: Bird = { body: stuff('sienna', 0.45, { wash: 'rose', tone: 0.15 }), back: stuff('oldWood', 0.8, { wash: 'bark', tone: 0.15 }), belly: stuff('sienna', 0.62), cap: stuff('slate', 0.75), bill: stuff('slate', 0.6), mark: 'ink', size: 1.02 };

export const songbird = animal<Bird>({
  box: [-13, -21, 15, 4],
  kinds: [tit, sparrow, finch],
  moves: {
    sit: {
      frames: 10, fps: 5, loop: true,
      draw: (h, t, b) => {
        // Never still, never slow: here, there, tail
        const there = t > 0.3 && t < 0.6;
        const up = t > 0.7 && t < 0.8 ? 1 : 0;
        small(h, b, { ...PERCH, head: [2.6 - (there ? 1.3 : 0), -6.6 - up * 0.3], nod: there ? -0.25 : up ? 0.3 : 0, tail: up ? 0.35 : t > 0.8 && t < 0.9 ? -0.15 : 0, shut: t > 0.15 && t < 0.24 });
      },
    },
    sing: {
      frames: 10, fps: 9, loop: true,
      draw: (h, t, b) => {
        const v = Math.sin(t * TAU * 2);
        small(h, b, { ...PERCH, lean: -0.34, head: [2.6, -7 - 0.3 * v], nod: -0.4, gape: 0.7 + 0.4 * v, squash: -0.3 * v, tail: 0.1 * v });
        note(h, 5, -10, t, b.size);
        note(h, 6, -9, (t + 0.5) % 1, b.size);
      },
    },
    hop: {
      frames: 6, fps: 11, loop: true, speed: 16, box: [-14, -24, 15, 4],
      draw: (h, t, b) => {
        const up = Math.max(0, Math.sin(clamp((t - 0.15) / 0.6) * Math.PI));
        h.moved(0, 0, 0, -4 * up * b.size, 0, () => small(h, b, { ...PERCH, lean: -0.12 + 0.2 * (t - 0.5), tail: 0.2 * up, squash: t < 0.15 || t > 0.8 ? 0.7 : 0 }));
      },
    },
    peck: {
      frames: 8, fps: 9, loop: true,
      draw: (h, t, b) => {
        const down = Math.max(0, Math.sin(t * TAU * 2)) * (t < 0.55 ? 1 : 0);
        small(h, b, { ...PERCH, lean: -0.12 + 1.15 * down, head: [2.8, -6.2], nod: 0.2 * down, tail: -0.1 * down });
      },
    },
    fly: {
      frames: 6, fps: 15, loop: true, speed: 110, box: [-14, -16, 13, 13],
      draw: (h, t, b) => {
        const k = b.size;
        const beat = Math.sin(t * TAU);
        h.moved(0, 0, 0, (3.4 - 1 * beat) * k, 0, () => {
          wing(h, 0.6 * k, -4.6 * k, 0.95 * beat - 0.3, 7.6 * k, 3.8 * k, b.back, { feathers: 5, far: true });
          small(h, b, { ...PERCH, lean: 0.06, head: [3.6, -5], legs: false, tail: 0.05 });
          wing(h, 0.2 * k, -3.8 * k, 0.95 * beat, 8 * k, 4 * k, b.back, { feathers: 5 });
        });
      },
    },
  },
});

// ---------------------------------------------------------------- swallows

const blue = stuff('indigo', 0.88, { wash: 'river', tone: 0.3, shade: 'ink' });
const cream = stuff('cream', 0.4, { on: 'white', wash: 'cream', tone: 0.1 });

/** Mostly wings. Its middle is the zero. */
function dart(h: Hand, b: Bird, angle: number, lean: number, long = 1, slim = 1): void {
  const k = b.size;
  h.moved(0, 0, 0, 0, lean, () => {
    wing(h, 1.4 * k, -0.6 * k, angle - 0.22 - 0.42 * (1 - slim) * 2, 11 * long * k, 3.6 * slim * k, b.back, { feathers: 6, far: true, tip: 'sharp', bent: 0.22 });
    for (const s of [-0.16, 0.2]) h.stroke(scale(placed([[-3.4, 0], [-7, 0.2], [-11.4, s > 0 ? 1.2 : -0.6]], 0, 0, s), k), { w: 1.7, press: press.taper, ink: 'indigo' });
    const body = curve([[-4.6, 0], [-1, -1.6], [3, -1.7], [5, -0.6], [4.8, 0.6], [1.6, 1.6], [-2, 1.3]]);
    h.mass([scale(body, k)], b.back, { w: 0.8 });
    h.within(scale(body, k), () => {
      h.fill([scale(egg(-0.4, 1.9, 4.6, 1.5), k)], b.belly);
      h.fill([scale(egg(4.4, 0.8, 1.2, 1), k)], b.cap);
    });
    h.touch(4.8 * k, -0.3 * k, 5.5 * k, -0.1 * k, 6 * k, 0.2 * k, { w: 0.8 });
    h.spot(3.8 * k, -0.6 * k, 0.7 * k, { ink: 'cream' });
    wing(h, 1 * k, -0.2 * k, angle, 11.6 * long * k, 3.8 * slim * k, b.back, { feathers: 6, tip: 'sharp', bent: 0.24 });
  });
}

const barn: Bird = { body: blue, back: blue, belly: cream, cap: stuff('sienna', 0.95, { wash: 'road', tone: 0.3 }), bill: stuff('ink', 0.7), mark: 'cream', size: 1 };
export const swallow = animal<Bird>({
  box: [-17, -16, 12, 16],
  kinds: [barn, { ...barn, back: stuff('shade', 0.9, { wash: 'indigo', tone: 0.3, shade: 'ink' }), cap: cream, size: 0.92 }],
  moves: {
    fly: { frames: 6, fps: 13, loop: true, speed: 190, draw: (h, t, b) => dart(h, b, 0.85 * Math.sin(t * TAU) - 0.1, -0.05) },
    glide: { frames: 6, fps: 6, loop: true, speed: 210, draw: (h, t, b) => dart(h, b, 0.3 + 0.05 * Math.sin(t * TAU), 0.06 * Math.sin(t * TAU), 1.08, 0.62) },
    dive: { frames: 6, fps: 12, loop: true, speed: 260, draw: (h, t, b) => dart(h, b, -0.12 + 0.05 * Math.sin(t * TAU), 0.5, 0.8) },
  },
});

// ---------------------------------------------------------------- crows

function crowBody(h: Hand, b: Bird, p: { lean: number; head: Pt; nod: number; gape: number; tail: number; shut?: boolean; feet?: readonly { x: number; y: number }[]; folded: boolean }): void {
  const k = b.size;
  p.feet?.forEach(({ x, y }, i) => {
    const px = x + (i ? 0.2 : 1.6);
    h.stroke(scale([[i ? 0 : 1, -5], [px - 0.6, y - 2], [px, y - 0.2]], k), { w: 1.2, curved: false });
    h.stroke(scale([[px - 1.2, y], [px, y - 0.4], [px + 1.9, y]], k), { w: 0.9, curved: false });
  });
  h.moved(0, -5 * k, 0, 0, p.lean, () => {
    h.mass([scale(placed([[-5, -6.4], [-13.4, -4.6], [-13.6, -2.8], [-5, -3.4]], 0, 0, p.tail), k)], b.back, { w: 0.85 });
    const body = curve([[-7.4, -5.6], [-3, -8.6], [3, -9.4], [6.8, -7.4], [6.4, -4.4], [2, -2.4], [-4, -3.2]]);
    const [x, y] = p.head;
    h.mass([scale(body, k), ...limb([[4.6 * k, -7.4 * k, 2.8 * k], [x * k, y * k, 2.7 * k]])], b.body, { shade: 1.4, w: 0.95 });
    const beak = (turn: number, points: readonly Pt[]) => scale(placed(curve(points, true, 3), x, y, p.nod + turn), k);
    if (p.gape) h.mass([beak(0.34 * p.gape, [[1.8, 0.5], [6, 1], [2, 1.7]])], b.bill, { w: 0.65 });
    h.mass([beak(-0.24 * p.gape, [[2, -1.4], [4.8, -1], [7.2, 0.9], [4.6, 0.9], [2, 1]])], b.bill, { w: 0.75 });
    const [ex, ey] = placed([[1, -0.7]], x, y, p.nod)[0];
    if (p.shut) h.touch((ex - 0.7) * k, ey * k, ex * k, (ey + 0.4) * k, (ex + 0.7) * k, ey * k, { w: 0.7, ink: b.mark });
    else {
      h.spot(ex * k, ey * k, 1.3 * k, { ink: b.mark });
      h.spot((ex + 0.15) * k, ey * k, 0.7 * k);
    }
    if (!p.folded) return;
    h.mass([scale(curve([[4.4, -8], [4, -5], [-1.4, -3.4], [-10.6, -4], [-5, -7.4], [0, -9]]), k)], b.back, { w: 0.8, shade: 1 });
    // Blue light on black feathers
    for (const [a, c, l] of [[2.4, -6.4, 6.6], [1, -5, 6.4], [0.6, -7.4, 5]] as const) h.touch(a * k, c * k, (a - l / 2) * k, (c + 0.8) * k, (a - l) * k, (c + 0.6) * k, { w: 0.75, ink: 'frostShade', press: press.swell });
  });
}

const soot = stuff('ink', 0.86, { wash: 'indigo', tone: 0.35, shade: 'ink' });
const jet: Bird = { body: soot, back: stuff('ink', 0.78, { wash: 'indigo', tone: 0.45, shade: 'ink' }), belly: soot, cap: soot, bill: stuff('ink', 0.7, { wash: 'shade', tone: 0.4 }), mark: 'cream', size: 1 };
const CROW: Pt = [7.6, -11.4];
const PACE = 9;
export const crow = animal<Bird>({
  box: [-17, -22, 19, 4],
  // The second is a hooded crow in its grey waistcoat.
  kinds: [jet, { ...jet, body: stuff('hair', 0.6, { wash: 'shade', tone: 0.15 }), size: 1.06 }],
  moves: {
    stand: {
      frames: 10, fps: 5, loop: true,
      draw: (h, t, b) => {
        const there = t > 0.35 && t < 0.65;
        crowBody(h, b, { lean: -0.14, head: [CROW[0] - (there ? 1.4 : 0), CROW[1] - (there ? 0.5 : 0)], nod: there ? -0.2 : 0.1, gape: 0, tail: t > 0.8 && t < 0.9 ? 0.2 : 0, shut: t > 0.2 && t < 0.3, feet: [{ x: 0, y: -0.7 }, { x: 0, y: 0 }], folded: true });
      },
    },
    call: {
      frames: 10, fps: 9, loop: false, next: 'stand',
      draw: (h, t, b) => {
        const v = Math.max(0, Math.sin(t * TAU * 2));
        crowBody(h, b, { lean: 0.16 * v - 0.14, head: [CROW[0] + 1.6 * v, CROW[1] + 1.2 * v], nod: -0.12 * v, gape: v, tail: -0.25 * v, feet: [{ x: 0, y: -0.7 }, { x: 0, y: 0 }], folded: true });
      },
    },
    walk: {
      frames: 8, fps: 9, loop: true, speed: (PACE * 9) / 8,
      draw: (h, t, b) => {
        const nod = Math.sin(t * TAU * 2);
        crowBody(h, b, { lean: -0.06 + 0.04 * Math.sin(t * TAU), head: [CROW[0] + 1.1 * nod, CROW[1]], nod: 0.12, gape: 0, tail: 0.08 * nod, feet: [0.5, 0].map((o) => step(t + o, PACE, 0.6, 2.2)), folded: true });
      },
    },
    fly: {
      frames: 8, fps: 11, loop: true, speed: 95, box: [-22, -24, 22, 24],
      draw: (h, t, b) => {
        const k = b.size;
        const beat = Math.sin(t * TAU);
        h.moved(0, 0, 0, (5.6 - 1.4 * beat) * k, 0, () => {
          wing(h, 2 * k, -8 * k, 0.8 * beat - 0.32, 14.4 * k, 7.4 * k, b.back, { feathers: 7, far: true, tip: 'fingers' });
          crowBody(h, b, { lean: 0.1, head: [9.4, -8.6], nod: 0, gape: 0, tail: 0, folded: false });
          wing(h, 1.2 * k, -6.4 * k, 0.8 * beat - 0.05, 15 * k, 7.8 * k, b.back, { feathers: 7, tip: 'fingers' });
        });
      },
    },
  },
});

// ---------------------------------------------------------------- heron

interface Wade {
  head: Pt;
  nod: number;
  /** how much the neck is drawn in: 1 an S, 0 stretched */
  coil: number;
  feet: readonly { x: number; y: number }[];
  dy: number;
  shut?: boolean;
  fish?: boolean;
}

/** Two stilts, a coat with tails, and a long patience. */
function wade(h: Hand, b: Bird, p: Wade): void {
  const k = b.size;
  const hip = -17.4 + p.dy;
  p.feet.forEach(({ x, y }, i) => {
    const from: Pt = [i ? -1.4 : 0.2, hip];
    const to: Pt = [x + (i ? -0.8 : 1), y - (i ? 0 : 1.2)];
    // What looks like a knee is its heel, so it bends the wrong way.
    const lift = clamp(-(y + (i ? 0 : 0)) / 5);
    const mid: Pt = [mix(from[0], to[0], 0.45) - 0.8 - 3.4 * lift, mix(from[1], to[1], 0.48) - 1.4 * lift];
    h.stroke(scale([from, mid, to], k), { w: 2.1, curved: false, press: press.flat });
    h.stroke(scale([from, mid, to], k), { w: 0.9, curved: false, press: press.flat, ink: 'straw' });
    for (const d of [-1.8, 1.8, 3.2]) h.touch(to[0] * k, to[1] * k, (to[0] + d * 0.5) * k, (to[1] - 0.2) * k, (to[0] + d) * k, (to[1] + (d === 1.8 ? 0.9 : 0.2)) * k, { w: 0.85 });
  });
  const root: Pt = [6.2, -23 + p.dy];
  const [x, y] = p.head;
  const neck = curve([root, [mix(root[0], x, 0.2) + 3.8 * p.coil, mix(root[1], y, 0.3) + 0.6 * p.coil], [mix(root[0], x, 0.62) - 3.4 * p.coil, mix(root[1], y, 0.62) - 1.4 * p.coil], [x - 0.6, y + 0.2]], false, 5);
  const body = curve([[-13, -14.6], [-8.6, -20.4], [-1, -24.6], [5.4, -26], [8.8, -22.6], [6.4, -18], [0, -15.6], [-7, -14.6]].map(([a, c]): Pt => [a, c + p.dy]));
  h.mass([...limb(neck.filter((_, i) => i % 2 === 0).map(([a, c], i, all) => [a * k, c * k, mix(2.6, 1.35, i / (all.length - 1)) * k] as const)), scale(egg(x, y, 2.5, 1.75, p.nod), k)], b.belly, { w: 0.85 });
  // Dark drops down the front of the neck
  neck.slice(3, -4).forEach(([a, c], i) => i % 2 || h.touch((a + 0.9) * k, (c - 0.5) * k, (a + 1.1) * k, c * k, (a + 0.8) * k, (c + 0.9) * k, { w: 0.9, press: press.taper, ink: 'slate' }));
  h.mass([scale(body, k)], b.back, { shade: 2.6, w: 0.95 });
  // The wing lies over it like a cape, black at the edge.
  h.stroke(scale([[5.6, -23.6], [1.4, -19], [-6, -16.4], [-12.6, -14.8]].map(([a, c]): Pt => [a, c + p.dy]), k), { w: 1.9, press: press.gather });
  for (const [a, c] of [[2.6, -23.4], [-1, -21.6], [-4.4, -19.4]] as const) h.touch(a * k, (c + p.dy) * k, (a - 2.4) * k, (c + 1.8 + p.dy) * k, (a - 5) * k, (c + 2.6 + p.dy) * k, { w: 0.6, press: press.swell });
  // Long feathers at the breast
  for (const d of [0, 1, 2]) h.touch((7.6 - d) * k, (-20.6 + p.dy) * k, (7.8 - d) * k, (-18 + p.dy) * k, (6.6 - d * 1.2) * k, (-15.4 + d * 0.5 + p.dy) * k, { w: 0.6, press: press.taper });
  const put = (points: readonly Pt[]) => scale(placed(points, x, y, p.nod), k);
  h.mass([put([[1.8, -1], [11.4, 0.5], [1.8, 1.1]])], b.bill, { w: 0.75 });
  h.stroke(put([[2, 0.2], [9, 0.45]]), { w: 0.45 });
  // The brush behind the ear
  h.stroke(put([[1.4, -1], [-1.4, -1.6], [-4.4, -0.8], [-7.4, 1]]), { w: 1.7, press: press.gather });
  const [ex, ey] = put([[1.1, -0.35]])[0];
  if (p.shut) h.touch(ex - 0.7 * k, ey, ex, ey + 0.4 * k, ex + 0.7 * k, ey, { w: 0.7 });
  else {
    h.spot(ex, ey, 1.2 * k, { ink: 'lamp' });
    h.spot(ex, ey, 0.6 * k);
  }
  if (p.fish) {
    // Held across the middle: a head on one side, a tail on the other
    const silver = stuff('frostShade', 0.9, { wash: 'water', tone: 0.3 });
    h.mass([put([[10.2, 2.4], [8.6, 5.6], [10.6, 4.9], [12.4, 5.8], [11.4, 2.4]]), put(curve([[10.6, -4.6], [12.4, -2.4], [12.2, 0.6], [11.2, 3], [10.2, 3], [9.1, 0.4], [9.2, -2.6]], true, 3))], silver, { w: 0.7 });
    const [eye] = put([[10.6, -2.9]]);
    h.spot(eye[0], eye[1], 0.7 * b.size);
  }
}

const ash: Bird = { body: stuff('slate', 0.55), back: stuff('slate', 0.6, { wash: 'frostShade', tone: 0.3, shade: 'indigo' }), belly: stuff('frost', 0.5, { on: 'white', wash: 'hair', tone: 0.08 }), cap: soot, bill: stuff('straw', 0.9, { wash: 'ochre', tone: 0.3 }), mark: 'ink', size: 1 };
const WADE = 15;
const two = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
export const heron = animal<Bird>({
  box: [-19, -46, 27, 6],
  kinds: [ash, { ...ash, back: stuff('hair', 0.7, { wash: 'slate', tone: 0.3, shade: 'shade' }), size: 0.93 }],
  moves: {
    // Nothing. For a very long time.
    stand: {
      frames: 10, fps: 3, loop: true,
      draw: (h, t, b) => wade(h, b, { head: [9.4, -36.4 - 0.2 * Math.sin(t * TAU)], nod: t > 0.5 && t < 0.72 ? 0.32 : 0.08, coil: 1, feet: two, dy: 0, shut: t > 0.84 }),
    },
    oneLeg: {
      frames: 8, fps: 3, loop: true,
      draw: (h, t, b) => wade(h, b, { head: [6, -30 - 0.2 * Math.sin(t * TAU)], nod: 0.1, coil: 1.5, feet: [{ x: -0.6, y: 0 }, { x: 1.4, y: -13 }], dy: 0, shut: t < 0.8 }),
    },
    walk: {
      frames: 10, fps: 6, loop: true, speed: (WADE * 6) / 10,
      draw: (h, t, b) => {
        const nod = Math.sin(t * TAU * 2 + 0.6);
        wade(h, b, { head: [9.8 + 1.5 * nod, -35.6 + 0.4 * nod], nod: 0.1, coil: 0.9 - 0.3 * nod, feet: [0.5, 0].map((o) => step(t + o, WADE, 0.68, 6)), dy: 0.4 * nod });
      },
    },
    strike: {
      frames: 12, fps: 10, loop: false, next: 'stand', box: [-19, -46, 34, 8],
      draw: (h, t, b) => {
        // Down it goes, slowly; then it has already happened.
        const aim = clamp(t / 0.42);
        const hit = t > 0.44 && t < 0.62 ? 1 : 0;
        const up = clamp((t - 0.62) / 0.3);
        const head: Pt = hit ? [18, -6] : up > 0 ? [mix(18, 9.4, up), mix(-6, -37, up)] : [mix(9.4, 13, aim), mix(-36.4, -29, aim)];
        wade(h, b, { head, nod: hit ? 1.05 : up > 0 ? mix(0.6, -0.5, up) : mix(0.08, 0.62, aim), coil: hit ? 0 : up > 0 ? up : 1.2, feet: two, dy: hit ? 1.4 : 0.8 * aim * (1 - up), fish: up > 0 && t < 0.99 });
        if (hit) for (const [x, y] of [[22, -4], [25, -7], [28, -3.6], [19, -3]] as const) h.touch(x * b.size, y * b.size, (x + 0.6) * b.size, (y - 1.4) * b.size, (x + 1.1) * b.size, y * b.size, { w: 0.8, ink: 'river' });
      },
    },
    fly: {
      frames: 8, fps: 7, loop: true, speed: 80, box: [-36, -36, 30, 32],
      draw: (h, t, b) => {
        const k = b.size;
        const beat = Math.sin(t * TAU);
        const dy = -2 * beat;
        // Legs trail behind, neck folded: that is how one knows it from a crane.
        wing(h, 2 * k, (-3 + dy) * k, 0.62 * beat - 0.36, 25 * k, 10 * k, b.back, { feathers: 8, far: true, tip: 'fingers', bent: 0.3 });
        for (const d of [0, 1.2]) {
          h.stroke(scale([[-6, 1 + d + dy], [-15, 1.8 + d + dy], [-22, 1.4 + d + dy]], k), { w: 1.8, press: press.flat });
          h.stroke(scale([[-6, 1 + d + dy], [-15, 1.8 + d + dy], [-22, 1.4 + d + dy]], k), { w: 0.8, press: press.flat, ink: 'straw' });
        }
        const neck = [[4, -1, 2.8], [11, 3, 2.2], [13, -1.6, 1.7], [10.6, -4.4, 1.6], [14, -5.6, 1.6]] as const;
        h.mass([...limb(neck.map(([x, y, r]) => [x * k, (y + dy) * k, r * k] as const)), scale(egg(15, -5.6 + dy, 2.4, 1.7), k)], b.belly, { w: 0.85 });
        h.mass([scale(curve([[-10, 0], [-3, -4], [5, -4.4], [8.4, -0.6], [4, 3], [-4, 2.6]]), k).map(([x, y]): Pt => [x, y + dy * k])], b.back, { shade: 2, w: 0.95 });
        h.mass([scale([[16.6, -6.6 + dy], [26, -5 + dy], [16.6, -4.6 + dy]], k)], b.bill, { w: 0.75 });
        h.stroke(scale([[16, -6.6 + dy], [13, -7.2 + dy], [9, -7 + dy]], k), { w: 1.4, press: press.gather });
        h.spot(15.8 * k, (-6 + dy) * k, 0.9 * k);
        wing(h, 1 * k, (-1.6 + dy) * k, 0.62 * beat, 26 * k, 10.6 * k, b.back, { feathers: 8, tip: 'fingers', bent: 0.3 });
      },
    },
  },
});
