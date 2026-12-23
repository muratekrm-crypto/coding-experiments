import { Texture, type TextureSource } from 'pixi.js';
import { arc, ell, noise1, PicAtlas, poly, rrect, sheet, toned, type Painter, type Pic, type Pts } from '../ink.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';

/** The pictures of the effects, painted once on one atlas. Units are design units; people are about 120 wide. */

export const PAPER_BITS = 6;
export const CONFETTI = 6;
/** Letters and figures of the "+n" numbers. */
export const NUMBER_GLYPHS = '0123456789+-,.×KM%';
export const NUMBER_SIZE = 64;

/** Backing of a big stamped word. */
export type Plate = 'none' | 'brush' | 'tin' | 'star';
export interface WordStyle {
  color: number;
  size: number;
  plate: Plate;
}
export interface Word {
  pic: Pic;
  w: number;
  h: number;
}

export interface FxArt {
  source: TextureSource;
  pic: Record<string, Pic>;
  /** Stages of a puff, from full to nearly gone. */
  puff: Record<'paper' | 'dull' | 'dust' | 'warm', Pic[][]>;
  huff: Pic[][];
  words: Map<string, Word>;
  advance: Map<string, number>;
}

const F = 3.2;
const M = 5;
const L = 6.5;
const STRAW = mix(SUNFLOWER, PAPER, 0.42);
const LEATHER = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.3);
const DULL = mix(PAPER, INK, 0.2);
const SOOT = mix(PAPER, INK, 0.42);
const GOLD_DARK = mix(SUNFLOWER, TOMATO, 0.42);
const DROP = mix(TURQUOISE, PAPER, 0.62);

const inside = (p: Painter, path: () => void, draw: () => void): void => {
  p.g.save();
  p.g.beginPath();
  path();
  p.g.clip();
  draw();
  p.g.restore();
};

function starPts(n: number, r1: number, r0: number, turn = 0, wild = 0, seed = 3): number[] {
  const s: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + turn;
    const r = i % 2 ? r0 * (1 + wild * 0.4 * noise1(i * 1.37, seed)) : r1 * (1 + wild * noise1(i * 1.73 + 0.4, seed));
    s.push(Math.sin(a) * r, -Math.cos(a) * r, Math.sin(a) * r, -Math.cos(a) * r);
  }
  return s;
}

/** A billow: round lobes that meet in sharp corners. */
function lobes(rx: number, ry: number, n: number, seed: number, deep = 0.2): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const wide = (k: number): number => ((k + 0.32 * noise1(k * 1.9 + 0.5, seed)) / n) * Math.PI * 2;
    const a0 = wide(i);
    const a1 = i === n - 1 ? wide(0) + Math.PI * 2 : wide(i + 1);
    const big = 1 + 0.14 * noise1(i * 1.31 + 0.7, seed + 5);
    const at = (a: number, k: number): void => void out.push(Math.cos(a) * rx * k, Math.sin(a) * ry * k);
    at(a0, 1 - deep);
    at(a0, 1 - deep);
    at(a0 + (a1 - a0) * 0.22, big * 0.98);
    at(a0 + (a1 - a0) * 0.52, big * 1.05);
    at(a0 + (a1 - a0) * 0.82, big * 0.96);
  }
  return out;
}

export function paintFx(words: ReadonlyMap<string, WordStyle>): FxArt {
  const at = new PicAtlas<string>();
  coins(at);
  puffs(at);
  small(at);
  props(at);
  scraps(at);
  const probe = document.createElement('canvas').getContext('2d')!;
  const advance = new Map<string, number>();
  probe.font = `400 ${NUMBER_SIZE}px "Tabela Display"`;
  for (const c of NUMBER_GLYPHS) {
    const a = probe.measureText(c).width;
    advance.set(c, a);
    at.add(`n${c}`, [-9, -56, a + 11, 18], (p) => void p.text(c, 0, 0, NUMBER_SIZE, PAPER, { align: 'left', outline: 6.5, shadow: 3.5 }), 1);
  }
  const sizes = new Map<string, [number, number]>();
  for (const [text, style] of words) {
    probe.font = `400 ${style.size}px "Tabela Display"`;
    const w = probe.measureText(text).width;
    sizes.set(text, word(at, text, style, w));
  }
  const canvas = at.print(2048, 1.4);
  const texture = Texture.from(canvas);
  texture.source.autoGenerateMipmaps = true;
  const list = (name: string, n: number): Pic[] => Array.from({ length: n }, (_, i) => at.pics[`${name}${i}`]!);
  const stages = (c: string): Pic[][] => [0, 1, 2].map((k) => list(`${c}${k}_`, 4));
  return {
    source: texture.source, pic: at.pics,
    puff: { paper: stages('paper'), dull: stages('dull'), dust: stages('dust'), warm: stages('warm') },
    huff: [0, 1].map((k) => list(`huff${k}_`, 4)),
    words: new Map([...sizes].map(([t, [w, h]]) => [t, { pic: at.pics[`w:${t}`]!, w, h }])),
    advance,
  };
}

// ----------------------------------------------------------------------------------------------------------------- fares

function coins(at: PicAtlas<string>): void {
  const halo = (p: Painter, s: Pts): void => void p.line(s, 13, { closed: true, color: PAPER, press: 0, uneven: 0.1 });
  const face = (p: Painter, k: number): void => {
    const g = p.g;
    halo(p, ell(1.5 * (1 - k), 0, 23 * k + 4, 25));
    // The rim shows on the right when the coin is turned.
    if (k < 1) p.solid(ell(5 * (1.1 - k), 0, 23 * k + 1, 23), GOLD_DARK, M, { shade: 0.6, slip: 0 });
    p.solid(ell(-3 * (1 - k), 0, 23 * k, 23), SUNFLOWER, M + 0.6, { shade: 0.62, slip: 0.5 });
    p.line(ell(-3 * (1 - k), 0, 15.5 * k, 15.5), 1.8, { closed: true, color: GOLD_DARK, press: 0 });
    g.save();
    g.translate(-3 * (1 - k), 0);
    g.scale(k, 1);
    p.text('F', 0, 9.4, 26, INK);
    g.restore();
    p.line(arc(-3 * (1 - k), 0, 18.5 * k, 18.5, -2.9, -1.9, 5), 3.2, { color: PAPER, ends: [0.3, 0.3] });
  };
  at.add('coin0', [-36, -36, 36, 36], (p) => face(p, 1), 1.25);
  at.add('coin1', [-36, -36, 36, 36], (p) => face(p, 0.6), 1.25);
  at.add('coin2', [-20, -36, 20, 36], (p) => {
    halo(p, rrect(-9.5, -25, 19, 50, 8));
    p.solid(rrect(-7.5, -23, 15, 46, 6), SUNFLOWER, M, { shade: 0.6, slip: 0.4 });
    for (let i = -2; i <= 2; i++) p.line([-4, i * 7.6, 4, i * 7.6], 2, { color: GOLD_DARK, ends: [1, 1] });
  }, 1.25);
  // Lying in a pile, seen a little from above.
  at.add('lie', [-32, -14, 34, 20], (p) => {
    p.solid([-24, -2, -24, -2, -24, 7, -16, 13, 0, 15.5, 16, 13, 24, 7, 24, -2, 24, -2, 0, 4], mix(SUNFLOWER, TOMATO, 0.2), M - 0.8, { shade: 0.5, slip: 0.4 });
    for (const i of [-1.6, 0.4, 1.8]) p.line([i * 8, 7 - 0.2 * i * i, i * 8, 11.6 - 0.5 * i * i], 1.8, { ends: [1, 1] });
    p.solid(ell(0, -2, 24, 8.4), SUNFLOWER, M - 0.6, { shade: 0.2, slip: 0.3 });
    p.line(arc(0, -2, 17, 4.8, 3.3, 5.0, 5), 2.4, { color: PAPER, ends: [0.3, 0.3] });
  }, 1.25);
  // Several fares tied together: a roll in paper.
  at.add('roll', [-52, -34, 54, 36], (p) => {
    halo(p, rrect(-40, -22, 82, 44, 12));
    p.solid([32, -20, 32, -20, 40, -12, 42, 0, 40, 12, 32, 20, 32, 20], SUNFLOWER, M, { shade: 0.5, slip: 0.3 });
    p.solid([-32, -20, -32, -20, 0, -21, 30, -20, 30, -20, 36, -10, 37, 0, 36, 10, 30, 20, 30, 20, 0, 21, -32, 20, -32, 20, -38, 10, -39, 0, -38, -10], TOMATO, L, { shade: 0.6 });
    for (const x of [-20, 18]) p.line([x, -19, x + 4, 0, x, 19], 5, { color: PAPER, ends: [1, 1] });
    p.text('F', 0, 9.5, 27, PAPER);
  }, 1.25);
  // Very many: a sack.
  at.add('sack', [-52, -62, 54, 48], (p) => {
    halo(p, [-14, -30, -28, -46, -10, -44, 0, -52, 10, -44, 28, -47, 15, -30, 32, -9, 40, 14, 32, 33, 0, 37, -32, 33, -40, 14, -32, -9]);
    p.solid([-12, -30, -26, -44, -26, -44, -10, -42, 0, -50, 10, -42, 26, -45, 26, -45, 13, -30], PAPER, M, { shade: 0.3 });
    p.solid([-10, -27, -30, -8, -38, 14, -30, 31, 0, 35, 30, 31, 38, 14, 30, -8, 10, -27, 0, -29], mix(SUNFLOWER, PAPER, 0.35), L, { shade: 0.75 });
    p.line([-15, -28, 0, -25, 15, -28], 6.5, { color: TOMATO, ends: [1, 1] }).line([12, -27, 24, -20, 22, -10], 3.6, { color: TOMATO, ends: [1, 0.6] });
    p.text('F', 0, 21, 40, INK);
    p.line([-27, 4, -22, -7, -14, -15], 3.4, { color: PAPER, ends: [0.3, 0.3] });
  }, 1.25);
}

// ----------------------------------------------------------------------------------------------------------------- smoke

function puffs(at: PicAtlas<string>): void {
  const box = [-62, -58, 64, 60] as const;
  const inks = { paper: [PAPER, 0.42, INK], dull: [DULL, 0.8, mix(INK, DULL, 0.12)], dust: [mix(PAPER, SUNFLOWER, 0.32), 0.6, INK], warm: [mix(SUNFLOWER, TOMATO, 0.18), 0.7, INK] } as const;
  for (const [name, [color, shade, ink]] of Object.entries(inks)) {
    // Old smoke is grey, not rosy.
    const tint = name === 'dull' ? SOOT : toned(color);
    for (let k = 0; k < 3; k++) {
      const seed = k * 17 + 4;
      const n = [6, 7, 5][k]!;
      const rx = [48, 50, 46][k]!;
      const ry = [42, 38, 44][k]!;
      const curl = (p: Painter, x: number, y: number, r: number, a: number, w: number): void =>
        void p.line([x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a + 1.1) * r, y + Math.sin(a + 1.1) * r, x + Math.cos(a + 2.2) * r * 0.9, y + Math.sin(a + 2.2) * r * 0.9, x + Math.cos(a + 3.4) * r * 0.5, y + Math.sin(a + 3.4) * r * 0.5], w, { color: ink, ends: [0.35, 0.25] });
      // Full.
      at.add(`${name}${k}_0`, box, (p) => {
        const s = lobes(rx, ry, n, seed);
        p.fill(s, color).tone(s, tint, (x, y) => shade * Math.max(0, (x * 0.5 + y * 0.87) / 46 + 0.12)).line(s, L, { closed: true, color: ink });
        curl(p, -10, -6, 15, 2.6, F + 0.6);
        curl(p, 17, 9, 10, 3.2, F);
      }, 0.85);
      // Thinner line, a bite out of the middle.
      at.add(`${name}${k}_1`, box, (p) => {
        const s = lobes(rx * 1.02, ry * 1.02, n, seed, 0.26);
        p.fill(s, color).tone(s, tint, (x, y) => shade * 0.9 * Math.max(0, (x * 0.5 + y * 0.87) / 46 + 0.05)).line(s, M, { closed: true, color: ink });
        const hole = lobes(rx * 0.42, ry * 0.4, 4, seed + 2, 0.3).map((v, i) => v + (i % 2 ? -5 : 5));
        hollow(p, hole);
        p.line(hole, F, { closed: true, color: ink });
      }, 0.85);
      // Broken into crescents.
      at.add(`${name}${k}_2`, box, (p) => {
        const s = lobes(rx * 1.04, ry * 1.04, n, seed, 0.3);
        p.fill(s, color, { slip: 0 }).line(s, 3.6, { closed: true, color: ink });
        const hole = lobes(rx * 0.76, ry * 0.76, 5, seed + 2, 0.24).map((v, i) => v + (i % 2 ? 3 : -4));
        hollow(p, hole);
        p.line(hole, F, { closed: true, color: ink });
        for (const a of [0.7 + k, 2.9 + k, 4.8 + k * 1.3]) hollow(p, wedge(a, 0.3, 80));
      }, 0.85);
      // Only a few curls of line.
      at.add(`${name}${k}_3`, box, (p) => {
        for (let i = 0; i < 4; i++) {
          const a = i * 1.6 + k;
          p.line(arc(Math.cos(a) * rx * 0.72, Math.sin(a) * ry * 0.72, 14, 12, a - 1.4, a + 1.1, 6), 3, { color: ink, ends: [0.2, 0.2] });
          p.line(arc(Math.cos(a) * rx * 0.72, Math.sin(a) * ry * 0.72, 10, 8, a - 1.1, a + 0.8, 6), 6, { color, ends: [0.2, 0.2] });
        }
      }, 0.85);
    }
  }
  // Breath: a curl of warm air that leaves to the right. Thin line, soft shape, nothing like an explosion.
  const air = mix(PAPER, TURQUOISE, 0.1);
  const line = mix(INK, TURQUOISE, 0.22);
  for (let k = 0; k < 2; k++) {
    const f = k ? -1 : 1;
    const Y = (s: Pts): number[] => (k ? flipY(s) : [...s]);
    const body = [-50, 4, -30, -8, -8, -15, 8, -28, 32, -27, 45, -9, 38, 9, 22, 13, 13, 5, 14, 5, 4, 14, -16, 13, -34, 9];
    at.add(`huff${k}_0`, [-58, -40, 56, 40], (p) => {
      const s = Y(body);
      p.fill(s, air, { slip: 0.6 }).tone(s, toned(air), (_x, y) => 0.36 * Math.max(0, y / 20 + 0.1)).line(s, 4.4, { closed: true, color: line });
      p.line(Y([14, 4, 12, -8, 21, -15, 31, -10, 29, -1, 22, 0]), 3.4, { color: line, ends: [0.7, 0.3] });
    });
    at.add(`huff${k}_1`, [-58, -40, 56, 40], (p) => {
      const s = Y([-34, 2, -14, -9, 6, -27, 32, -28, 46, -10, 39, 8, 24, 12, 24, 12, 33, 0, 29, -13, 14, -14, 0, 2, -14, 8]);
      p.fill(s, air, { slip: 0.6 }).line(s, 4, { closed: true, color: line });
      p.line(Y([-48, 12, -32, 10, -20, 13]), 3.4, { color: line, ends: [0.2, 0.3] });
    });
    at.add(`huff${k}_2`, [-58, -40, 56, 40], (p) => {
      p.line(Y([-12, 0, 6, -20, 28, -24, 41, -8, 32, 6, 21, 1, 24, -8]), 6.5, { color: line, ends: [0.3, 0.35] });
      p.line(Y([-12, 0, 6, -20, 28, -24, 41, -8, 32, 6, 21, 1, 24, -8]), 2.6, { color: air, ends: [0.2, 0.2] });
      p.line(Y([-40, 10, -26, 7, -12, 11]), 3.2, { color: line, ends: [0.2, 0.2] });
    });
    at.add(`huff${k}_3`, [-58, -40, 56, 40], (p) => {
      p.line(Y([12, -22, 30, -22, 39, -8, 32, 4]), 3.8, { color: line, ends: [0.2, 0.2] });
      p.line(Y([-22, 8, -10, 5, 2, 9 * f]), 2.8, { color: line, ends: [0.2, 0.2] });
    });
  }
}

function hollow(p: Painter, s: Pts): void {
  p.g.save();
  p.g.globalCompositeOperation = 'destination-out';
  p.blot(s);
  p.g.restore();
}
function wedge(a: number, half: number, r: number): number[] {
  return poly(0, 0, Math.cos(a - half) * r, Math.sin(a - half) * r, Math.cos(a + half) * r, Math.sin(a + half) * r);
}
function flipY(p: Pts): number[] {
  // Backwards as well, so that the line still runs clockwise.
  const out: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i]!, -p[i + 1]!);
  return out;
}

// ----------------------------------------------------------------------------------------------------------------- small

function small(at: PicAtlas<string>): void {
  // Round end leads, to the right.
  at.add('drop', [-34, -18, 22, 18], (p) => {
    const s = [-29, 0, -29, 0, -10, -7.5, 4, -11, 14, -7, 16.5, 0, 14, 7, 4, 11, -10, 7.5];
    p.solid(s, DROP, 4.6, { shade: 0.3, slip: 0.5 }).line([4, -5.5, 9, -4, 11, 0], 2.8, { color: PAPER, ends: [0.5, 0.4] });
  });
  at.add('splat', [-30, -16, 30, 8], (p) => {
    p.solid([-22, 2, -14, -3, -16, -11, -16, -11, -6, -5, 0, -13, 0, -13, 5, -5, 15, -10, 15, -10, 14, -3, 23, 2, 10, 5, -10, 5], DROP, 3.8, { shade: 0, slip: 0.3 });
  });
  const five = starPts(5, 24, 11);
  at.add('star', [-32, -32, 32, 32], (p) => void p.solid(five, SUNFLOWER, 5.5, { shade: 0.5, slip: 0.6 }).line([-6, -9, -1, -15], 3, { color: PAPER, ends: [0.4, 0.4] }));
  at.add('starp', [-32, -32, 32, 32], (p) => void p.solid(five, PAPER, 5.5, { shade: 0.4, slip: 0.6 }));
  // A glint: four long points.
  const glint = (r: number, w: number): number[] => {
    const s: number[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const l = i % 2 ? r * 0.72 : r;
      s.push(Math.sin(a) * l, -Math.cos(a) * l, Math.sin(a) * l, -Math.cos(a) * l, Math.sin(a + Math.PI / 4) * w, -Math.cos(a + Math.PI / 4) * w);
    }
    return s;
  };
  at.add('glint', [-42, -48, 42, 48], (p) => void p.solid(glint(40, 8.5), PAPER, 5.5, { shade: 0, slip: 0 }));
  at.add('glinty', [-42, -48, 42, 48], (p) => void p.solid(glint(40, 8.5), SUNFLOWER, 5.5, { shade: 0, slip: 0 }));
  // Notes, for whoever makes music.
  const rod = (p: Painter, s: number[], w: number): void => void p.line(s, w + 6, { ends: [1, 1] }).line(s, w, { ends: [1, 1], color: PAPER });
  at.add('note0', [-32, -46, 34, 36], (p) => {
    rod(p, [6, 16, 6, -34], 4.6);
    rod(p, [6, -33, 14, -20, 24, -14, 22, -2], 4.6);
    p.solid(ell(-6, 18, 14, 10.5, -0.35), PAPER, 5.5, { shade: 0.4, slip: 0.4 });
  });
  at.add('note1', [-46, -46, 44, 36], (p) => {
    rod(p, [-14, 18, -14, -28], 4.6);
    rod(p, [28, 12, 28, -36], 4.6);
    p.solid([-17, -38, -17, -38, 31, -46, 31, -46, 31, -30, 31, -30, -17, -22, -17, -22], SUNFLOWER, 5, { shade: 0.3, slip: 0.4 });
    p.solid(ell(-24, 20, 12.5, 9.5, -0.35), PAPER, 5.5, { shade: 0.4, slip: 0.4 }).solid(ell(18, 14, 12.5, 9.5, -0.35), PAPER, 5.5, { shade: 0.4, slip: 0.4 });
  });
  // A wave of a loud voice; it runs to the right.
  for (const [name, color] of [['wave0', PAPER], ['wave1', SUNFLOWER]] as const) {
    at.add(name, [-44, -96, 34, 96], (p) => {
      const arc = Array.from({ length: 9 }, (_, i) => -1.08 + (2.16 * i) / 8).flatMap((a) => [-64 + 82 * Math.cos(a), 82 * Math.sin(a)]);
      p.line(arc, 23, { ends: [0.35, 0.35] }).line(arc, 12.5, { ends: [0.3, 0.3], color });
    });
  }
  // Somebody sleeps.
  at.add('zed', [-34, -36, 36, 34], (p) => {
    const z = [-20, -20, -20, -20, 20, -22, 20, -22, -18, 20, -18, 20, 22, 18, 22, 18];
    p.line(z, 17, { ends: [1, 1] }).line(z, 9.5, { ends: [1, 1], color: PAPER });
  });
  // The shape of a clean pop, and of a hit.
  at.add('bang', [-96, -92, 96, 92], (p) => {
    const s = starPts(11, 82, 50, 0.1, 0.16, 5);
    p.solid(s, PAPER, 7.5, { shade: 0 });
    p.fill(starPts(11, 56, 35, 0.1, 0.16, 5), SUNFLOWER, { under: null, slip: 0.4 });
  });
  at.add('bang2', [-96, -92, 96, 92], (p) => {
    const s = starPts(11, 84, 56, 0.3, 0.18, 8);
    p.solid(s, PAPER, 6, { shade: 0 });
    hollow(p, starPts(11, 58, 40, 0.3, 0.18, 8));
    p.line(starPts(11, 58, 40, 0.3, 0.18, 8), 4.4, { closed: true });
  });
  at.add('rivet', [-20, -18, 20, 22], (p) => {
    p.solid(rrect(-5, 0, 10, 15, 3), mix(PAPER, INK, 0.3), 4.2, { shade: 0.5, slip: 0.4 });
    p.solid([-13, 3, -13, 3, -12, -7, 0, -12.5, 12, -7, 13, 3, 13, 3], PAPER, 4.6, { shade: 0.6, slip: 0.4 });
  });
  at.add('ping', [-34, -34, 34, 34], (p) => void p.solid(starPts(7, 29, 11, 0, 0.2, 4), PAPER, 4.6, { shade: 0, slip: 0 }));
  // Shadow on the ground: dots of ink, as under the bus.
  at.add('shadow', [-64, -14, 64, 14], (p) => void p.tone(ell(0, 0, 58, 10.5), INK, (x) => 0.5 - 0.2 * Math.abs(x) / 58, { slip: 0, pitch: 6.4 }));
}

// ----------------------------------------------------------------------------------------------------------------- props

function props(at: PicAtlas<string>): void {
  at.add('cap', [-62, -36, 60, 34], (p) => {
    const crown = [-40, 12, -44, -2, -30, -20, -4, -27, 24, -22, 40, -6, 42, 12, 42, 12, 0, 17];
    const color = mix(TURQUOISE, INK, 0.28);
    p.fill(crown, color).tone(crown, toned(color), (x, y) => 0.7 * Math.max(0, (x * 0.4 + y) / 34));
    const pale = mix(TURQUOISE, PAPER, 0.4);
    for (const d of [-22, 0, 22]) p.line([d - 6, -20, d, 0, d + 2, 13], 1.8, { color: pale, ends: [1, 1] });
    for (const d of [-9, 3]) p.line([-38, d + 2, 0, d + 3, 39, d], 1.8, { color: pale, ends: [1, 1] });
    p.line(crown, L, { closed: true }).solid([-30, 13, -30, 13, -46, 11, -57, 18, -50, 25, -26, 23, -2, 18, -2, 18], color, M + 0.6, { shade: 0.6 });
    p.solid(ell(-2, -27, 6, 3.4), color, F + 1, { shade: 0 });
  });
  at.add('strawhat', [-72, -42, 72, 36], (p) => {
    p.solid([-64, 14, -36, 7, 0, 5, 36, 7, 64, 14, 58, 25, 28, 24, 0, 28, -30, 24, -58, 25], STRAW, L, { shade: 0.75 });
    const crown = [-34, 14, -34, 14, -31, -14, -21, -31, 0, -34, 21, -31, 31, -14, 34, 14, 34, 14, 0, 19];
    p.solid(crown, STRAW, L, { shade: 0.6 });
    p.fill([-33, 13, -33, 13, -31.5, -4, -31.5, -4, 0, 0, 31.5, -4, 31.5, -4, 33, 13, 33, 13, 0, 18], TOMATO, { under: null, slip: 0.3 });
    p.line([-31, -4, 0, 1, 31, -4], F, { ends: [1, 1] });
    p.line([-18, -20, -8, -25, 6, -26], F, { color: PAPER, ends: [0.3, 0.3] });
  });
  at.add('shoe', [-52, -32, 54, 32], (p) => {
    const brown = mix(TOMATO, INK, 0.46);
    p.solid([-38, 17, -40, -6, -36, -23, -36, -23, -20, -22, -10, -23, -10, -23, 2, -9, 24, -5, 42, 3, 45, 17, 45, 17], brown, L, { shade: 0.6 });
    p.solid(poly(-40, 15, 46, 15, 46, 23, -14, 23, -15, 20, -18, 20, -19, 24, -40, 24), INK, 3, { shade: 0, slip: 0 });
    p.fill(ell(-23, -20, 11, 3.6), INK, { under: null, slip: 0 });
    for (const x of [0, 9]) p.line([x - 4, -13 + x * 0.35, x + 3, -3 + x * 0.3], F, { color: PAPER, ends: [0.7, 0.7] });
    p.line([24, 1, 33, 3, 37, 8], F + 0.4, { color: PINK, ends: [0.4, 0.3] });
  });
  at.add('heel', [-50, -38, 50, 32], (p) => {
    p.solid([-38, -26, -38, -26, -24, -20, -8, 0, 12, 11, 34, 13, 42, 20, 40, 25, 14, 25, -4, 20, -20, 6, -27, 0, -30, 25, -30, 25, -37, 25, -37, 25, -40, 0, -43, -14], TOMATO, L, { shade: 0.6 });
    p.line([-24, -14, -10, 5, 8, 15, 26, 17], F, { color: PINK, ends: [0.3, 0.3] });
    p.solid(ell(22, 9, 6, 4.4), SUNFLOWER, F, { shade: 0 });
  });
  at.add('bag', [-54, -58, 54, 42], (p) => {
    p.line([-20, -14, -18, -42, 0, -50, 18, -42, 20, -14], L + 5, { ends: [1, 1] }).line([-20, -14, -18, -42, 0, -50, 18, -42, 20, -14], L - 1.6, { color: PINK, ends: [1, 1] });
    const s = [-34, -20, -34, -20, 0, -22, 34, -20, 34, -20, 44, 14, 38, 31, 38, 31, 0, 34, -38, 31, -38, 31, -44, 14];
    p.solid(s, PINK, L, { shade: 0.7 });
    p.line([-38, 0, 0, 6, 38, 0], M, { ends: [1, 1] }).solid(ell(0, 5, 8.5), SUNFLOWER, F + 1, { shade: 0.3 });
    p.line([-30, -11, -20, -13], F, { color: PAPER, ends: [0.3, 0.3] });
  });
  at.add('simit', [-44, -44, 44, 44], (p) => {
    const crust = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.12);
    p.solid(ell(0, 0, 35), crust, L, { shade: 0.8 });
    // Two strands twisted.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.line([Math.cos(a) * 15, Math.sin(a) * 15, Math.cos(a + 0.24) * 24, Math.sin(a + 0.24) * 24, Math.cos(a + 0.66) * 33, Math.sin(a + 0.66) * 33], F, { ends: [0.8, 0.4] });
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 24 + 7 * noise1(i * 1.7, 3);
      p.line([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r + 3.4 * Math.cos(i * 1.9), Math.sin(a) * r + 3.4 * Math.sin(i * 1.9)], 3, { color: STRAW, ends: [0.8, 0.8] });
    }
    hollow(p, ell(0, 0, 13));
    p.line(ell(0, 0, 13), M, { closed: true, press: 0.1 });
  });
  at.add('melon', [-62, -60, 62, 54], (p) => {
    const rind = mix(TURQUOISE, INK, 0.3);
    const s = ell(0, 0, 51, 45);
    p.solid(s, rind, L, { shade: 0.75 });
    inside(p, () => p.g.ellipse(0, 0, 48, 42, 0, 0, Math.PI * 2), () => {
      const pale = mix(TURQUOISE, PAPER, 0.35);
      for (const k of [-0.82, -0.3, 0.3, 0.82]) p.line([k * 14, -44, k * 48, -14, k * 44, 14, k * 12, 44], 6.5 - 2 * Math.abs(k), { color: pale, uneven: 0.6, ends: [0.3, 0.3] });
    });
    p.line([0, -42, -2, -50, 8, -55], M, { ends: [1, 0.6] }).line(arc(0, 0, 40, 34, 3.5, 4.3, 5), 4, { color: PAPER, ends: [0.3, 0.3] });
  });
  // Half a melon, broken on landing. Rests on its rind.
  at.add('slice', [-56, -30, 56, 46], (p) => {
    p.solid([-47, -14, -47, -14, -38, 16, -14, 35, 14, 35, 38, 16, 47, -14, 47, -14, 28, -10, 14, -18, 0, -9, -16, -17, -30, -9], mix(TURQUOISE, INK, 0.3), L, { shade: 0.6 });
    const red = [-39, -13, -39, -13, -31, 11, -11, 26, 11, 26, 31, 11, 39, -13, 39, -13, 28, -9, 14, -17, 0, -8, -16, -16, -30, -8];
    p.fill(red, TOMATO, { slip: 0.4 }).tone(red, toned(TOMATO), (_x, y) => 0.5 * Math.max(0, y / 26));
    p.line([-38, -4, -31, 11, -11, 26, 11, 26, 31, 11, 38, -4], F, { color: PAPER, ends: [0.6, 0.6] });
    for (const [x, y] of [[-20, 2], [-7, 11], [6, 1], [19, 6], [4, 18]] as const) p.blot(ell(x, y, 2.5, 4, x * 0.02));
  });
  at.add('suitcase', [-78, -68, 80, 56], (p) => {
    p.line([-20, -40, -17, -56, 17, -56, 20, -40], L + 5, { ends: [1, 1] }).line([-20, -40, -17, -56, 17, -56, 20, -40], L - 2, { color: LEATHER, ends: [1, 1] });
    const s = rrect(-67, -42, 134, 86, 13);
    p.solid(s, TURQUOISE, L + 0.8, { shade: 0.7 });
    for (const x of [-42, 42]) {
      p.fill(poly(x - 7, -39, x + 7, -39, x + 7, 41, x - 7, 41), SUNFLOWER, { slip: 0.4 });
      p.line([x - 7, -40, x - 7, 42], F, { ends: [1, 1] }).line([x + 7, -40, x + 7, 42], F, { ends: [1, 1] });
    }
    p.solid(rrect(-18, -14, 34, 24, 4), PAPER, F + 1, { shade: 0 }).line([-11, -5, 9, -6], 2.4).line([-11, 3, 3, 2], 2.4);
    p.line([-58, -30, -54, -34], F, { color: PAPER, ends: [0.4, 0.4] });
  });
  at.add('hubcap', [-46, -46, 46, 46], (p) => {
    p.solid(ell(0, 0, 37), PAPER, L, { shade: 0.75 }).line(ell(0, 0, 28), F, { closed: true, press: 0 });
    p.fill(starPts(5, 24, 10), TOMATO, { under: null, slip: 0.4 }).solid(ell(0, 0, 7), SUNFLOWER, F + 0.6, { shade: 0 });
  });
  at.add('seat', [-62, -72, 64, 66], (p) => {
    const plush = mix(TOMATO, INK, 0.34);
    p.line([-30, 34, -34, 60], 10, { ends: [1, 1] }).line([34, 36, 38, 60], 10, { ends: [1, 1] });
    p.solid([-44, 30, -53, -36, -44, -62, -20, -65, -11, -42, -6, 6, -6, 30], plush, L, { shade: 0.65 });
    p.solid([-46, 14, -10, 8, 34, 7, 52, 18, 48, 38, 20, 42, -30, 42, -47, 34], plush, L, { shade: 0.65 });
    p.line([-42, -36, -37, -50, -27, -54], F + 0.6, { color: PINK, ends: [0.3, 0.3] }).line([-26, 18, 6, 14, 30, 15], F + 0.6, { color: PINK, ends: [0.3, 0.3] });
    // Stuffing.
    p.solid(lobes(11, 9, 5, 9).map((v, i) => v + (i % 2 ? -22 : -14)), PAPER, F, { shade: 0.3 });
  });
  at.add('spring', [-34, -48, 34, 48], (p) => {
    const z = [-20, -36, 20, -30, -20, -21, 20, -12, -20, -3, 20, 6, -20, 15, 20, 24, -20, 32];
    p.line(z, 12.5, { ends: [1, 1], uneven: 0.05 }).line(z, 5.2, { ends: [1, 1], uneven: 0.05, color: PAPER });
  });
}

// ----------------------------------------------------------------------------------------------------------------- paper

function scraps(at: PicAtlas<string>): void {
  const shapes: Pts[] = [
    poly(-20, -12, -6, -17, 3, -13, 18, -16, 22, 3, 15, 13, 4, 10, -9, 16, -19, 9, -16, -1),
    poly(-13, -20, 4, -17, 14, -21, 13, -6, 18, 6, 8, 18, -4, 13, -16, 17, -12, 2, -19, -8),
    poly(-24, -6, -8, -10, 8, -6, 24, -9, 21, 6, 6, 9, -8, 6, -22, 10),
  ];
  const inks = [TOMATO, TURQUOISE, PINK, PAPER, SUNFLOWER, mix(TOMATO, INK, 0.3)];
  // Torn poster: colour in the middle, a white tear all round it.
  for (let i = 0; i < PAPER_BITS; i++) {
    at.add(`torn${i}`, [-32, -30, 32, 30], (p) => {
      const s = shapes[i % 3]!;
      p.solid(s, PAPER, 4, { shade: 0, slip: 0 });
      const t = s.map((v, k) => v * 0.7 + (k % 2 ? 1.5 : 1));
      p.fill(t, inks[i]!, { under: null, slip: 0 }).tone(t, toned(inks[i]!), (_x, y) => 0.5 * Math.max(0, y / 14));
    });
  }
  const gay = [TOMATO, TURQUOISE, PINK, SUNFLOWER, PAPER, TOMATO];
  for (let i = 0; i < CONFETTI; i++) {
    at.add(`conf${i}`, [-20, -20, 20, 20], (p) => {
      const s = [poly(-12, -8, 11, -10, 13, 8, -10, 10), ell(0, 0, 11, 11), poly(-12, 9, 0, -12, 13, 8), rrect(-15, -5, 30, 10, 2)][i % 4]!;
      p.solid(s, gay[i]!, 4, { shade: 0.4, slip: 0.5 });
    });
  }
  for (const [i, c] of [TOMATO, TURQUOISE].entries()) {
    at.add(`tassel${i}`, [-20, -34, 20, 38], (p) => {
      p.line([0, -29, 0, -16], 4, { ends: [1, 1] });
      p.solid([-8, -6, -8, -6, -13, 30, -13, 30, -6, 27, 0, 32, 6, 27, 13, 30, 13, 30, 8, -6, 8, -6], c, M, { shade: 0.5 });
      p.line([-4, 4, -5, 23], 2.4, { ends: [0.6, 0.4] }).line([4, 4, 5, 23], 2.4, { ends: [0.6, 0.4] });
      p.solid(ell(0, -11, 8.5, 7.5), i ? SUNFLOWER : PINK, F + 1, { shade: 0.3 });
    });
  }
}

// --------------------------------------------------------------------------------------------------------------- words

/** One painted word with its backing. Returns the size of the word. */
function word(at: PicAtlas<string>, text: string, { color, size, plate }: WordStyle, w: number): [number, number] {
  const cap = size * 0.75;
  const k = size / 130;
  const [px, py] = plate === 'none' ? [34, 32] : plate === 'brush' ? [80, 48] : plate === 'tin' ? [86, 74] : [150, 118];
  const hw = w / 2 + px * k;
  const hh = cap / 2 + py * k;
  const m = 14;
  // Large and full of dots: in steps, so that the loading picture does not stand still meanwhile.
  const steps: ((p: Painter) => void)[] = [];
  const spikes = (k: number): number[] => {
    const s: number[] = [];
    const n = 20;
    for (let i = 0; i < n * 2; i++) {
      const a = ((i + 0.3 * noise1(i * 1.9, 6)) / (n * 2)) * Math.PI * 2;
      const r = (i % 2 ? 0.7 : 0.94 + 0.07 * noise1(i * 1.3, 9)) * k;
      // Fuller than an ellipse, so that the word fits.
      const c = Math.cos(a);
      const s_ = Math.sin(a);
      const e = 1 / Math.pow(Math.pow(Math.abs(c), 2.5) + Math.pow(Math.abs(s_), 2.5), 1 / 2.5);
      s.push(c * r * e * hw, s_ * r * e * hh, c * r * e * hw, s_ * r * e * hh);
    }
    return s;
  };
  if (plate === 'star') steps.push(
    (p) => void p.solid(spikes(1), TOMATO, 10, { shade: 0.3 }), (p) => void p.fill(spikes(0.87), PAPER, { under: null, slip: 0.4 }), (p) => void p.solid(spikes(0.83), SUNFLOWER, 4, { shade: 0.55, slip: 0.4 }),
  );
  steps.push((p) => {
    if (plate === 'brush') {
      // Three strokes of a wide brush.
      for (const [y, x0, x1, t] of [[-0.42, -0.84, 0.72, 0.4], [0.02, -0.92, 0.92, 0.46], [0.46, -0.74, 0.87, 0.4]] as const) {
        const c = [x0 * hw, y * hh + 7, 0, y * hh - 3, x1 * hw, y * hh - 6];
        p.line(c, t * hh * 2 * 1.02 + 10, { ends: [0.5, 0.35], uneven: 0.16 });
      }
      for (const [y, x0, x1, t] of [[-0.42, -0.835, 0.715, 0.4], [0.02, -0.915, 0.915, 0.46], [0.46, -0.735, 0.865, 0.4]] as const) {
        p.line([x0 * hw, y * hh + 7, 0, y * hh - 3, x1 * hw, y * hh - 6], t * hh * 2 * 1.02 - 4, { color: TOMATO, ends: [0.46, 0.3], uneven: 0.16 });
      }
    } else if (plate === 'tin') {
      // A tin of sardines with its lid rolled back.
      p.solid(rrect(-hw + 4, -hh + 26, hw * 2 - 8, hh * 2 - 30, 46), mix(PAPER, INK, 0.16), 9, { shade: 0.7 });
      p.solid(rrect(-hw + 20, -hh + 40, hw * 2 - 40, hh * 2 - 60, 34), TURQUOISE, 5.5, { shade: 0.5, slip: 0.5 });
      const y = -hh + 24;
      p.solid(rrect(-hw + 40, y - 20, hw * 2 - 80, 38, 18), PAPER, 7.5, { shade: 0.6 });
      p.line([-hw + 62, y - 7, 0, y - 9, hw - 90, y - 7], 4, { color: mix(PAPER, INK, 0.3), ends: [0.3, 0.3] });
      p.line([hw - 70, y + 6, hw - 62, y - 1, hw - 70, y - 7, hw - 78, y - 1, hw - 71, y + 3], 3.6);
    }
    // Without a backing it needs a white edge, to stand before anything.
    if (plate === 'none') {
      const g = p.g;
      g.save();
      g.font = `400 ${size}px "Tabela Display"`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.strokeStyle = css(PAPER);
      g.lineWidth = size * 0.34;
      g.strokeText(text, size * 0.03, cap / 2 + size * 0.03);
      g.restore();
    }
    const y = cap / 2 + (plate === 'tin' ? 14 * k : 0);
    p.text(text, 0, y, size, color, { outline: Math.max(5, size * 0.062), shadow: size * 0.07, slip: 0.4 });
  }, (p) => {
    const y = cap / 2 + (plate === 'tin' ? 14 * k : 0);
    // Halftone in the lower part of the letters: painted aside, because it may only cover the letters.
    const box = [-hw, y - cap - 8, hw * 2, cap + 30] as const;
    const aside = sheet(box[2], box[3], p.scale, -box[0], -box[1]);
    aside.p.text(text, 0, y, size, color, { slip: 0.4 });
    aside.p.g.globalCompositeOperation = 'source-atop';
    aside.p.tone(poly(-hw, y - cap - 8, hw, y - cap - 8, hw, y + 22, -hw, y + 22), toned(color), (_x, yy) => 0.62 * Math.max(0, (yy - y + cap * 0.62) / cap));
    p.g.drawImage(aside.canvas, box[0], box[1], aside.canvas.width / p.scale, aside.canvas.height / p.scale);
  }, (p) => void p.flecks(-hw, -hh, hw * 2, hh * 2, 0.35));
  at.add(`w:${text}`, [-hw - m, -hh - m, hw + m, hh + m], steps, 0.78);
  return [w, cap];
}
