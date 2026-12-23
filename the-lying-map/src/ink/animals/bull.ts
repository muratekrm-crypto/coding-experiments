import type { Pigment } from '../paints.ts';
import { ribbon } from '../people/lay.ts';
import { stuff, type Stuff } from '../people/look.ts';
import { animal, clamp, curve, egg, knee, limb, mix, placed, press, step, TAU, type Hand, type Pt } from './hand.ts';

interface Bull {
  coat: Stuff;
  /** curls on the forehead and along the neck */
  mane: Stuff;
  muzzle: Stuff;
  horn: Stuff;
  line: Pigment;
  size: number;
}

interface Pose {
  /** 0 empty, 1 a chest full of air */
  breath: number;
  dy: number;
  head: Pt;
  /** where the muzzle points: 0 forward, positive down */
  nod: number;
  /** hind far, fore far, hind near, fore near */
  feet: readonly { x: number; y: number }[];
  ear: number;
  shut: boolean;
  /** the tail: where its tuft swings */
  swish: number;
  chew: number;
  lying: boolean;
}

const still = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 }));
const STAND: Pose = { breath: 0, dy: 0, head: [33, -31], nod: 0.72, feet: still, ear: 0, shut: false, swish: 0, chew: 0, lying: false };
const HOOF = stuff('ink', 0.72, { wash: 'bark', tone: 0.3 });

function leg(h: Hand, b: Bull, i: number, p: Pose): void {
  const k = b.size;
  const near = i > 1;
  const fore = i % 2 === 1;
  const { x, y } = p.feet[i];
  const hip: Pt = fore ? [near ? 13 : 17, -17 + p.dy] : [near ? -20 : -15.5, -20 + p.dy];
  const foot: Pt = [(fore ? (near ? 13 : 18) : near ? -21.5 : -16) + x, (near ? 0 : -2.8) + y];
  const paint = near ? b.coat : { ...b.coat, ground: b.coat.ground.map((v) => v * 0.84) as unknown as Stuff['ground'] };
  const put = (q: Pt, r: number) => [q[0] * k, q[1] * k, r * k] as const;
  const ankle: Pt = [foot[0] - 0.2 + y * 0.12, foot[1] - 3.4];
  const j = fore ? knee(hip, ankle, 7.6, 7, 1) : knee(hip, ankle, 9.4, 8.6, -1);
  h.mass(limb(fore ? [put(hip, 4.9), put(j, 2.5), put(ankle, 1.9)] : [put(hip, 6.4), put(j, 2.7), put(ankle, 1.9)]), paint, {
    shade: near ? 2 : 0, w: 0.95,
    // Shoulder and thigh grow out of the barrel: the line only begins where the leg is free.
    open: near ? (_, c) => clamp((c / k - hip[1] - (fore ? 3 : 4)) / 4) : undefined,
  });
  const curl = clamp(-y / 5);
  const hoof = placed([[-2.2, -2.8], [1.8, -3], [3.2, 0], [-2.4, 0]], foot[0] - curl * 1.2, foot[1], curl).map(([a, c]): Pt => [a * k, c * k]);
  h.mass([hoof], HOOF, { w: 0.8 });
  // White stockings would be vain; a fetlock with a little hair will do.
  if (near) for (const d of [-1.6, -0.4, 0.8]) h.touch((ankle[0] + d) * k, (ankle[1] - 0.4) * k, (ankle[0] + d - 0.4) * k, (ankle[1] + 0.7) * k, (ankle[0] + d - 1) * k, (ankle[1] + 1.4) * k, { w: 0.6, ink: b.line, press: press.taper });
}

function tail(h: Hand, b: Bull, p: Pose): void {
  const k = b.size;
  const s = p.swish;
  const at = (x: number, y: number): Pt => [x * k, (y + p.dy) * k];
  const lie = p.lying ? 7 : 0;
  const line = curve([at(-27, -33.5), at(-30.4 - s, -31), at(-31 - 2.4 * s, -22 + lie * 0.4), at(-30.6 - 5 * s, -13 + lie * 0.4)], false, 4);
  h.stroke(line, { w: (1.7 * k * h.pen.k) / h.pen.nib + 1.6, press: press.flat, curved: false });
  h.stroke(line, { w: (1.7 * k * h.pen.k) / h.pen.nib, ink: 'bark', press: press.flat, curved: false });
  const [x, y] = [-30.6 - 5 * s, -13 + lie * 0.4];
  h.mass([curve([at(x - 0.8, y - 1), at(x - 2.4 - s, y + 3.4), at(x - 1.4 - 2 * s, y + 8), at(x + 0.6 - 1.4 * s, y + 6), at(x + 1.8 - s, y + 2.6), at(x + 0.9, y - 1)])], b.mane, { shade: 1.4 });
}

function draw(h: Hand, b: Bull, p: Pose): void {
  const k = b.size;
  const e = p.breath;
  const at = (x: number, y: number): Pt => [x * k, (y + p.dy) * k];
  if (p.lying) folded(h, b, false);
  else {
    leg(h, b, 0, p);
    leg(h, b, 1, p);
  }
  tail(h, b, p);
  const [hx, hy] = p.head;
  // A mountain with a dip in the middle. All its weight is in front.
  const flat = p.lying ? 1 : 0;
  const body = curve([
    at(-27.4, -34.4), at(-20, -36.4 - 0.4 * e), at(-9, -34.8 - 0.8 * e), at(2, -38 - 1 * e), at(11, -43.6 - 0.8 * e), at(19, -42 - 0.4 * e), at(25.4, -35),
    at(26, -22 + 2 * flat), at(23, -13 + 0.6 * e), at(15, -11.4 + 0.8 * e + 1.4 * flat), at(4, -12.4 + 1.4 * e + 2.6 * flat), at(-8, -13 + 1.4 * e + 2.6 * flat), at(-17, -15 + 2 * flat), at(-26, -17), at(-29.4, -26),
  ], true, 5);
  // Neck: a wedge from hump and brisket to the back of the head
  const from: Pt = [15, -29 + p.dy];
  const d = Math.atan2(hy - from[1], hx - from[0]);
  const n: Pt = [-Math.sin(d), Math.cos(d)];
  const c: Pt = [mix(from[0], hx, 0.86), mix(from[1], hy, 0.86)];
  const neck = curve([
    [from[0] - 2 - n[0] * 12.4, from[1] - n[1] * 13], [mix(from[0], c[0], 0.6) - n[0] * 9.4, mix(from[1], c[1], 0.6) - n[1] * 9.8], [c[0] - n[0] * 5.6, c[1] - n[1] * 5.6], [c[0] + n[0] * 4.4, c[1] + n[1] * 4.6],
    [mix(from[0], c[0], 0.6) + n[0] * 10.4, mix(from[1], c[1], 0.6) + n[1] * 11], [from[0] + 2 + n[0] * 14, from[1] + n[1] * 15.4], [from[0] - 8, from[1]],
  ].map(([x, y]): Pt => [x * k, y * k]), true, 4);
  h.mass([body, neck], b.coat, { shade: 4.6, gap: 1.6, w: 1.15 });
  if (!p.lying) {
    leg(h, b, 2, p);
    leg(h, b, 3, p);
  }
  // The light falls on barrel and legs as on one thing, so the shade is laid over both.
  h.within(body, () => {
    for (const [y, tone] of [[-27, 0.22], [-20, 0.26]] as const) {
      h.wash(curve([at(-34, y + 5), at(-20, y + 1), at(-6, y + 3), at(8, y - 2), at(16, y - 5), at(21, y - 2), at(26, y + 10), at(24, 4), at(-34, 4)]), { pigment: b.coat.shade, tone, rim: 0.4, slip: [0, 0] });
    }
  });
  // Engraved shade: below and to the right, following the barrel
  h.hatch(body, { angle: 0.95, gap: 1.7, w: 0.6, bow: 0.14, dark: (x, y) => clamp(0.62 * ((y / k - p.dy + 27) / 13) + 0.26 * ((x / k) / 30)) });
  // Lines that say where the weight lies: shoulder, thigh, ribs, folds of the neck
  const line = (points: readonly Pt[], w: number, ink: Pigment = b.line) => h.stroke(points.map(([x, y]) => at(x, y)), { w, press: press.swell, ink });
  line([[7.6, -34 - e], [5.4, -26], [7.4, -18], [11.4, -14]], 1);
  line([[-17.4, -33], [-12.4, -27], [-13, -20], [-17, -16.4]], 0.95);
  line([[-3.6, -31 - e], [-5.2, -24], [-3.4, -18]], 0.55);
  line([[0.8, -31 - e], [-0.6, -24.6], [0.8, -18.6]], 0.5);
  for (const t of [0.34, 0.56, 0.76]) {
    const m: Pt = [mix(from[0], c[0], t), mix(from[1], c[1], t)];
    h.touch((m[0] + n[0] * 3) * k, (m[1] + n[1] * 3) * k, (m[0] + n[0] * 6 - 1.4) * k, (m[1] + n[1] * 6) * k, (m[0] + n[0] * 9.6) * k, (m[1] + n[1] * 10) * k, { w: 0.8, press: press.swell, ink: b.line });
  }
  // Short hair, here and there
  const { r } = h;
  for (let i = 0; i < 26; i++) {
    const [x, y] = at(r.between(-24, 20), r.between(-34, -17));
    h.touch(x, y, x - 0.9 * k, y + 0.5 * k, x - 1.7 * k, y + 1.3 * k, { w: 0.5, press: press.taper, ink: b.line });
  }
  if (p.lying) folded(h, b, true);
  head(h, b, p);
}

/** Legs of one who lies: only what sticks out */
function folded(h: Hand, b: Bull, near: boolean): void {
  const k = b.size;
  const put = (points: readonly (readonly [number, number, number])[]) => limb(points.map(([x, y, w]) => [x * k, y * k, w * k] as const));
  if (!near) {
    h.mass(put([[22, -5, 3], [32, -3.6, 2.2], [36, -2.4, 1.8]]), b.coat, { w: 0.95 });
    return;
  }
  // The thigh, and a hind foot looking out in front of it
  h.mass(put([[-20, -9, 8.6], [-12, -6.4, 5.4]]), b.coat, { shade: 3, w: 1, open: (_, y) => clamp((y / k + 13) / 4) });
  h.mass(put([[-15, -3, 2.4], [-3, -2, 1.8]]), b.coat, { shade: 1.4, w: 0.9 });
  h.mass([placed([[-0.6, -1.8], [2.6, -1.4], [3, 1.2], [-0.4, 1.7]], -2.4, -1.8).map(([x, y]): Pt => [x * k, y * k])], HOOF, { w: 0.8 });
  h.mass(put([[14, -7, 4.6], [24, -3.6, 2.8]]), b.coat, { shade: 2, w: 0.95, open: (x) => clamp((x / k - 13) / 5) });
  h.mass(put([[24, -3.2, 2.5], [15.6, -1.9, 1.8]]), b.coat, { shade: 1, w: 0.9 });
  h.mass([placed([[0.6, -1.7], [-2.4, -1.2], [-2.8, 1.2], [0.4, 1.7]], 15, -1.8).map(([x, y]): Pt => [x * k, y * k])], HOOF, { w: 0.8 });
}

function head(h: Hand, b: Bull, p: Pose): void {
  const k = b.size;
  const [x, y] = p.head;
  const big = 1.2;
  const put = (points: readonly Pt[]) => placed(points, x, y, p.nod, big).map(([a, c]): Pt => [a * k, c * k]);
  const horn = (dx: number, dy: number, far: boolean) => {
    // Out, forward and up, and dark only at the very tip
    const [root] = placed([[-1.4 + dx, -4.6 + dy]], x, y, p.nod, big);
    const path = placed(curve([[0, 0], [3.4, -3], [8.6, -4], [12.6, -9.4]], false, 4), root[0], root[1], (p.nod - 0.72) * 0.8);
    const line = path.map(([a, c]): Pt => [a * k, c * k]);
    h.mass([ribbon(line, (t) => 4.2 * k * Math.pow(1 - t, 0.7) + 0.5)], b.horn, { w: 0.9, shade: far ? 0 : 1.2 });
    h.fill([ribbon(line.slice(-4), (t) => 4.2 * k * Math.pow((3 / 12) * (1 - t), 0.7) + 0.5)], stuff('ink', 0.74));
  };
  horn(2.2, 0.6, true);
  const skull = curve([[-6.4, -3], [-3.4, -6.4], [1.6, -6.2], [5, -4.2], [10.4, -3], [13, -2], [14, 1], [12.4, 4.2], [8.4, 5], [3.6, 5.6 + p.chew * 0.5], [-2, 6.6], [-6.2, 3.4]]);
  h.mass([put(skull)], b.coat, { shade: 2.4, w: 1.05, open: (a, c) => clamp((Math.hypot(a - (x - 6.6 * Math.cos(p.nod)) * k, c - (y - 6.6 * Math.sin(p.nod)) * k) / k - 5) / 2) });
  // Pale, broad, wet
  const muzzle = curve([[9.4, -3.3], [13, -2.4], [14.4, 1], [12.8, 4.6], [9.4, 5.2], [8.4, 1]]);
  h.mass([put(muzzle)], b.muzzle, { shade: 1.4, w: 0.9 });
  const mark = (points: readonly Pt[], w: number) => h.stroke(put(points), { w, press: press.swell });
  mark([[13.7, 2.4], [11.6, 2.9 + p.chew * 0.3], [9.4, 2.7 + p.chew * 0.6]], 0.8);
  mark([[12.6, -1.1], [11.6, -0.8], [11.8, 0.4]], 1.3);
  const ring = put(egg(13.9, 2.2, 1.5, 1.9, 0.3, 14));
  h.stroke(ring, { closed: true, w: 1.5, press: press.flat });
  h.stroke(ring, { closed: true, w: 0.8, ink: 'lamp', press: press.flat });
  // A small eye under a heavy brow. Not angry: only slow.
  const [ex, ey] = put([[3.7, -1.4]])[0];
  if (p.shut) {
    const [q, m, w] = put([[2.3, -1], [3.8, 0.1], [5.2, -0.9]]);
    h.touch(q[0], q[1], m[0], m[1], w[0], w[1], { w: 1.05, ink: b.line });
  } else {
    h.spot(ex, ey, 2.5 * k, { ink: 'cream' });
    h.spot(ex + 0.3 * k, ey + 0.1 * k, 1.6 * k);
    mark([[1.8, -2.6], [3.6, -3.1], [5.6, -1.9]], 1.1);
  }
  mark([[5.8, 1.4], [7, 0.2], [7.4, -1.6]], 0.5);
  // The ear hangs out below the horn.
  const ear = placed(curve([[0, -1.5], [-4, -2.6], [-7.6, -0.4], [-4.4, 1.9], [0, 1.4]], true, 3), -3, -2.4, -0.5 - p.ear);
  h.mass([put(ear)], b.coat, { shade: 1, w: 0.9 });
  h.stroke(put(placed([[-1.4, 0], [-4, -0.4], [-6, -0.2]], -3, -2.4, -0.5 - p.ear)), { w: 0.6, ink: b.line });
  horn(-1.2, 0.4, false);
  // Curls between the horns
  h.wool(put(curve([[-4.6, -4.4], [-2.6, -8], [1, -8.2], [3.8, -5.6], [3, -3.4], [0, -2.8], [-2.8, -3]])), { pigment: b.mane.wash, tone: 0.72, shade: 'ink', size: 3 * k, marks: 0.7 });
}

const puffs = (h: Hand, x: number, y: number, u: number, k: number) => {
  for (const [i, dir] of [0.25, 0.62].entries()) {
    const v = clamp(u * 1.15 - i * 0.1);
    if (v <= 0 || v >= 1) continue;
    const d = 3 + 13 * Math.sqrt(v);
    const c: Pt = [x + Math.cos(dir) * d, y + Math.sin(dir) * d];
    const size = 1.6 + 3.4 * v;
    // Warm breath in cool air: a small cloud that comes apart
    const cloud = [0, 1, 2, 3, 4].map((j) => {
      const a = j * 2.2 + i;
      const w = j ? size * 0.75 : 0;
      return egg((c[0] + Math.cos(a) * w) * k, (c[1] + Math.sin(a) * w * 0.7) * k, size * (0.8 - 0.09 * j) * k, size * (0.72 - 0.08 * j) * k, 0, 16);
    });
    h.pen.lift();
    h.pen.ctx.save();
    h.pen.ctx.globalAlpha = 0.9 * (1 - v);
    h.fill(cloud, stuff('white', 0.5, { on: 'white', wash: 'cream', tone: 0.05 }));
    h.pen.ctx.restore();
    // Only its underside gets a line, and that breaks up first.
    for (const j of [1, 3]) h.stroke(cloud[j].slice(1, 8), { w: 0.9 * (1 - v), press: press.swell });
  }
};

const STRIDE = 26;
const walk = (t: number) => [0.5, 0.75, 0, 0.25].map((o) => step(t + o, STRIDE, 0.66, 4));

const night = stuff('ink', 0.8, { wash: 'bark', tone: 0.4, shade: 'ink' });
export const bull = animal<Bull>({
  box: [-44, -60, 60, 7],
  kinds: [
    { coat: stuff('bark', 0.9, { wash: 'ink', tone: 0.22, shade: 'ink' }), mane: night, muzzle: stuff('hair', 0.42, { wash: 'rose', tone: 0.12, on: 'cream' }), horn: stuff('straw', 0.42, { wash: 'hair', tone: 0.2, on: 'cream' }), line: 'ink', size: 1 },
    { coat: stuff('ochre', 0.62, { wash: 'road', tone: 0.36, shade: 'road' }), mane: stuff('road', 0.85, { wash: 'road', tone: 0.3 }), muzzle: stuff('hair', 0.3, { wash: 'rose', tone: 0.14, on: 'cream' }), horn: stuff('straw', 0.34, { wash: 'hair', tone: 0.2, on: 'cream' }), line: 'ink', size: 0.95 },
  ],
  moves: {
    stand: {
      frames: 10, fps: 4, loop: true,
      draw: (h, t, b) => {
        const e = 0.5 - 0.5 * Math.cos(t * TAU);
        draw(h, b, { ...STAND, breath: e, head: [33, -31 - 0.5 * e], ear: t > 0.62 && t < 0.74 ? 0.5 : 0, swish: t < 0.5 ? Math.sin(t * TAU) : -0.35 * Math.sin(t * TAU), shut: t > 0.88 });
      },
    },
    snort: {
      frames: 12, fps: 8, loop: false, next: 'stand', box: [-44, -62, 76, 7],
      draw: (h, t, b) => {
        const e = t < 0.35 ? t / 0.35 : clamp(1 - (t - 0.35) / 0.12);
        const blow = clamp((t - 0.38) / 0.6);
        const low = Math.sin(clamp((t - 0.3) / 0.7) * Math.PI);
        draw(h, b, { ...STAND, breath: 1.7 * e, head: [33 + 1.4 * low, -31 - 1.4 * e + 3.4 * low], nod: 0.72 - 0.14 * e + 0.22 * low, ear: -0.5 * low });
        const a = 0.72 - 0.14 * e + 0.22 * low;
        puffs(h, 33 + 1.4 * low + 15.5 * Math.cos(a), -31 - 1.4 * e + 3.4 * low + 15.5 * Math.sin(a), blow, b.size);
      },
    },
    graze: {
      frames: 8, fps: 4, loop: true,
      draw: (h, t, b) => {
        const bite = Math.sin(t * TAU * 2);
        const tug = t > 0.6 && t < 0.9 ? 1 : 0;
        draw(h, b, { ...STAND, breath: 0.4 * Math.sin(t * TAU), head: [33.6 - tug, -14 - tug], nod: 1.16 - 0.1 * tug, chew: bite, swish: 0.7 * Math.sin(t * TAU), ear: tug * 0.3 });
        const x = (39 - tug) * b.size;
        for (const d of [-3, -1.6, 0, 1.6, 3.2]) h.touch(x + d, 0.8, x + d * 1.2, -2, x + d * 1.7 - 1.6 * tug, -4, { w: 0.75, press: press.taper });
      },
    },
    // Making a hole, for something to do
    paw: {
      frames: 10, fps: 8, loop: true, box: [-44, -60, 60, 8],
      draw: (h, t, b) => {
        const k = b.size;
        // Forward in the air, then hard back along the ground
        const x = t < 0.4 ? mix(-8, 6, t / 0.4) : mix(6, -8, clamp((t - 0.4) / 0.3));
        const y = t < 0.4 ? -5.4 * Math.sin((t / 0.4) * Math.PI) : 0;
        const scrape = clamp((t - 0.42) / 0.5);
        draw(h, b, { ...STAND, breath: 0.6 + 0.4 * Math.sin(t * TAU), dy: 0.8, head: [34.4, -26.4 + 0.8 * Math.sin(t * TAU)], nod: 1.02, feet: [{ x: -1.4, y: 0 }, { x: 0, y: 0 }, { x: -1.4, y: 0 }, { x, y }], swish: 1.1 * Math.sin(t * TAU + 1), ear: -0.4 });
        if (scrape > 0 && scrape < 1) {
          for (let i = 0; i < 6; i++) {
            const [px, py] = [(4 - (10 + 3.4 * i) * scrape) * k, (-1 - (17 + 5 * ((i * 7) % 4)) * scrape * (1 - scrape)) * k];
            h.mass([egg(px, py, (1.1 - 0.12 * i) * k, 0.8 * k, i, 7)], stuff('road', 0.85), { w: 0.6 });
          }
        }
        h.stroke([[-3 * k, 1], [3 * k, 1.7], [17 * k, 1]], { w: 1.1, press: press.swell });
      },
    },
    walk: {
      frames: 8, fps: 6, loop: true, speed: (STRIDE * 6) / 8,
      draw: (h, t, b) => {
        const s = Math.sin(t * TAU * 2);
        draw(h, b, { ...STAND, feet: walk(t), dy: 0.4 * s, head: [33.4, -30.4 + 0.9 * Math.sin(t * TAU * 2 + 1)], nod: 0.76, swish: 0.6 * Math.sin(t * TAU) });
      },
    },
    sleep: {
      frames: 10, fps: 3, loop: true, box: [-44, -46, 66, 7],
      draw: (h, t, b) => {
        // In quickly, out slowly
        const e = t < 0.4 ? 0.5 - 0.5 * Math.cos((t / 0.4) * Math.PI) : 0.5 + 0.5 * Math.cos(((t - 0.4) / 0.6) * Math.PI);
        draw(h, b, { ...STAND, lying: true, breath: 1.3 * e, dy: 9, head: [36.4, -8.4 - 0.4 * e], nod: 0.24, shut: true, ear: t > 0.7 && t < 0.82 ? -0.7 : -0.3 });
        if (t > 0.45 && t < 0.95) {
          const u = (t - 0.45) / 0.5;
          const [x, y] = [(51.5 + 4 * u) * b.size, (-3.4 - 1.5 * u) * b.size];
          h.touch(x, y, x + 1.6, y - 1.5, x + 2.8, y - 0.2, { w: 0.7 * (1 - u * 0.6), press: press.swell });
        }
      },
    },
  },
});
