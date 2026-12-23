// What the Employee Handbook's pages show and the Supply Locker does not sell: the locker itself, the Time Clock, order
// tickets, Gold Stars, the housefly, the mug and the rest, made for their photographs only (photoshots.ts poses them,
// photos.ts photographs them). What stands at the Pass or happens on the donut is the game's own model of it.
//
// x is ahead (toward the camera at turn 0), y to the thing's left, z up; it stands on z = 0.

import { MeshBuilder, curve, rect } from './build.ts';
import { print } from './findmodels.ts';
import { seeded } from './glaziermodel.ts';
import { MUG_H, SHOULDER, flyBody, flyFrontLegs, mugChina } from './momentmodel.ts';
import { PROPS, newPassLive } from './passprops.ts';
import { CANDY_GRANULES, buildCandyGeometry } from './shapes.ts';
import { coin, made, star } from './shopmodels.ts';
import type { SignAtlas } from './signs.ts';
import { POPPING_CANDY } from '../content/toppings.ts';

const TAU = Math.PI * 2;
const TEAL = '#1F7A78';
const CREAM = '#F7EBD2';
const CHROME = '#C3CBD5';
const STEEL = '#C9CED6';
const BRASS = '#DDB866';
const GOLD = '#EDBB45';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const INK = '#2B2220';
const CHOC = '#3B2218';
const CHECK = '#F4F1DC';

/** The signs of the Pass are painted into one picture the booth has no use for: here they get a few lines too small to read. */
const BLANK = { add: () => ({ u0: 0, v0: 0, u1: 1, v1: 1 }) } as unknown as SignAtlas;

function prop(id: 'locker' | 'clock'): MeshBuilder {
  const b = new MeshBuilder();
  PROPS[id](b, new MeshBuilder(), BLANK, newPassLive());
  return b;
}

/** A sign's face at (x, z), w by h: its colour and one line on it. */
function sign(b: MeshBuilder, x: number, z: number, w: number, h: number, back: string, ink: string): void {
  b.push().translate(x, 0, z).face().mat('enamel', back, 0.72).cap(rect(w, h, 0.012, 3), 0, 0.001, 1);
  b.color(ink, 0.3);
  print(b, -w * 0.4, 0, w * 0.8, h * 0.34, 4, 0.002);
  b.pop();
}

/** The Supply Locker, as it stands at the Pass. */
export function lockerPicture(): MeshBuilder {
  const b = prop('locker');
  sign(b, 0.078, 1.92, 0.74, 0.25, BUTTER, CHOC);
  return b;
}

/** The Time Clock and its rack of cards, on a short post. */
export function clockPicture(): MeshBuilder {
  const b = prop('clock');
  sign(b, 0.134, 1.76, 0.4, 0.1, CHOC, BUTTER);
  const [foot, short] = [0.64, 0.16];
  return b.mapVertices((p, n) => {
    if (p[2] > foot) p[2] -= foot * (1 - short);
    else {
      p[2] *= short;
      n[2] /= short;
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      for (let i = 0; i < 3; i++) n[i] /= l;
    }
  });
}

/** A Gold Star, r out to its points, each folded along its middle: flat on its back at z = 0, across x and up y. */
function goldStar(b: MeshBuilder, r: number): void {
  const at = (i: number): [number, number] => {
    const a = Math.PI / 2 + (i / 10) * TAU;
    const q = i % 2 ? r * 0.47 : r;
    return [Math.cos(a) * q, Math.sin(a) * q];
  };
  const [middle, edge] = [r * 0.34, r * 0.07];
  b.mat('brass', GOLD, 0.9);
  for (let i = 0; i < 10; i++) {
    const [x0, y0] = at(i);
    const [x1, y1] = at(i + 1);
    b.tri(0, 0, middle, x0, y0, edge, x1, y1, edge);
    b.quad([x0, y0, 0], [x1, y1, 0], [x1, y1, edge], [x0, y0, edge]);
    b.tri(0, 0, 0, x1, y1, 0, x0, y0, 0);
  }
}

/** Three Gold Stars, the largest standing on two of its points. */
export function goldStars(): MeshBuilder {
  return made(0.01, (b) => {
    for (const [x, y, r, turn, lean] of [[0, 0, 0.14, 0, -0.16], [0.075, 0.115, 0.075, 0.35, -0.3], [0.09, -0.1, 0.062, -0.4, -0.42]]) {
      b.push().translate(x, y, Math.cos(lean) * r * 0.81).rotate(2, turn).rotate(1, lean).face();
      goldStar(b, r);
      b.pop();
    }
  });
}

/** The housefly on its feet, and the tip it leaves. */
export function houseflyPicture(): MeshBuilder {
  const b = new MeshBuilder();
  b.place(flyBody()).push().translate(SHOULDER[0], SHOULDER[1], SHOULDER[2]).place(flyFrontLegs()).pop();
  coin(b, 0.085, -0.13, 0, 0.038);
  coin(b, 0.045, -0.165, 0, 0.038);
  return b;
}

/** An order check, w by h, hanging from its top edge at the origin (across x, up y): its head, its lines, the star it pays. */
function check(b: MeshBuilder, w: number, h: number, seed: number, head: string, curl = 1): void {
  const out = (q: number): number => curl * 0.05 * h * (1 - q) ** 2;
  b.mat('paper', CHECK).sheet(1, 8, (p, q) => [(p - 0.5) * w, (q - 1) * h, out(q)], { size: [w, h], both: true });
  const line = (y0: number, y1: number, x0: number, x1: number): void => {
    const z = out(1 + (y0 + y1) / (2 * h)) + 0.0012 * (h / 0.2);
    b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  };
  b.color(head, 0.15);
  line(-0.24 * h, -0.09 * h, -0.44 * w, 0.44 * w);
  const rnd = seeded(seed);
  for (let i = 0; i < 5; i++) {
    b.color('#6A5A52', 0.1);
    const y = -(0.33 + i * 0.075) * h;
    line(y - 0.03 * h, y, -0.4 * w, (-0.05 + rnd() * 0.25) * w);
    if (i % 2 === 0) line(y - 0.03 * h, y, 0.28 * w, 0.4 * w);
  }
  b.push().translate(0, -0.84 * h, out(0.16) + 0.002 * (h / 0.2)).mat('brass', GOLD, 0.8).slab(star(w * 0.13), 0, 0.003, 0.001, { concave: true, open: 'back' }).pop();
}

/** Three order tickets on the rail. */
export function railPicture(): MeshBuilder {
  return made(0.012, (b) => {
    b.push().translate(0, 0, 0.52).face();
    // the rail: a chrome channel with a rolled lip, its two ends capped
    b.mat('steel', CHROME).block(0, 0, 0, 0.62, 0.052, 0.032, 0.008);
    b.mat('chrome', '#AEB8C4').tube([[-0.31, -0.02, 0.022], [0.31, -0.02, 0.022]], 0.009, 12, { ends: 'round' });
    b.mat('plastic', CHERRY, 0.7);
    for (const s of [-1, 1]) b.block(s * 0.318, 0, 0, 0.022, 0.064, 0.044, 0.008);
    b.pop();
    for (const [y, w, h, head, tilt, seed] of [[-0.2, 0.175, 0.36, TEAL, 0.03, 3], [0, 0.175, 0.45, CHERRY, -0.015, 5], [0.2, 0.175, 0.33, TEAL, -0.04, 8]] as const) {
      b.push().translate(0.02, y, 0.505).face().rotate(2, tilt);
      check(b, w, h, seed, head);
      b.pop();
    }
  }, false);
}

/** The orders of a lunch rush on their spike. */
export function spindle(): MeshBuilder {
  return made(0.009, (b) => {
    b.mat('enamel', CHERRY).turn([[0.078, 0], [0.082, 0.004, 0.003], [0.08, 0.014, 0.006], [0.05, 0.026, 0.02], [0.018, 0.034], [0, 0.036]], 40);
    b.mat('steel', STEEL).turn([[0.0032, 0.03], [0.0032, 0.262], [0, 0.284]], 12);
    const rnd = seeded(12);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const top = i === n - 1;
      const [w, h] = [0.12, 0.185];
      const [dx, dy] = [(rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.02];
      const bend = 0.012 + rnd() * 0.02;
      const z = 0.05 + i * 0.0125;
      const turn = top ? 0.12 : (rnd() - 0.5) * 1.5;
      b.push().translate(0, 0, z).rotate(2, turn).mat('paper', i % 3 === 1 ? '#F6E3B4' : i % 3 === 2 ? '#F3D3D6' : CHECK);
      const lie = (x: number, y: number): number => -bend * ((x / 0.09) ** 2 + 0.4 * (y / 0.06) ** 2) * (0.7 + 0.3 * Math.sin(i * 2.1 + x * 20));
      b.sheet(6, 10, (p, q) => {
        const x = (0.5 - q) * h + dx;
        const y = (p - 0.5) * w + dy;
        return [x, y, lie(x, y)];
      }, { size: [w, h], both: true });
      if (top) {
        // what it asks for, in lines across the sheet, each laid on it in short pieces
        const line = (x: number, y0: number, y1: number, deep: number): void => {
          for (let y = y0; y < y1 - 1e-6; y += 0.012) {
            const e = Math.min(y1, y + 0.012);
            const at = (px: number, py: number): number[] => [px + dx, py + dy, lie(px + dx, py + dy) + 0.0012];
            b.quad(at(x + deep / 2, y), at(x + deep / 2, e), at(x - deep / 2, e), at(x - deep / 2, y));
          }
        };
        b.color(CHERRY, 0.15);
        line(-0.07, -0.05, 0.05, 0.022);
        b.color('#6A5A52', 0.1);
        for (const [k, to] of [0.03, 0.012, 0.034, 0.02, 0.0].entries()) if (k !== 2) line(-0.042 + k * 0.021, -0.046, to, 0.0065);
      }
      b.pop();
    }
  });
}

/** Popping candy, a handful of it: each piece the game's own, every granule its colour. */
export function poppingCandy(): MeshBuilder {
  const at = buildCandyGeometry(0).getAttribute('position');
  const piece = new MeshBuilder();
  for (let i = 0; i < at.count; i += 3) {
    const p = [0, 1, 2].flatMap((k) => [at.getX(i + k), at.getY(i + k), at.getZ(i + k)]);
    const [x, y] = [(p[0] + p[3] + p[6]) / 3, (p[1] + p[4] + p[7]) / 3];
    let near = 0;
    for (let k = 1; k < CANDY_GRANULES.length; k++) {
      const [ax, ay] = CANDY_GRANULES[k];
      const [bx, by] = CANDY_GRANULES[near];
      if ((ax - x) ** 2 + (ay - y) ** 2 < (bx - x) ** 2 + (by - y) ** 2) near = k;
    }
    piece.mat('glass', POPPING_CANDY.granules[near], 0.9).tri(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8]);
  }
  return made(0.009, (b) => {
    for (const [x, y, z, turn, tip] of [[0.045, -0.055, 0, 0.3, 0], [0.05, 0.04, 0, 2.2, 0], [-0.04, -0.01, 0, 1.2, 0], [0.012, -0.005, 0.024, 4, 0.25], [-0.03, 0.08, 0, 5, 0], [-0.05, -0.095, 0, 3.4, 0], [0.115, -0.01, 0, 1.9, 0]]) {
      b.push().translate(x, y, z).rotate(2, turn).rotate(1, tip).place(piece).pop();
    }
  });
}

/** A magnifying glass and a luggage label that asks what it is; `glass`: only its lens. */
export function magnifier(glass = false): MeshBuilder {
  const lean = -0.13;
  if (glass) return new MeshBuilder().push().translate(-0.06, 0, 0.034).rotate(1, lean).mat('glass', '#DCEBEE').turn([[0.092, 0.0], [0.06, 0.007], [0, 0.0105]], 40).pop();
  return made(0.008, (b) => {
    b.push().translate(-0.06, 0, 0.034).rotate(1, lean);
    // (the handle points at the camera, and rests on the counter)
    const ring = Array.from({ length: 49 }, (_, i) => [Math.cos((i / 48) * TAU) * 0.099, Math.sin((i / 48) * TAU) * 0.099, 0]);
    b.mat('brass', BRASS).tube(ring, 0.0088, 12, { closed: true });
    b.push().translate(0.104, 0, 0).rotate(1, Math.PI / 2);
    b.turn([[0.0075, 0], [0.0075, 0.016], [0.0125, 0.02, 0.003], [0.0135, 0.044, 0.003], [0.011, 0.046]], 24);
    b.mat('wood', '#7A4526', 0.7).turn([[0.0115, 0.045], [0.0145, 0.07, 0.02], [0.0175, 0.12, 0.03], [0.0155, 0.17, 0.02], [0.0125, 0.185, 0.006], [0, 0.19]], 26, { grain: 'along' });
    b.pop().pop();
    // the label: manila, a brass eye, a string, and its question
    b.push().translate(-0.075, 0.03, 0.004).rotate(2, 0.5);
    b.mat('paper', '#E9C98F').slab(rect(0.27, 0.16, 0.02, 3), 0, 0.004, 0.001);
    b.mat('brass', BRASS).push().translate(-0.11, 0, 0.004).turn([[0.013, 0], [0.012, 0.002], [0.007, 0.002], [0.006, 0]], 20).pop();
    // (the question lies askew on it, so that it stands upright in the picture, in the middle of the lens)
    b.mat('enamel', CHERRY, 0.3).push().translate(-0.016, -0.026, 0.0035).rotate(2, Math.PI / 2 - 0.98).scale(0.88, 0.88, 0.88);
    b.tube(curve([[-0.034, 0.03, 0], [-0.026, 0.052, 0], [0, 0.062, 0], [0.027, 0.05, 0], [0.031, 0.027, 0], [0.016, 0.006, 0], [0.001, -0.01, 0], [0, -0.03, 0]], 4), 0.0068, 8, { ends: 'round' });
    b.ball(0, -0.055, 0, 0.0088, 12, 8).pop();
    b.mat('cloth', CREAM).tube(curve([[-0.11, 0, 0.007], [-0.135, 0.01, 0.012], [-0.165, 0.045, 0.004], [-0.15, 0.09, 0.003], [-0.1, 0.105, 0.003], [-0.055, 0.125, 0.003]], 4), 0.0026, 7);
    b.pop();
  });
}

/** The sign a door wears while everyone is out: a clock face, and one line under it. */
export function backSoon(): MeshBuilder {
  return made(0.012, (b) => {
    const [w, h] = [0.3, 0.34];
    b.push().translate(0, 0, h / 2).face();
    b.mat('enamel', CREAM).slab(rect(w, h, 0.035, 5), 0, 0.012, 0.004);
    b.mat('enamel', CHERRY).slab(rect(w - 0.028, h - 0.028, 0.026, 5), 0.011, 0.0145, 0.001, { open: 'back' });
    b.push().translate(0, 0.045, 0.014);
    b.mat('enamel', CREAM).bare().turn([[0.104, 0], [0.104, 0.003, 0.001], [0, 0.003]], 48).bare(false);
    for (let i = 0; i < 12; i++) {
      const [r, t] = i % 3 === 0 ? [0.076, 0.009] : [0.084, 0.005];
      b.push().rotate(2, (i / 12) * TAU).color(INK, 0.3).quad([-t / 2, r, 0.0036], [t / 2, r, 0.0036], [t / 2, 0.096, 0.0036], [-t / 2, 0.096, 0.0036]).pop();
    }
    // five past one: everyone will be back at some point
    b.mat('enamel', TEAL);
    for (const [turn, long, wide, z] of [[-1.05, 0.055, 0.0115, 0.0045], [-0.52, 0.082, 0.0085, 0.0085]]) b.push().rotate(2, turn).translate(0, long / 2 - 0.008, 0).slab(rect(wide, long + 0.016, wide * 0.45, 3), z, z + 0.003, 0.001).pop();
    b.mat('brass', BRASS).turn([[0.0095, 0.003], [0.0095, 0.014, 0.002], [0, 0.0155]], 20);
    b.pop();
    b.color(CREAM, 0.3);
    print(b, -0.1, -0.112, 0.2, 0.026, 6, 0.0152);
    b.pop();
    // its cord over a hook
    b.mat('cloth', CREAM);
    for (const s of [-1, 1]) b.tube([[0.006, s * 0.105, h - 0.02], [0.006, s * 0.004, h + 0.12]], 0.0032, 8);
    b.mat('brass', BRASS).push().translate(0, 0, h + 0.118).rotate(1, Math.PI / 2).turn([[0.012, -0.012], [0.012, 0.01, 0.002], [0.006, 0.012], [0.006, 0.02], [0.013, 0.024, 0.003], [0.013, 0.03, 0.003], [0, 0.031]], 22).pop();
  }, false);
}

/** The mug that comes down over the donut, without the hand: `high` metres of it. */
export function mugPicture(high: number): MeshBuilder {
  const k = high / MUG_H;
  return new MeshBuilder().push().scale(k, k, k).place(mugChina()).pop();
}
