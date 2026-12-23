// Those one only sees when one looks: hare, cat, frog, fish, butterfly, snail.
import type { Pigment } from '../paints.ts';
import { ribbon } from '../people/lay.ts';
import { stuff, type Stuff } from '../people/look.ts';
import { above, animal, clamp, curve, egg, knee, limb, mix, placed, press, ripples, step, TAU, type Hand, type Motion, type Pt } from './hand.ts';

const scale = (points: readonly Pt[], k: number): Pt[] => points.map(([x, y]): Pt => [x * k, y * k]);
const white = stuff('cream', 0.3, { on: 'white', wash: 'hair', tone: 0.1 });

// ---------------------------------------------------------------- hare

interface Hare {
  coat: Stuff;
  belly: Stuff;
  size: number;
}

interface Hop {
  /** the body: middle, turned nose down, how long it is stretched */
  at: Pt;
  turn: number;
  long: number;
  head: Pt;
  nod: number;
  /** ears laid back: 0 up, 1 flat */
  ears: number;
  hind: Pt;
  fore: Pt;
  shut?: boolean;
  chew?: number;
}

function hareBody(h: Hand, b: Hare, p: Hop): void {
  const k = b.size;
  const far = { ...b.coat, ground: b.coat.ground.map((v) => v * 0.86) as unknown as Stuff['ground'] };
  const on = (x: number, y: number): Pt => placed([[x * p.long, y]], p.at[0], p.at[1], p.turn)[0];
  const hip = on(-4.6, 0.6);
  const shoulder = on(5, 1.2);
  const hind = (dx: number, dy: number, paint: Stuff) => {
    const foot: Pt = [p.hind[0] + dx, p.hind[1] + dy];
    const j = knee([hip[0] + dx, hip[1]], [foot[0] - 1.8, foot[1] - 1], 5.4, 5.4, 1);
    h.mass(limb([[(hip[0] + dx) * k, hip[1] * k, 3.6 * k], [j[0] * k, j[1] * k, 1.9 * k], [(foot[0] - 1.8) * k, (foot[1] - 1) * k, 1 * k], [(foot[0] + 2.8) * k, (foot[1] - 0.8) * k, 0.85 * k]]), paint, { shade: 1, w: 0.85 });
  };
  const fore = (dx: number, dy: number, paint: Stuff) => {
    const foot: Pt = [p.fore[0] + dx, p.fore[1] + dy];
    h.mass(limb([[(shoulder[0] + dx * 0.4) * k, shoulder[1] * k, 1.7 * k], [foot[0] * k, (foot[1] - 0.8) * k, 0.85 * k], [(foot[0] + 1.1) * k, (foot[1] - 0.6) * k, 0.75 * k]]), paint, { w: 0.8 });
  };
  const ear = (d: number, paint: Stuff) => {
    const a = mix(-1.75, -2.9, p.ears) + d + p.nod * 0.5;
    const leaf = placed(curve([[0, -0.9], [4, -1.6], [8.6, -0.5], [9, 0.4], [4, 1.3], [0, 0.9]], true, 3), p.head[0] - 0.8, p.head[1] - 1.8, a);
    h.mass([scale(leaf, k)], paint, { w: 0.8 });
    const [q, e] = placed([[7.4, 0], [9.4, 0]], p.head[0] - 0.8, p.head[1] - 1.8, a);
    h.stroke(scale([q, e], k), { w: 1.6, press: press.gather, curved: false });
  };
  hind(1.4, -0.9, far);
  fore(1.6, -0.8, far);
  ear(0.26, far);
  // The scut
  const s = on(-8, -0.6);
  h.mass([scale(egg(s[0], s[1], 1.9, 1.6), k)], white, { w: 0.75 });
  const body = curve([[-8, -0.4], [-5, -4.2], [0, -4.8], [4.6, -3.9], [7, -1], [5.6, 2.2], [0, 3], [-5.4, 3.4]].map(([x, y]) => on(x, y)));
  h.mass([scale(body, k), ...limb([[on(5, -1.4)[0] * k, on(5, -1.4)[1] * k, 3 * k], [p.head[0] * k, p.head[1] * k, 2.3 * k]])], b.coat, { shade: 1.8, w: 0.9 });
  hind(0, 0, b.coat);
  fore(0, 0, b.coat);
  const c = p.chew ?? 0;
  const face = curve([[-2.3, -0.6], [-0.6, -2.3], [1.8, -1.9], [3.8, 0], [3.6, 1.4 + 0.2 * c], [1, 2.2], [-1.6, 1.8]]);
  const put = (points: readonly Pt[]) => scale(placed(points, p.head[0], p.head[1], p.nod), k);
  h.mass([put(face)], b.coat, { w: 0.8, shade: 0.9 });
  h.fill([put(egg(2.4, 1.1, 1.4, 0.7, -0.1))], b.belly);
  const [e, n, w1, w2, w3] = put([[0.8, -0.7], [3.7, 0.2], [2.9, 0.9], [4.8, 2.2], [5.2, 0.9 + 0.3 * c]]);
  if (p.shut) h.touch(e[0] - 0.7 * k, e[1], e[0], e[1] + 0.4 * k, e[0] + 0.7 * k, e[1], { w: 0.7 });
  else h.spot(e[0], e[1], 1.15 * k);
  h.spot(n[0], n[1], 0.75 * k);
  h.touch(w1[0], w1[1], (w1[0] + w2[0]) / 2, (w1[1] + w2[1]) / 2, w2[0], w2[1], { w: 0.4 });
  h.touch(w1[0], w1[1], (w1[0] + w3[0]) / 2, (w1[1] + w3[1]) / 2, w3[0], w3[1], { w: 0.4 });
  ear(-0.06, b.coat);
}

const CROUCH: Hop = { at: [-1, -5.8], turn: -0.14, long: 0.92, head: [6.6, -9.6], nod: 0.18, ears: 0.12, hind: [-3.6, 0], fore: [5, 0] };
const BOUND = 44;
export const hare = animal<Hare>({
  box: [-17, -27, 20, 5],
  kinds: [
    { coat: stuff('road', 0.55, { wash: 'oldWood', tone: 0.3, shade: 'bark' }), belly: white, size: 1 },
    // In its winter coat
    { coat: stuff('frost', 0.42, { on: 'white', wash: 'hair', tone: 0.12, shade: 'frostShade' }), belly: white, size: 0.95 },
  ],
  moves: {
    sit: {
      frames: 10, fps: 5, loop: true,
      draw: (h, t, b) => hareBody(h, b, { ...CROUCH, chew: Math.sin(t * TAU * 3), ears: t > 0.4 && t < 0.55 ? 0.42 : 0.12, shut: t > 0.86, head: [6.6, -9.6 - 0.15 * Math.sin(t * TAU)] }),
    },
    // Up on its hind legs. Did you hear that?
    listen: {
      frames: 8, fps: 5, loop: true, box: [-14, -34, 14, 5],
      draw: (h, t, b) => {
        const there = t > 0.45 && t < 0.8;
        hareBody(h, b, { at: [-1.4, -8.8], turn: -1.12, long: 0.9, head: [3, -17.4], nod: there ? -0.12 : 0.08, ears: there ? 0.16 : 0, hind: [-1.6, 0], fore: [4, -8.4 + 0.3 * Math.sin(t * TAU)], chew: Math.sin(t * TAU * 2) });
      },
    },
    run: {
      frames: 8, fps: 14, loop: true, speed: (BOUND * 14) / 8, box: [-24, -28, 26, 6],
      draw: (h, t, b) => {
        // Bunched, then stretched, and for a moment all of it in the air
        const s = Math.sin(t * TAU);
        const long = 1 + 0.2 * s;
        const hind = step(t + 0.44, BOUND, 0.24, 6);
        const fore = step(t, BOUND, 0.24, 4.6);
        const air = 2.4 * Math.max(0, Math.sin(t * TAU + 0.4));
        hareBody(h, b, { at: [0, -7.6 - air], turn: 0.24 * Math.sin(t * TAU + 2.4), long, head: [8.4 + 1.6 * s, -11.6 - air], nod: 0.06, ears: 0.86, hind: [hind.x * 0.86 - 3, hind.y - air * 0.6], fore: [fore.x * 0.8 + 4, fore.y - air * 0.6] });
      },
    },
  },
});

// ---------------------------------------------------------------- cat

interface Cat {
  coat: Stuff;
  belly: Stuff;
  stripes?: Pigment;
  size: number;
}

const catTail = (h: Hand, b: Cat, points: readonly Pt[]) => h.mass([scale(ribbon(curve(points, false, 4), (t) => mix(2.7, 1.9, t)), b.size)], b.coat, { w: 0.85, shade: 0.8 });

/** Always the face, whichever way it sits: a cat knows where you are. */
function catFace(h: Hand, b: Cat, x: number, y: number, o: { front: number; shut?: boolean; nod?: number; ears?: number }): void {
  const k = b.size;
  const put = (points: readonly Pt[]) => scale(placed(points, x, y, o.nod ?? 0), k);
  const f = o.front;
  const ear = o.ears ?? 0;
  const skull = curve([[-3.4, 0.4], [-2.8, -2.4], [0, -3], [2.8, -2.4], [3.4, 0.4], [2, 2.6], [0, 3.1], [-2, 2.6]]);
  const ears = [[-3.3, -1], [-3.4 - ear, -5.2 + ear], [-0.9, -2.7]] as Pt[];
  const other = [[3.3, -1], [3.4 + ear, -5.2 + ear], [0.9, -2.7]] as Pt[];
  h.mass([put(ears), put(other), put(skull)], b.coat, { w: 0.85, shade: 0.9 });
  h.fill([put(egg(f * 0.5, 1.5, 1.7, 1.2))], b.belly);
  for (const s of [-1, 1]) {
    const [ex, ey] = put([[s * 1.45 + f * 0.7, -0.4]])[0];
    if (o.shut) h.touch(ex - 0.8 * k, ey - 0.1 * k, ex, ey + 0.5 * k, ex + 0.8 * k, ey - 0.1 * k, { w: 0.75 });
    else {
      h.spot(ex, ey, 1.3 * k, { ink: 'straw' });
      h.stroke([[ex, ey - 0.65 * k], [ex, ey + 0.6 * k]], { w: 0.95 });
    }
    for (const d of [0.5, 1.4]) {
      const [q, e] = put([[s * 1.6 + f * 0.5, 1.4], [s * 5, d + 0.3]]);
      h.touch(q[0], q[1], (q[0] + e[0]) / 2, (q[1] + e[1]) / 2 - 0.2 * k, e[0], e[1], { w: 0.36 });
    }
  }
  const [n, m1, m2, m3] = put([[f * 0.7, 0.9], [f * 0.7 - 1, 1.9], [f * 0.7, 1.5], [f * 0.7 + 1, 1.9]]);
  h.spot(n[0], n[1], 0.7 * k);
  h.touch(m1[0], m1[1], n[0] - 0.2 * k, n[1] + 1 * k, m2[0], m2[1], { w: 0.5 });
  h.touch(m2[0], m2[1], n[0] + 0.2 * k, n[1] + 1 * k, m3[0], m3[1], { w: 0.5 });
  if (b.stripes) for (const s of [-0.9, 0, 0.9]) {
    const [q, e] = put([[s, -2.7], [s * 0.8, -1.5]]);
    h.touch(q[0], q[1], q[0], (q[1] + e[1]) / 2, e[0], e[1], { w: 0.8, ink: b.stripes });
  }
}

function stripes(h: Hand, b: Cat, shape: readonly Pt[], from: readonly Pt[]): void {
  const ink = b.stripes;
  if (!ink) return;
  h.within(scale(shape, b.size), () => {
    for (const [x, y] of from) h.touch(x * b.size, y * b.size, (x + 0.9) * b.size, (y + 1.8) * b.size, (x + 0.2) * b.size, (y + 3.6) * b.size, { w: 1.3, ink, press: press.taper });
  });
}

const PROWL = 15;
export const cat = animal<Cat>({
  box: [-20, -23, 17, 5],
  kinds: [
    { coat: stuff('ochre', 0.75, { wash: 'road', tone: 0.18, shade: 'road' }), belly: white, stripes: 'road', size: 1 },
    { coat: stuff('ink', 0.76, { wash: 'indigo', tone: 0.25, shade: 'ink' }), belly: stuff('ink', 0.6, { wash: 'indigo', tone: 0.2 }), size: 0.98 },
    { coat: stuff('slate', 0.55, { wash: 'shade', tone: 0.15 }), belly: white, stripes: 'shade', size: 1.02 },
  ],
  moves: {
    sit: {
      frames: 10, fps: 5, loop: true,
      draw: (h, t, b) => {
        const k = b.size;
        const s = Math.sin(t * TAU);
        catTail(h, b, [[-3.6, -1.2], [-8, -1.2], [-11, -2.4 - 1.4 * s], [-12.4, -5 - 3 * s]]);
        const body = curve([[-5.4, -1], [-5.6, -5], [-2.6, -9.6], [1.4, -12.2], [4, -10], [4, -4], [4.6, -0.2], [0, 0.1], [-4, 0.1]]);
        h.mass([scale(body, k)], b.coat, { shade: 1.6, w: 0.95 });
        stripes(h, b, body, [[-5, -7], [-3.6, -9], [-1.8, -10.8], [-5.2, -4.6]]);
        h.within(scale(body, k), () => h.fill([scale(egg(3.6, -7.4, 2.2, 3.2), k)], b.belly));
        h.touch(-4.6 * k, -0.6 * k, -0.6 * k, -5.8 * k, 1 * k, -0.6 * k, { w: 0.75, press: press.swell });
        h.stroke(scale([[2.6, -5], [2.5, -0.4]], k), { w: 0.7 });
        catFace(h, b, 2.6, -14 - 0.12 * s, { front: t > 0.35 && t < 0.65 ? -0.6 : 0.8, shut: t > 0.8 && t < 0.95, ears: t > 0.3 && t < 0.4 ? 0.5 : 0 });
      },
    },
    walk: {
      frames: 8, fps: 8, loop: true, speed: PROWL,
      draw: (h, t, b) => {
        const k = b.size;
        const s = Math.sin(t * TAU * 2);
        const far = { ...b.coat, ground: b.coat.ground.map((v) => v * 0.84) as unknown as Stuff['ground'] };
        const leg = (o: number, x: number, near: boolean, fore: boolean) => {
          const f = step(t + o, PROWL, 0.62, 2);
          const foot: Pt = [x + f.x * 0.94, (near ? 0 : -1.2) + f.y];
          const j = knee([x, -7], [foot[0], foot[1] - 1], 3.6, 3.6, fore ? 1 : -1);
          h.mass(limb([[x * k, -7 * k, (fore ? 1.8 : 2.4) * k], [j[0] * k, j[1] * k, 1.2 * k], [foot[0] * k, (foot[1] - 0.9) * k, 0.85 * k], [(foot[0] + 1) * k, (foot[1] - 0.7) * k, 0.8 * k]]), near ? b.coat : far, { w: 0.85, open: near ? (_, y) => clamp((y / k + 7.4) / 2) : undefined });
        };
        catTail(h, b, [[-7, -8.4], [-11, -8.4], [-14, -12], [-13.4 + 1.2 * Math.sin(t * TAU), -17]]);
        leg(0.5, -5.6, false, false);
        leg(0.75, 5.4, false, true);
        const body = curve([[-8, -8.6], [-4, -10.4 + 0.3 * s], [1, -9.6], [5.4, -10.6 - 0.4 * s], [8, -8.4], [6.4, -5.2], [0, -5.2], [-6.4, -5]]);
        h.mass([scale(body, k)], b.coat, { shade: 1.6, w: 0.95 });
        stripes(h, b, body, [[-5.6, -10.4], [-3, -10.6], [-0.4, -10.2], [2.2, -10.2]]);
        leg(0, -6.4, true, false);
        leg(0.25, 5, true, true);
        catFace(h, b, 9.4, -12.4 + 0.3 * s, { front: 1.3 });
      },
    },
    sleep: {
      frames: 8, fps: 3, loop: true,
      draw: (h, t, b) => {
        const k = b.size;
        const e = 0.5 - 0.5 * Math.cos(t * TAU);
        const body = curve([[-8, -2], [-6.6, -5.6 - 0.4 * e], [-1, -7.4 - 0.7 * e], [5, -6 - 0.4 * e], [8, -2.4], [5.4, 0.2], [-4, 0.4]]);
        h.mass([scale(body, k)], b.coat, { shade: 1.8, w: 0.95 });
        stripes(h, b, body, [[-5, -7], [-2.4, -8], [0.4, -8], [3, -7.4]]);
        catFace(h, b, 5, -3, { front: 0.4, shut: true, nod: 0.24, ears: t > 0.7 && t < 0.82 ? 0.6 : 0 });
        catTail(h, b, [[-7, -1.4], [-4, 0.4], [1, 0.8], [5.4, 0.2]]);
      },
    },
  },
});

// ---------------------------------------------------------------- frog

interface Frog {
  skin: Stuff;
  throat: Stuff;
  size: number;
}

function frogBody(h: Hand, b: Frog, p: { dy: number; turn: number; hind: Pt; fore: Pt; blow: number; shut?: boolean; stretched: number }): void {
  const k = b.size;
  const on = (x: number, y: number): Pt => placed([[x, y]], 0, -3 + p.dy, p.turn)[0];
  const hip = on(-3, 1);
  const leg = (d: number) => {
    const foot: Pt = [p.hind[0] + d, p.hind[1] - d * 0.6];
    // Folded, the knee stands up beside the body.
    const j: Pt = [mix(Math.max(hip[0] + d, foot[0]) + 3, (hip[0] + d + foot[0]) / 2, p.stretched), mix(Math.min(hip[1], foot[1]) - 2.6, (hip[1] + foot[1]) / 2 + 0.6, p.stretched)];
    const tip: Pt = [foot[0] + mix(2.8, -2.4, p.stretched), foot[1] + mix(0, 1.4, p.stretched)];
    h.mass(limb([[(hip[0] + d) * k, hip[1] * k, 1.5 * k], [j[0] * k, j[1] * k, 1 * k], [foot[0] * k, foot[1] * k, 0.6 * k], [tip[0] * k, tip[1] * k, 0.75 * k]]), b.skin, { w: 0.75, shade: d ? 0 : 0.7 });
  };
  leg(0.8);
  const shoulder = on(2.4, 1.2);
  h.mass(limb([[shoulder[0] * k, shoulder[1] * k, 0.9 * k], [p.fore[0] * k, p.fore[1] * k, 0.6 * k], [(p.fore[0] + 1) * k, p.fore[1] * k, 0.6 * k]]), b.skin, { w: 0.7 });
  if (p.blow > 0.05) {
    const [x, y] = on(5, 1.5);
    h.mass([scale(egg(x + 0.4, y + 0.3, 1.6 + 1.7 * p.blow, 1.3 + 1.5 * p.blow), k)], b.throat, { w: 0.65 });
  }
  const body = curve([[-4.6, 0.6], [-3, -2], [1, -3], [3.4, -3.9], [5.6, -2.6], [6.6, -0.6], [4.6, 1.4], [0, 2.4], [-3.4, 2.2]].map(([x, y]) => on(x, y)));
  h.mass([scale(body, k)], b.skin, { shade: 1.2, w: 0.9 });
  h.within(scale(body, k), () => h.fill([scale(egg(...on(2, 2.6), 5, 1.5, p.turn), k)], b.throat));
  h.stroke(scale([on(6.4, -0.4), on(4.8, 0.3), on(3, -0.2)], k), { w: 0.75 });
  for (const [x, y] of [[-2, -0.6], [0, -1.6], [-0.4, 0.2]] as const) h.spot(on(x, y)[0] * k, on(x, y)[1] * k, 0.75 * k, { ink: 'leaf' });
  const [ex, ey] = on(3.9, -3.5);
  h.mass([scale(egg(ex, ey, 1.35, 1.25), k)], b.skin, { w: 0.7 });
  if (p.shut) h.touch((ex - 0.8) * k, ey * k, ex * k, (ey + 0.5) * k, (ex + 0.8) * k, ey * k, { w: 0.7 });
  else {
    h.spot(ex * k, ey * k, 1.25 * k, { ink: 'lamp' });
    h.stroke(scale([[ex - 0.4, ey], [ex + 0.5, ey]], k), { w: 1 });
  }
}

const SQUAT = { dy: 0, turn: -0.3, hind: [-2.6, -0.5] as Pt, fore: [3, -0.5] as Pt, blow: 0, stretched: 0 };
export const frog = animal<Frog>({
  box: [-14, -16, 15, 4],
  kinds: [
    { skin: stuff('sap', 0.8, { wash: 'meadow', tone: 0.3, shade: 'leaf' }), throat: stuff('cream', 0.6, { on: 'white' }), size: 1.1 },
    { skin: stuff('oldWood', 0.72, { wash: 'sap', tone: 0.25, shade: 'bark' }), throat: stuff('straw', 0.5, { on: 'cream' }), size: 1 },
  ],
  moves: {
    sit: { frames: 8, fps: 4, loop: true, draw: (h, t, b) => frogBody(h, b, { ...SQUAT, blow: 0.18 + 0.14 * Math.sin(t * TAU * 2), shut: t > 0.84 }) },
    croak: { frames: 8, fps: 9, loop: true, draw: (h, t, b) => frogBody(h, b, { ...SQUAT, turn: -0.38, blow: Math.pow(Math.sin(t * Math.PI), 2) }) },
    leap: {
      frames: 9, fps: 12, loop: false, next: 'sit', box: [-18, -26, 18, 5],
      draw: (h, t, b) => {
        // Whoever moves the frog carries it forward; here it only goes up and down.
        const up = Math.max(0, Math.sin(clamp((t - 0.16) / 0.66) * Math.PI));
        const air = t > 0.16 && t < 0.82;
        const s = air ? clamp(1 - Math.abs((t - 0.4) / 0.36)) : 0;
        frogBody(h, b, { dy: -13 * up + (air ? 0 : 0.7), turn: mix(-0.62, 0.32, t), hind: [mix(-2.6, -9.4, s), -0.5 - 11 * up], fore: [mix(3, 6, s), -0.5 - 12 * up], blow: 0, stretched: s });
      },
    },
    swim: {
      frames: 8, fps: 7, loop: true, speed: 18,
      draw: (h, t, b) => {
        const s = 0.5 - 0.5 * Math.cos(t * TAU);
        h.within(above(0.2), () => frogBody(h, b, { ...SQUAT, dy: 2.2, turn: -0.06, hind: [mix(-4, -10, s), 1.4], fore: [mix(4, 0, s), 2.6], stretched: s }));
        ripples(h, -6 * b.size, 7 * b.size, 0, t, 0.8);
      },
    },
  },
});

// ---------------------------------------------------------------- fish

interface Fish {
  back: Stuff;
  belly: Stuff;
  fins: Stuff;
  bars: boolean;
  size: number;
}

/** `bow` bends it like a spring: positive, both ends up. */
function fishBody(h: Hand, b: Fish, bow: number, gape: number, eye: 'round' | 'flat' = 'round'): void {
  const k = b.size;
  const arc = (x: number, y: number): Pt => [x * (1 - 0.02 * Math.abs(bow) * Math.abs(x)), y - bow * x * x * 0.075];
  const all = (points: readonly Pt[]) => scale(points.map(([x, y]) => arc(x, y)), k);
  h.mass([all(curve([[-6, -0.4], [-10, -3.4], [-9, 0], [-10, 3.2], [-6, 0.6]], true, 3)), all(curve([[1.6, -2.4], [-0.6, -4.6], [-3.4, -4], [-3, -1.8]], true, 3)), all([[1, 2], [-1.4, 4], [-2.2, 1.8]])], b.fins, { w: 0.75 });
  const body = curve([[-7, 0], [-3, -2.2], [2, -2.9], [6, -1.7], [8, 0.1], [6, 1.9], [2, 2.7], [-3, 1.9]]);
  h.mass([all(body)], b.back, { shade: 1.3, w: 0.95 });
  h.within(all(body), () => {
    h.fill([all(egg(0.6, 2.1, 7.4, 1.8, 0, 26))], b.belly);
    if (b.bars) for (const x of [-3.6, -1.2, 1.2]) h.stroke(all([[x, -3], [x + 0.5, 0.4]]), { w: 1.7, ink: 'leaf', press: press.taper });
  });
  h.stroke(all([[4.4, -2], [3.6, 0], [4.4, 1.9]]), { w: 0.8, press: press.swell });
  for (const [x, y] of [[1.6, -0.7], [-0.6, -0.8], [-2.8, -0.5], [0.4, 0.6], [-1.8, 0.6]] as const) {
    const [q, m, e] = all([[x, y - 0.6], [x - 0.9, y], [x, y + 0.6]]);
    h.touch(q[0], q[1], m[0], m[1], e[0], e[1], { w: 0.5 });
  }
  const [e] = all([[5.9, -0.6]]);
  h.spot(e[0], e[1], 1.7 * k, { ink: 'cream' });
  h.spot(e[0], e[1] - (eye === 'flat' ? 0.2 * k : 0), 0.95 * k);
  const [q, m, w] = all([[8, 0.2], [7.1, 0.5 + 0.5 * gape], [6.8, 1 + gape]]);
  h.touch(q[0], q[1], m[0], m[1], w[0], w[1], { w: 0.8 });
}

export const fish = animal<Fish>({
  box: [-14, -15, 14, 7],
  kinds: [
    { back: stuff('slate', 0.62, { wash: 'water', tone: 0.35, shade: 'indigo' }), belly: stuff('frost', 0.4, { on: 'white' }), fins: stuff('slate', 0.5), bars: false, size: 1 },
    { back: stuff('sap', 0.62, { wash: 'meadow', tone: 0.3, shade: 'leaf' }), belly: stuff('straw', 0.42, { on: 'cream' }), fins: stuff('ochre', 0.85, { wash: 'road', tone: 0.3 }), bars: true, size: 1.12 },
  ],
  moves: {
    // The lake has gone away without saying anything.
    flap: {
      frames: 10, fps: 10, loop: true, box: [-15, -23, 15, 6],
      draw: (h, t, b) => {
        const k = b.size;
        const go = t < 0.7;
        const v = go ? Math.sin((t / 0.7) * TAU * 1.5) : 0;
        const up = go ? Math.abs(Math.sin((t / 0.7) * Math.PI * 2)) : 0;
        h.moved(0, -2.8 * k, 0, -7 * up * k, 0.24 * v, () => h.moved(0, 0, 0, -2.6 * k, 0, () => fishBody(h, b, 0.62 * v, go ? 0.4 : t < 0.86 ? 1.1 : 0.2, 'flat')));
        if (go && up < 0.5) for (const [x, y] of [[-8, -1], [9, -1.6], [-4, 0.6], [6, 0.4]] as const) h.mass([scale(egg(x + 2 * v, y - 4 * up, 0.8, 0.6, x, 7), k)], stuff('road', 0.8, { wash: 'bark', tone: 0.3 }), { w: 0.55 });
        h.stroke(scale([[-8, 1.6], [0, 2.4], [9, 1.5]], k), { w: 0.75, press: press.swell });
      },
    },
    jump: {
      frames: 12, fps: 12, loop: false, box: [-27, -43, 27, 8],
      draw: (h, t, b) => {
        const k = b.size;
        // A bow over the water, in by the nose
        const u = clamp((t - 0.08) / 0.76);
        const x = mix(-14, 14, u);
        // and on down, tail last
        const y = -27 * 4 * u * (1 - u) + 6 + 13 * clamp((t - 0.84) / 0.14);
        const turn = Math.atan2(-27 * 4 * (1 - 2 * u), 28);
        h.within(above(0.4), () => h.moved(0, 0, x * k, y * k, turn, () => fishBody(h, b, -0.42 * Math.sin(u * Math.PI), 0.3)));
        for (const [at, x0] of [[0.06, -13], [0.78, 13]] as const) {
          const v = clamp((t - at) / 0.24);
          if (v <= 0 || v >= 1) continue;
          for (let i = 0; i < 6; i++) {
            const a = -Math.PI * (0.16 + 0.68 * (i / 5));
            const [r0, r1] = [2 + 6 * v, 3.4 + 9 * v];
            h.touch((x0 + Math.cos(a) * r0) * k, (Math.sin(a) * r0 + 4 * v * v) * k, (x0 + Math.cos(a) * r1 * 0.9) * k, (Math.sin(a) * r1 + 4 * v * v) * k, (x0 + Math.cos(a) * r1 * 1.1) * k, (Math.sin(a) * r1 * 0.9 + 6 * v * v) * k, { w: 1.1 * (1 - v), press: press.swell });
          }
        }
        for (const x0 of [-13, 13]) if (x0 < 0 ? t < 0.5 : t > 0.76) h.stroke(scale([[x0 - 6, 1], [x0, 1.9], [x0 + 6, 0.9]], k), { w: 0.75, press: press.swell });
      },
    },
    // Only a back and a fin
    swim: {
      frames: 8, fps: 6, loop: true, speed: 14,
      draw: (h, t, b) => {
        const s = Math.sin(t * TAU);
        h.within(above(0), () => h.moved(0, 0, 0, 1.9 * b.size, 0.05 * s, () => fishBody(h, b, 0.1 * s, 0)));
        ripples(h, -7 * b.size, 6 * b.size, 0, t, 0.8);
      },
    },
  },
});

// ---------------------------------------------------------------- butterfly

interface Butterfly {
  wings: Stuff;
  spot: Pigment;
  size: number;
}

/** Wings seen from the side: up, they are one; down, they are wide. `open` 0 shut above the back, 1 flat */
function flutter(h: Hand, b: Butterfly, open: number, lean: number): void {
  const k = b.size;
  h.moved(0, 0, 0, 0, lean, () => {
    const pair = (far: boolean) => {
      const s = far ? 1 : -1;
      const wide = mix(0.95, 0.34, open);
      const tilt = far ? -0.5 * open - 0.12 : 0.62 * open + 0.06;
      const upper = placed(curve([[0.6, 0], [2.4, -5.4 * wide - 1], [5, -6.6 * wide], [5.4, -3.6 * wide], [2.4, -0.4]], true, 3), 0, 0, s * tilt * -0.8);
      const lower = placed(curve([[0.4, 0], [-2.2, -4 * wide], [-4.6, -3.6 * wide], [-4.2, -1.2], [-1.6, 0.2]], true, 3), 0, 0, s * tilt * -0.8);
      h.mass([scale(lower, k)], b.wings, { w: 0.65 });
      h.mass([scale(upper, k)], b.wings, { w: 0.7 });
      if (far) return;
      const [p, q] = [placed([[4, -4.6 * wide]], 0, 0, s * tilt * -0.8)[0], placed([[-3, -2.4 * wide]], 0, 0, s * tilt * -0.8)[0]];
      h.spot(p[0] * k, p[1] * k, 1.15 * k, { ink: b.spot });
      h.spot(q[0] * k, q[1] * k, 0.8 * k, { ink: b.spot });
    };
    pair(true);
    h.stroke(scale([[-2.6, 0.8], [0, 0], [2.4, -0.5]], k), { w: 1.7, press: press.swell });
    h.touch(2.4 * k, -0.6 * k, 3.6 * k, -1.8 * k, 5 * k, -1.9 * k, { w: 0.5 });
    h.touch(2.4 * k, -0.6 * k, 3.4 * k, -1.2 * k, 5 * k, -0.9 * k, { w: 0.5 });
    pair(false);
  });
}

const fly: Motion<Butterfly> = { frames: 6, fps: 12, loop: true, speed: 26, draw: (h, t, b) => h.moved(0, 0, 0, -1.6 * Math.sin(t * TAU), 0, () => flutter(h, b, 0.5 + 0.5 * Math.sin(t * TAU), -0.2)) };
export const butterfly = animal<Butterfly>({
  box: [-9, -12, 10, 8],
  kinds: [
    { wings: stuff('straw', 0.8, { wash: 'lamp', tone: 0.3 }), spot: 'road', size: 0.9 },
    { wings: stuff('water', 0.8, { wash: 'river', tone: 0.2 }), spot: 'indigo', size: 0.78 },
    { wings: stuff('white', 0.9, { on: 'white', wash: 'cream', tone: 0.2 }), spot: 'shade', size: 0.86 },
  ],
  moves: {
    fly,
    sit: { frames: 8, fps: 4, loop: true, draw: (h, t, b) => flutter(h, b, 0.35 - 0.35 * Math.cos(t * TAU), -0.12) },
  },
});

// ---------------------------------------------------------------- snail

interface Snail {
  shell: Stuff;
  body: Stuff;
  size: number;
}

/** `out`: how far it has come out of its house */
function snailBody(h: Hand, b: Snail, stretch: number, out: number, eyes: number): void {
  const k = b.size;
  const l = mix(0.45, 1, out);
  const nose = 5.4 * l + stretch;
  const sole = curve([[-6 * l + stretch * 0.6, -0.1], [-2, -1.7], [2, -2], [nose - 1.4, -2.6 * l - 0.4], [nose, -2 * l], [nose - 0.2, -0.2], [0, 0.2]], true, 4);
  h.mass([scale(sole, k)], b.body, { w: 0.85, shade: 0.7 });
  if (out > 0.4) for (const [d, tall] of [[-0.2, 3], [-1.3, 2.6]] as const) {
    const [x, y] = [nose - 0.8 + d, -2.4 * l];
    const tip: Pt = [x + 1 + eyes * (d + 0.8), y - tall * out];
    h.stroke(scale([[x, y], [x + 0.2, y - tall * 0.5 * out], tip], k), { w: 0.9 });
    h.spot(tip[0] * k, tip[1] * k, 0.8 * k);
  }
  const c: Pt = [-1.2 + stretch * 0.3, -4.1];
  h.mass([scale(egg(c[0], c[1], 3.8, 3.5, -0.3), k)], b.shell, { w: 0.95, shade: 1.3 });
  const line = Array.from({ length: 20 }, (_, i): Pt => {
    const u = i / 19;
    const a = 0.9 + u * 10.6;
    const d = 3.5 * (1 - u * 0.95);
    return [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.92];
  });
  h.stroke(scale(line, k), { w: 0.8, press: press.taper });
}

export const snail = animal<Snail>({
  box: [-10, -11, 12, 3],
  kinds: [
    { shell: stuff('sienna', 0.75, { wash: 'road', tone: 0.3 }), body: stuff('hair', 0.6, { wash: 'sap', tone: 0.1 }), size: 0.9 },
    { shell: stuff('straw', 0.75, { wash: 'ochre', tone: 0.25 }), body: stuff('shade', 0.55), size: 0.76 },
  ],
  moves: {
    // It does get there.
    crawl: { frames: 10, fps: 4, loop: true, speed: 1.1, draw: (h, t, b) => snailBody(h, b, 0.8 * Math.sin(t * TAU), 1, 0.3 * Math.sin(t * TAU + 1)) },
    // Touch it, and it is not at home for a while.
    hide: { frames: 14, fps: 6, loop: false, next: 'crawl', draw: (h, t, b) => snailBody(h, b, 0, t < 0.2 ? 1 - t / 0.2 : t < 0.6 ? 0 : (t - 0.6) / 0.4, 0) },
  },
});
