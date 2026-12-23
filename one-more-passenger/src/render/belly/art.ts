import type { BusArt, BusPic } from '../bus/art.ts';
import { curve, ell, pathOf, PicAtlas, poly, rrect, type Painter, type Pic, type Pts } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';

/**
 * The pictures on the belly: buckles, bows, patches, and the wheels that the garage had left. Drawn for a belly of `Measures.g` = 1;
 * at size 4 they are shown 2.4 times as large, by a camera that has gone back by as much. What the bus of Act I has already is copied
 * from its sheet, so that all of the belly is one sheet and one draw call.
 */
const COPIES = ['wheel', 'spring', 'puff', 'fringe', 'rack', 'charm', 'exhaust', 'motto', 'shard', 'patch0', 'patch1', 'patch2'] as const satisfies readonly BusPic[];
export type BellyPic =
  | (typeof COPIES)[number]
  | 'buckle' | 'ratchet' | 'bow' | 'cork' | 'plaster' | 'gingham' | 'kilim' | 'repair' | 'tin' | 'navel' | 'knob' | 'trolley' | 'pram' | 'tractor' | 'skate' | 'tail' | 'curl' | 'scrap';

export const LEATHER = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.24);
export const RUBBER = TOMATO;
export const TARP = mix(TOMATO, INK, 0.2);
export const THIN = mix(TOMATO, PINK, 0.62);
const STEEL = mix(PAPER, TURQUOISE, 0.28);
const MID = 5.5;
const FINE = 3.4;

const within = (p: Painter, shape: Pts, draw: () => void): void => {
  p.g.save();
  p.g.clip(pathOf(shape));
  draw();
  p.g.restore();
};
/** Big stitches over the edge of a patch, as if somebody had been in a hurry. */
const stitches = (p: Painter, shape: Pts, every: number, inwards = 0.8, out = 1.13): void => {
  const c = curve(shape, true, 3);
  for (let i = 0; i < c.length; i += every * 2) p.line([c[i]! * inwards, c[i + 1]! * inwards, c[i]! * out, c[i + 1]! * out], 3.6, { ends: [1, 0.8] });
};

export interface BellyArt {
  canvas: HTMLCanvasElement;
  pics: Record<BellyPic, Pic>;
  mottoWidth: number;
}

export function paintBelly(bus: BusArt): BellyArt {
  const at = new PicAtlas<BellyPic>();
  const scale = 1.6;
  for (const name of COPIES) {
    const { box, uv } = bus.pics[name];
    const [w, h] = [bus.canvas.width, bus.canvas.height];
    const [sw, sh] = [(uv[2] - uv[0]) * w, (uv[3] - uv[1]) * h];
    // Pixel for pixel, whatever scale it was painted in.
    at.add(name, box, (p) => p.g.drawImage(bus.canvas, uv[0] * w, uv[1] * h, sw, sh, box[0], box[1], box[2] - box[0], box[3] - box[1]), sw / (box[2] - box[0]) / scale);
  }

  // Brass, on a belt that runs from top to bottom. The hole in the middle is the belt.
  at.add('buckle', [-52, -50, 54, 52], (p) => {
    const o = rrect(-42, -38, 84, 76, 17);
    p.line(o, 25, { closed: true, press: 0.1, uneven: 0.04 }).line(o, 13, { closed: true, press: 0, uneven: 0.04, color: SUNFLOWER });
    p.line([-37, -34, -8, -39, 20, -38], 3.6, { color: PAPER, ends: [0.4, 0.3] }).line([-42, -22, -43, 8], 3.6, { color: PAPER, ends: [0.4, 0.3] });
    p.line([0, -38, 3, 2, 0, 40], 15, { ends: [1, 1] }).line([0, -38, 3, 2, 0, 38], 7, { ends: [1, 0.8], color: SUNFLOWER });
    p.solid(rrect(-12, -47, 24, 17, 6), SUNFLOWER, 4.5, { shade: 0.3, slip: 0.3 });
  });
  // A lashing strap as on lorries.
  at.add('ratchet', [-44, -54, 60, 56], (p) => {
    p.solid(rrect(-34, -44, 68, 88, 9), STEEL, 7, { shade: 0.5 });
    p.solid(ell(0, 6, 19), SUNFLOWER, 5.5, { shade: 0.4 }).blot(ell(0, 6, 5));
    for (const y of [-30, -21]) p.line([-22, y, 22, y], FINE, { ends: [1, 1] });
    p.solid([22, 26, 26, 10, 48, -16, 56, -10, 46, 20, 34, 40], TOMATO, 5.5, { shade: 0.4 });
  });
  at.add('bow', [-78, -44, 78, 78], (p) => {
    for (const s of [1, -1]) {
      const f = (q: Pts): number[] => q.map((v, i) => (i % 2 ? v : v * s));
      p.line(f([2, 0, 16, 26, 12, 48, 24, 68]), 12, { ends: [1, 1] }).line(f([2, 0, 16, 26, 12, 48, 24, 68]), 5.4, { ends: [1, 1], color: PAPER });
      const loop = f([0, 0, 26, -32, 60, -30, 64, -4, 40, 12]);
      p.line(loop, 13, { closed: true, press: 0 }).line(loop, 6, { closed: true, press: 0, color: PAPER });
    }
    p.solid(ell(0, 0, 13, 12), PAPER, 5.5, { shade: 0.4 });
  });
  // A cork, sitting in a neck whose mouth is at the origin and looks up.
  at.add('cork', [-30, -50, 32, 30], (p) => {
    const wood = mix(mix(SUNFLOWER, TOMATO, 0.25), PAPER, 0.35);
    const s = [-22, -40, -22, -40, 0, -43, 22, -40, 22, -40, 15, 22, 15, 22, 0, 25, -15, 22, -15, 22];
    p.solid(s, wood, 5.5, { shade: 0.4 });
    for (const [x, y] of [[-9, -24], [7, -30], [2, -14], [-6, -6], [10, -9]] as const) p.blot(ell(x, y, 2.6, 1.8));
    p.line([-15, -34, -12, -8], 3, { color: PAPER, ends: [0.5, 0.3] });
  });
  at.add('plaster', [-78, -36, 80, 38], (p) => {
    const s = rrect(-68, -25, 136, 50, 24);
    const skin = mix(PINK, SUNFLOWER, 0.4);
    p.solid(s, mix(skin, PAPER, 0.35), 6, { shade: 0.35 });
    within(p, s, () => void p.fill(poly(-25, -30, 25, -30, 25, 30, -25, 30), PAPER, { under: null, slip: 0.4 }));
    p.line([-25, -24, -25, 24], FINE, { ends: [1, 1] }).line([25, -24, 25, 24], FINE, { ends: [1, 1] }).line(s, 6, { closed: true });
    for (const x of [-54, -40, 40, 54]) for (const y of [-9, 9]) p.blot(ell(x, y, 2.6));
  });
  // Somebody's tablecloth.
  at.add('gingham', [-84, -70, 86, 72], (p) => {
    const s = [-70, -52, -70, -52, 66, -58, 66, -58, 72, 48, 72, 48, -62, 56, -62, 56];
    p.fill(s, PAPER);
    within(p, s, () => {
      for (let k = -2; k <= 2; k++) p.fill(poly(k * 34 - 9, -70, k * 34 + 9, -70, k * 34 + 9, 70, k * 34 - 9, 70), mix(TOMATO, PAPER, 0.42), { under: null, slip: 0.2 });
      for (let k = -2; k <= 2; k++) p.fill(poly(-90, k * 34 - 9, 90, k * 34 - 9, 90, k * 34 + 9, -90, k * 34 + 9), mix(TOMATO, PAPER, 0.42), { under: null, slip: 0.2 });
      for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) p.fill(poly(k * 34 - 9, l * 34 - 9, k * 34 + 9, l * 34 - 9, k * 34 + 9, l * 34 + 9, k * 34 - 9, l * 34 + 9), TOMATO, { under: null, slip: 0.2 });
    });
    p.line(s, 6, { closed: true });
    stitches(p, s, 4, 0.84, 1.12);
  });
  // The end of a carpet.
  at.add('kilim', [-104, -58, 106, 60], (p) => {
    const s = poly(-84, -44, 84, -44, 84, 44, -84, 44);
    for (let i = 0; i < 9; i++) for (const d of [-1, 1]) p.line([d * 84, -38 + i * 9.5, d * 98, -37 + i * 9.5], 4, { ends: [1, 0.6] });
    p.fill(s, TURQUOISE);
    within(p, s, () => {
      p.fill(poly(-62, -50, 62, -50, 62, 50, -62, 50), mix(TOMATO, INK, 0.25), { under: null, slip: 0.3 });
      for (const x of [-31, 31]) {
        p.fill(poly(x, -40, x + 28, 0, x, 40, x - 28, 0), SUNFLOWER, { under: null, slip: 0.3 }).line(poly(x, -40, x + 28, 0, x, 40, x - 28, 0), FINE, { closed: true });
        p.fill(poly(x, -20, x + 14, 0, x, 20, x - 14, 0), PINK, { under: null, slip: 0.3 }).line(poly(x, -20, x + 14, 0, x, 20, x - 14, 0), FINE, { closed: true });
      }
      for (const x of [-73, 73]) for (let y = -36; y < 44; y += 18) p.fill(poly(x - 7, y, x, y - 7, x + 7, y, x, y + 7), PAPER, { under: null, slip: 0 });
      for (const x of [-62, 62]) p.line([x, -46, x, 46], FINE, { ends: [1, 1] });
    });
    p.line(s, 6, { closed: true });
  });
  // As for a bicycle tube.
  at.add('repair', [-58, -44, 60, 46], (p) => {
    const s = ell(0, 0, 47, 33);
    p.solid(s, SUNFLOWER, 6, { shade: 0.2 }).fill(ell(0, 0, 33, 21), mix(INK, PINK, 0.2), { under: null, slip: 0.3 });
    p.line([-18, -7, 0, -11, 14, -9], 3, { color: PAPER, ends: [0.4, 0.3] });
  });
  // A plate of the old cabin with its stripe and its rivets, 200 long. It never grows: the rubber between them does.
  at.add('tin', [-108, -34, 110, 36], (p) => {
    const s = poly(-98, -26, 96, -28, 100, 26, -96, 28);
    p.solid(s, TOMATO, 7, { shade: 0.45 });
    within(p, s, () => void p.line([-104, -7, 0, -9, 104, -8], 6, { color: PAPER, ends: [1, 1], uneven: 0.05 }));
    p.line(s, 7, { closed: true });
    for (const x of [-82, -41, 0, 41, 82]) p.fill(ell(x, 13, 5), PAPER, { slip: 0 }).line(ell(x, 13, 5), 2.6, { closed: true });
    for (const x of [-82, 82]) p.fill(ell(x, -18, 4), PAPER, { slip: 0 }).line(ell(x, -18, 4), 2.4, { closed: true });
  });
  // The navel, on a round piece of the belly's own rubber; and the knob in the middle, which is a picture of its own because it comes out.
  at.add('navel', [-84, -80, 88, 84], (p) => {
    const s = ell(0, 0, 66, 61);
    p.solid(s, mix(TOMATO, PINK, 0.16), 6, { shade: 0.6 });
    stitches(p, s, 3, 0.86, 1.13);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      p.line([c * 24, d * 22, c * 34 - d * 2, d * 32 + c * 2, c * 45, d * 41], 3.6, { ends: [1, 0.2] });
    }
    p.blot(ell(1, 2, 21, 17));
  });
  at.add('knob', [-30, -30, 34, 34], (p) => {
    p.solid(ell(0, 0, 21, 19), mix(TOMATO, PINK, 0.5), 5.5, { shade: 0.6 });
    p.line([-9, 5, -1, -2, 9, -3], 4, { ends: [0.4, 0.3] }).line([-12, -6, -5, -12, 3, -13], 3.4, { color: PAPER, ends: [0.3, 0.3] });
  });

  // -- wheels. Fork and small wheel from the shopping trolley: hangs from the origin, 100 high.
  at.add('trolley', [-38, -8, 46, 104], (p) => {
    p.solid(rrect(-24, -4, 48, 13, 4), STEEL, 5, { shade: 0.3 });
    p.line([0, 8, 0, 22], 15, { ends: [1, 1] }).line([0, 8, 0, 22], 6, { ends: [1, 1], color: STEEL });
    p.fill(ell(8, 66, 32), mix(INK, PINK, 0.2), { slip: 0 }).line(ell(8, 66, 31), 5.5, { closed: true, press: 0 });
    p.solid(ell(8, 66, 17), PAPER, 4.5, { shade: 0.4 });
    p.solid([-20, 18, -20, 18, 18, 18, 18, 18, 20, 62, 8, 76, -3, 62, -14, 34], STEEL, 5.5, { shade: 0.35 }).blot(ell(8, 66, 5));
  });
  // Spokes, as on a pram that has seen better days. Radius 50.
  at.add('pram', [-60, -60, 60, 60], (p) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.line([Math.cos(a + 0.3) * 6, Math.sin(a + 0.3) * 6, Math.cos(a) * 45, Math.sin(a) * 45], 5.5, { ends: [1, 1] }).line([Math.cos(a + 0.3) * 6, Math.sin(a + 0.3) * 6, Math.cos(a) * 45, Math.sin(a) * 45], 2, { ends: [1, 1], color: PAPER });
    }
    p.line(ell(0, 0, 46), 15, { closed: true, press: 0, uneven: 0.05 }).line(ell(0, 0, 43), 4, { closed: true, press: 0, uneven: 0.05, color: PAPER });
    p.solid(ell(0, 0, 11), TURQUOISE, 5, { shade: 0.4 });
  });
  // Radius 50, with lugs.
  at.add('tractor', [-60, -60, 60, 60], (p) => {
    const teeth: number[] = [];
    for (let i = 0; i < 20; i++) for (const [d, r] of [[0, 55], [0.45, 55], [0.6, 46], [0.9, 46]] as const) {
      const a = ((i + d) / 20) * Math.PI * 2;
      teeth.push(...[0, 1].flatMap(() => [Math.cos(a) * r, Math.sin(a) * r]));
    }
    p.blot(teeth, INK).fill(ell(0, 0, 45), mix(INK, PINK, 0.16), { slip: 0 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      p.line([Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a + 0.16) * 47, Math.sin(a + 0.16) * 47], 4.4, { ends: [1, 1] });
    }
    p.solid(ell(0, 0, 28), SUNFLOWER, 6, { shade: 0.5 });
    for (let i = 0; i < 6; i++) p.blot(ell(Math.cos(i * 1.047) * 18, Math.sin(i * 1.047) * 18, 3));
    p.solid(ell(0, 0, 8), TOMATO, 4, { shade: 0.3 });
  });
  // A skateboard that somebody will miss. Its wheels stand on y = 0, 200 long.
  at.add('skate', [-116, -52, 118, 8], (p) => {
    for (const x of [-62, 62]) {
      p.line([x, -30, x, -18], 13, { ends: [1, 1] });
      p.solid(ell(x, -17, 15.5), SUNFLOWER, 6, { shade: 0.4 }).blot(ell(x, -17, 4));
    }
    p.solid([-108, -48, -96, -38, -60, -33, 60, -33, 96, -38, 108, -48, 104, -34, 84, -24, 0, -22, -84, -24, -104, -34], TURQUOISE, 6, { shade: 0.35 });
  });

  // The loose end of a belt with its holes: hangs from the origin, 130 long.
  at.add('tail', [-28, -8, 28, 140], (p) => {
    const s = [-17, -4, -17, -4, 17, -4, 17, -4, 18, 60, 15, 108, 0, 130, -15, 108, -18, 60];
    p.solid(s, LEATHER, 6.5, { shade: 0.4 });
    for (const y of [28, 54, 80]) p.blot(ell(0, y, 4.6));
    p.line([-10, 6, -11, 60, -8, 100], 2.6, { color: PAPER, ends: [0.6, 0.4] });
  });
  // A lace that has given up. Starts at the origin.
  at.add('curl', [-12, -40, 84, 44], (p) => {
    const c = [0, 0, 18, -22, 42, -26, 54, -6, 40, 12, 26, 2, 38, -12, 62, -4, 74, 22];
    p.line(c, 11, { ends: [1, 1] }).line(c, 4.8, { ends: [1, 1], color: PAPER });
  });
  // A torn piece of rubber.
  at.add('scrap', [-46, -40, 48, 42], (p) => {
    const s = [-34, -20, -34, -20, -8, -12, 14, -32, 14, -32, 22, -6, 40, 6, 40, 6, 10, 14, -4, 32, -4, 32, -16, 10, -38, 8, -38, 8];
    p.solid(s, THIN, 6, { shade: 0.45 });
  });

  return { canvas: at.print(2048, scale), pics: at.pics, mottoWidth: bus.mottoWidth };
}
