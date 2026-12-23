// Ducks and geese: one bird drawn with other numbers.
import type { Pigment } from '../paints.ts';
import { stuff, type Stuff } from '../people/look.ts';
import { above, animal, capsule, clamp, curve, egg, limb, mix, placed, press, ripples, step, TAU, type Hand, type Motion, type Pt } from './hand.ts';
import { wing } from './wing.ts';

interface Fowl {
  body: Stuff;
  back: Stuff;
  breast: Stuff;
  head: Stuff;
  /** a white ring round the neck */
  ring: boolean;
  /** the bright patch on the wing */
  patch?: Pigment;
  bill: Stuff;
  legs: Stuff;
  /** specks on breast and side */
  speckled: number;
  /** the curl over a drake's tail */
  curl: boolean;
  size: number;
  /** height of the head over the shoulder, and how thick the neck is */
  neck: number;
  slim: number;
}

interface Pose {
  head: Pt;
  nod: number;
  /** wings: 0 folded, or spread with this angle, up being negative */
  wings?: { angle: number; long: number };
  tail: number;
  eye: 'open' | 'shut' | 'wide';
  gape: number;
  ruffled: number;
}

const BEAK: readonly Pt[] = [[1.6, -0.9], [3.2, -0.7], [5.4, 0.35], [5.3, 1.05], [3.4, 1.05], [1.7, 1]];

/** Body, neck and head, water line or belly at y = 0. Legs are drawn before. */
function draw(h: Hand, b: Fowl, p: Pose): void {
  const k = b.size;
  const put = (points: readonly Pt[], x = 0, y = 0, turn = 0, size = 1): Pt[] => placed(points, x, y, turn, size).map(([a, c]): Pt => [a * k, c * k]);
  const spread = p.wings;
  if (spread) wing(h, 1.6 * k, -7 * k, spread.angle - 0.24, spread.long * 0.92 * k, 6 * k, b.back, { feathers: 7, far: true });
  const body = curve([[-10.4, -7.6 - p.tail], [-6.4, -6.7 - p.tail * 0.3], [-1, -7.7], [4.4, -7], [8.2, -4], [7.6, -0.8], [3.6, 0.9], [-2.4, 0.9], [-6.8, -1.6]]);
  // The neck belongs to the body as far as the ring.
  const [hx, hy] = p.head;
  const root: Pt = [5.2, -5.4];
  const mid: Pt = [mix(root[0], hx, 0.5) + (b.neck > 8 ? 0.9 : 0.4), mix(root[1], hy, 0.5)];
  const top: Pt = [hx - 0.5, hy + 0.8];
  const thick = b.slim;
  const collar: Pt = [mix(mid[0], top[0], 0.1), mix(mid[1], top[1], 0.1)];
  h.mass([put(body), ...limb([[root[0] * k, root[1] * k, 3.3 * k], [mid[0] * k, mid[1] * k, thick * 1.14 * k]])], b.body, { shade: 2.2, w: 0.95 });
  h.within(put(body), () => {
    h.fill([egg(9.4 * k, -2.6 * k, 6 * k, 5 * k, 0.2)], b.breast);
    if (b.speckled) {
      const { r } = h;
      for (let i = 0; i < 26 * b.speckled; i++) {
        const [x, y] = [r.between(-7, 8) * k, r.between(-6, 0) * k];
        h.touch(x - 0.6 * k, y - 0.3 * k, x, y + 0.5 * k, x + 0.6 * k, y - 0.3 * k, { w: 0.55, ink: 'bark' });
      }
    }
    h.hatch(put(body), { angle: 0.9, gap: 1.3, w: 0.5, dark: (_, y) => clamp((y + 3.4 * k) / (5 * k)) * 0.7 });
  });
  h.stroke(put([[8.2, -4], [8.3, -2.2], [7.2, -0.6], [3.8, 0.8]]), { w: 1.1, press: press.swell });
  if (b.curl) h.touch(-8.6 * k, -7.2 * k, -9.4 * k, -10.6 * k, -6.9 * k, -9.4 * k, { w: 1 });
  // Head and neck in one piece
  const skull = egg(hx, hy, 2.75, 2.45, p.nod * 0.5);
  h.mass([...limb([[collar[0] * k, collar[1] * k, thick * 1.02 * k], [top[0] * k, top[1] * k, thick * 0.94 * k]]), put(skull)], b.head, {
    shade: 1.5, w: 0.9,
    // Without a ring the neck grows out of the body, and there is no line between them.
    open: b.ring ? undefined : (x, y) => clamp((Math.hypot(x - mid[0] * k, y - mid[1] * k) / (thick * k) - 1.5) * 2),
  });
  if (b.ring) {
    const d = [top[0] - mid[0], top[1] - mid[1]];
    const l = Math.hypot(d[0], d[1]) || 1;
    const n: Pt = [-d[1] / l, d[0] / l];
    h.mass([capsule([(collar[0] + n[0] * thick) * k, (collar[1] + n[1] * thick) * k], [(collar[0] - n[0] * thick) * k, (collar[1] - n[1] * thick) * k], 0.6 * k, 0.6 * k)], stuff('white', 0.9, { wash: 'cream', tone: 0.1, on: 'white' }), { w: 0.55 });
  }
  const lower = placed([[1.5, 0.6], [3.4, 0.9], [4.8, 1.2], [3.2, 1.9], [1.5, 1.6]], 0, 0, p.gape * 0.4);
  if (p.gape > 0.1) h.mass([put(lower, hx, hy, p.nod)], b.bill, { w: 0.7 });
  h.mass([put(curve(BEAK, true, 3), hx, hy, p.nod)], b.bill, { w: 0.75 });
  const [eye] = put([[0.9, -0.75]], hx, hy, p.nod);
  if (p.eye === 'shut') h.touch(eye[0] - 0.7 * k, eye[1], eye[0], eye[1] + 0.5 * k, eye[0] + 0.7 * k, eye[1], { w: 0.7, ink: b.ring ? 'cream' : 'ink' });
  else {
    if (p.eye === 'wide' || b.ring) h.spot(eye[0], eye[1], (p.eye === 'wide' ? 1.7 : 1.15) * k, { ink: 'cream' });
    h.spot(eye[0], eye[1], (b.ring && p.eye !== 'wide' ? 0.65 : 0.9) * k);
  }
  if (spread) {
    wing(h, 0.4 * k, -6.4 * k, spread.angle, spread.long * k, 6.6 * k, b.back, { feathers: 7, patch: b.patch });
    return;
  }
  // The folded wing, its feathers one over the other
  const fold = curve([[4.8, -6.2], [5.2, -3.6], [1.6, -1.5], [-4.4, -2.6], [-9.6, -6], [-5, -7 - p.ruffled], [0, -7.6 - p.ruffled]]);
  h.mass([put(fold)], b.back, { shade: 1.6, w: 0.75 });
  for (const [x, y, l] of [[2.8, -4.2, 5.4], [1.4, -5.4, 6.4], [-0.6, -3, 4.6]] as const) h.touch(x * k, y * k, (x - l * 0.5) * k, (y + 0.9) * k, (x - l) * k, (y - 0.5) * k, { w: 0.6, press: press.swell });
  if (b.patch) {
    const bar = put([[-2.4, -3.7], [-5.4, -4.3], [-5, -3.3], [-2.4, -2.6]]);
    h.fill([bar], stuff(b.patch, 0.95));
    h.stroke(bar, { closed: true, curved: false, w: 0.45 });
  }
}

function legs(h: Hand, b: Fowl, feet: readonly { x: number; y: number; turn?: number }[], hip: number): void {
  const k = b.size;
  feet.forEach(({ x, y, turn = 0 }, i) => {
    const from: Pt = [(i ? 0.6 : 1.6) * k, hip * k];
    const to: Pt = [x * k, y * k];
    h.mass([capsule(from, to, 0.62 * k, 0.5 * k)], b.legs, { w: 0.65 });
    h.mass([curve(placed([[-0.6, -0.5], [1.2, -1], [3.6, -0.1], [3.2, 0.5], [2.2, 0.2], [1.2, 0.6], [0.4, 0.1], [-0.6, 0.4]], x, y, turn), true, 2).map(([a, c]): Pt => [a * k, c * k])], b.legs, { w: 0.65 });
  });
}

const calm = (b: Fowl): Pose => ({ head: [7.6, -7.4 - b.neck], nod: 0, tail: 0, eye: 'open', gape: 0, ruffled: 0 });
const WALK = 7;

const swim = (frames: number): Motion<Fowl> => ({
  frames, fps: 7, loop: true, speed: 10,
  draw: (h, t, b) => {
    const s = Math.sin(t * TAU);
    const push = Math.sin(t * TAU * 2);
    const at = calm(b);
    h.within(above(0.8 * b.size), () => h.moved(0, 0, 0, 0.35 * s, 0.03 * Math.cos(t * TAU), () => draw(h, b, { ...at, head: [at.head[0] + 0.5 * push, at.head[1] + 0.15 * push], tail: t > 0.6 && t < 0.8 ? 0.8 : 0 })));
    ripples(h, -8 * b.size, 8.4 * b.size, 0.4, t);
  },
});

/** Dips its head, goes over, and all that is left is a tail and two feet. */
const dive: Motion<Fowl> = {
  frames: 14, fps: 8, loop: false, next: 'swim',
  draw: (h, t, b) => {
    const k = b.size;
    const over = Math.min(clamp(t / 0.22), clamp((1 - t) / 0.2));
    const angle = 1.42 * over * over * (3 - 2 * over) + (over > 0.99 ? 0.07 * Math.sin(t * 40) : 0);
    const at = calm(b);
    const down = clamp(over * 2);
    h.within(above(0.8 * k), () => h.moved(2 * k, -1 * k, 1.5 * over * k, 0.8 * over * k, angle, () => {
      if (over > 0.5) {
        for (const i of [0, 1]) {
          const kick = 1.3 * Math.sin(t * 44 + i * 3);
          legs(h, { ...b }, [{ x: -5.6 + i * 1.2 + kick * 0.4, y: 3.4 + kick, turn: 1.9 + kick * 0.2 }], -1);
        }
      }
      draw(h, b, { ...at, head: [mix(at.head[0], 11.6, down), mix(at.head[1], -3, down)], nod: 0.7 * down, tail: 0.6 * Math.sin(t * 40) * over });
    }));
    ripples(h, mix(-8, -3.4, over) * k, mix(8.4, 7.4, over) * k, 0.4, (t * 2.4) % 1, 1.15);
    if (over > 0.1 && over < 0.95) for (const [x, y] of [[8.6, -2.6], [10.4, -4], [-1, -2]]) h.touch(x * k, y * k, (x + 0.5) * k, (y - 0.9) * k, (x + 0.9) * k, y * k, { w: 0.6, ink: 'river' });
  },
};

const waddle: Motion<Fowl> = {
  frames: 8, fps: 9, loop: true, speed: WALK * (9 / 8),
  draw: (h, t, b) => {
    const k = b.size;
    const up = -4.4;
    const lean = Math.sin(t * TAU);
    const feet = [0.5, 0].map((o, i) => {
      const f = step(t + o, WALK / 1, 0.6, 1.8);
      return { x: f.x + (i ? 0 : 0.8), y: f.y - (i ? 0 : 0.9), turn: 0.7 * f.air };
    });
    legs(h, b, [feet[0]], up);
    legs(h, b, [feet[1]], up);
    const at = calm(b);
    const nod = Math.sin(t * TAU * 2 + 0.5);
    h.moved(0, up * k, 0, (up + 0.3 * Math.abs(lean)) * k, 0.07 * lean - 0.08, () => draw(h, b, { ...at, head: [at.head[0] + 0.7 * nod, at.head[1]], tail: 0.7 * lean }));
  },
};

const stand: Motion<Fowl> = {
  frames: 8, fps: 4, loop: true,
  draw: (h, t, b) => {
    const k = b.size;
    const up = -4.4;
    legs(h, b, [{ x: 1.4, y: -0.9 }], up);
    legs(h, b, [{ x: 0.2, y: 0 }], up);
    const at = calm(b);
    // A look down, a shake of the tail
    const low = t > 0.4 && t < 0.7 ? 1 : 0;
    const shake = t > 0.75 ? Math.sin(t * 60) : 0;
    h.moved(0, up * k, 0, (up - 0.12 * Math.sin(t * TAU)) * k, -0.08, () => draw(h, b, { ...at, head: [at.head[0] + 0.6 * low, at.head[1] + 1.2 * low], nod: 0.35 * low, tail: shake, eye: t > 0.24 && t < 0.36 ? 'shut' : 'open' }));
  },
};

/** The lake is not what it was. Off they go on their tails. */
const skid: Motion<Fowl> = {
  frames: 6, fps: 9, loop: true, speed: 60, box: [-26, -34, 28, 6],
  draw: (h, t, b) => {
    const k = b.size;
    const s = Math.sin(t * TAU);
    const at = calm(b);
    const push = Math.sin(t * TAU + 1.2);
    h.moved(-4 * k, 0, 0, -0.6 * k, -0.5 + 0.07 * s, () => {
      legs(h, b, [{ x: 9.4, y: 3.6 + 0.7 * push, turn: -0.5 }], -1.2);
      draw(h, b, { ...at, head: [at.head[0] - 1.6, at.head[1] + 0.6], nod: 0.42, eye: 'wide', gape: 1, wings: { angle: -0.5 + 0.4 * s, long: 13 } });
      legs(h, b, [{ x: 8.4, y: 4.6 - 0.7 * push, turn: -0.4 }], -0.6);
    });
    // Two scratches in the ice and a little of what was scratched out
    for (const y of [1.4, 3]) h.stroke([[-9 * k, y], [-15 * k, y + 0.2], [-(21 + 2 * s) * k, y]], { w: 0.6, press: press.taper });
    for (let i = 0; i < 4; i++) {
      const u = (t + i / 4) % 1;
      const [x, y] = [(-7 - 7 * u) * k, (-0.4 - 9 * u * (1 - u) * (1 + 0.3 * i)) * k];
      h.touch(x, y, x - 0.4 * k, y - 0.6 * k, x - 0.9 * k, y + 0.1 * k, { w: 0.65 });
    }
  },
};

const white = stuff('paperShade', 0.12, { wash: 'hair', tone: 0.1, on: 'white' });
const orange = stuff('ochre', 0.95, { wash: 'road', tone: 0.35, shade: 'road' });
const drake: Fowl = {
  body: stuff('hair', 0.34, { wash: 'hair', tone: 0.12, on: 'cream' }), back: stuff('hair', 0.72, { wash: 'shade', tone: 0.12 }), breast: stuff('road', 0.86, { wash: 'bark', tone: 0.2 }),
  head: stuff('fir', 0.92, { wash: 'deep', tone: 0.3, shade: 'ink' }), ring: true, patch: 'river', bill: stuff('straw', 0.95, { wash: 'ochre', tone: 0.25 }), legs: orange, speckled: 0, curl: true, size: 1, neck: 4.4, slim: 1.7,
};
const brown = stuff('road', 0.55, { wash: 'road', tone: 0.2 });
const hen: Fowl = { ...drake, body: brown, back: stuff('oldWood', 0.82, { wash: 'bark', tone: 0.2 }), breast: brown, head: stuff('road', 0.45, { wash: 'oldWood', tone: 0.25 }), ring: false, bill: orange, speckled: 1, curl: false, size: 0.94, neck: 3.9 };

export const duck = animal<Fowl>({
  box: [-20, -26, 21, 8],
  kinds: [drake, hen, { ...hen, body: white, back: white, breast: white, head: white, patch: undefined, speckled: 0, size: 0.98, curl: true }],
  moves: { swim: swim(8), dive, walk: waddle, stand, skid },
});

// ---------------------------------------------------------------- geese

const grey: Fowl = {
  ...drake, body: stuff('hair', 0.62, { wash: 'hair', tone: 0.15 }), back: stuff('shade', 0.5, { wash: 'hair', tone: 0.25 }), breast: stuff('hair', 0.56, { wash: 'hair', tone: 0.12 }), head: stuff('hair', 0.68, { wash: 'hair', tone: 0.15 }),
  ring: false, patch: undefined, bill: orange, curl: false, size: 1.52, neck: 8.6, slim: 1.35,
};

/** Comes down out of the sky with both feet forward, and stops more or less where it meant to. */
const land: Motion<Fowl> = {
  frames: 12, fps: 11, loop: false, next: 'stand', box: [-62, -88, 44, 8],
  draw: (h, t, b) => {
    const k = b.size;
    const down = clamp(t / 0.62);
    const after = clamp((t - 0.62) / 0.38);
    const x = -14 * (1 - down) * (1 - down);
    const y = -4.4 - 30 * (1 - down) * (1 - 0.3 * down) + (after > 0 && after < 0.5 ? 1.1 * Math.sin(after * TAU) : 0);
    const lean = -0.62 * (1 - after) + -0.08 * after;
    const at = calm(b);
    const beat = Math.sin(t * 24);
    const legs2 = (i: number) => {
      const reach = 1 - after;
      const free = { x: x + (i ? 0.2 : 1.4) + 5 * reach, y: Math.min(i ? 0 : -0.9, y + 5.6), turn: -0.7 * reach };
      return free;
    };
    const place = (i: number) => h.moved(0, 0, 0, 0, 0, () => {
      const f = legs2(i);
      const from: Pt = [(x + (i ? 0.6 : 1.6)) * k, (y + 0.4) * k];
      h.mass([capsule(from, [f.x * k, f.y * k], 0.62 * k, 0.5 * k)], b.legs, { w: 0.65 });
      h.mass([curve(placed([[-0.6, -0.5], [1.2, -1], [3.6, -0.1], [3.2, 0.5], [1.2, 0.6], [-0.6, 0.4]], f.x, f.y, f.turn), true, 2).map(([a, c]): Pt => [a * k, c * k])], b.legs, { w: 0.65 });
    });
    place(0);
    h.moved(0, 0, x * k, y * k, lean, () => draw(h, b, { ...at, head: [mix(12.4, at.head[0], after), mix(-10, at.head[1], after)], nod: 0.5 * (1 - after), gape: 1 - after, eye: after > 0.6 ? 'open' : 'wide', wings: after < 0.75 ? { angle: mix(-0.9 + 0.75 * beat, -1.9, clamp(after * 1.4)), long: mix(17, 10, after) } : undefined, tail: 0.6 * (1 - after) }));
    place(1);
    if (after > 0 && after < 0.6) for (const s of [-1, 1]) for (const d of [5, 8]) h.touch(s * d * k, 0.4, s * (d + 1.4) * k, -2.4 * (1 - after) * k, s * (d + 3) * k, -0.6, { w: 0.6, press: press.taper });
  },
};

/** On its belly, with dignity */
const slide: Motion<Fowl> = {
  frames: 6, fps: 7, loop: true, speed: 55, box: [-42, -36, 40, 8],
  draw: (h, t, b) => {
    const k = b.size;
    const s = Math.sin(t * TAU);
    const at = calm(b);
    legs(h, b, [{ x: -8.6, y: -0.6 + 0.5 * s, turn: 2.7 }], -1.4);
    h.moved(0, 0, 0, 0, 0.05 * s, () => draw(h, b, { ...at, head: [11.4, -9.4 + 0.5 * s], nod: 0.06, eye: 'wide', gape: 0.7, wings: { angle: -0.24 + 0.2 * s, long: 14 } }));
    for (const y of [1.6, 3.6]) h.stroke([[-10 * k, y], [-16 * k, y + 0.3], [-(23 + s) * k, y]], { w: 0.65, press: press.taper });
    for (let i = 0; i < 4; i++) {
      const u = (t + i / 4) % 1;
      const [x, y] = [(8 - 3 * u) * k, (-1.2 - 8 * u * (1 - u)) * k];
      h.touch(x, y, x + 0.4 * k, y - 0.6 * k, x + 0.8 * k, y + 0.1 * k, { w: 0.6 });
    }
  },
};

export const goose = animal<Fowl>({
  box: [-24, -38, 27, 9],
  kinds: [grey, { ...grey, body: white, back: stuff('paperShade', 0.22, { wash: 'hair', tone: 0.12, on: 'white' }), breast: white, head: white, size: 1.6 }],
  moves: { land, walk: waddle, stand, slide, swim: swim(8) },
});
