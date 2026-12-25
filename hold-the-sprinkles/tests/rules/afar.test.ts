// The candy drawn far larger than life behind the title and in the cold open's flight (src/render/afar.ts; job M7-30): how large it is at
// which height, and the lattice it lies on. What it looks like is read from the picture by tests/e2e/glaze.spec.ts and afar.spec.ts.

import { describe, expect, it } from 'vitest';
import { PLATES } from '../../src/content/plates.ts';
import { AFAR_COLS, AFAR_FIELD, AFAR_FROM, AFAR_GLSL, AFAR_LEVELS, AFAR_PIXEL, AFAR_ROD, AFAR_SCALE, afarAt, afarTitle, afarUniform, type Afar } from '../../src/render/afar.ts';
import { COLD_OPEN } from '../../src/content/coldopen.ts';
import { coldCamera } from '../../src/render/coldopen.ts';
import { verticalFov } from '../../src/render/renderer.ts';
import { newPose } from '../../src/render/shots.ts';
import { titleCamera } from '../../src/render/titleshot.ts';
import { EYE_HEIGHT, GU, R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';

/** How far along the levels a height is: 0 none, 1 the first all there, and so on. */
function far(height: number, pixel = AFAR_PIXEL): number {
  const a: Afar = { level: 9, turn: 9 };
  afarAt(height, pixel, a);
  expect(a.level).toBeGreaterThanOrEqual(-1);
  expect(a.level).toBeLessThan(AFAR_LEVELS);
  if (a.level >= 0) {
    expect(a.turn).toBeGreaterThan(0);
    expect(a.turn).toBeLessThanOrEqual(1);
  }
  return a.level < 0 ? 0 : a.level + a.turn;
}

/** A rod's length at a level, metres. */
const rod = (level: number): number => 0.09 * AFAR_SCALE * 2 ** (level - (AFAR_LEVELS - 1));

const WINDOWS = [[1280, 800], [1280, 720], [1536, 730], [1920, 950], [1920, 1080], [900, 1000], [800, 500], [600, 900], [2560, 1440]] as const;
const tanOf = (w: number, h: number): number => Math.tan((verticalFov(90, w / h) * Math.PI) / 360);

describe('candy larger than life', () => {
  it('is none where the player stands, in any window, and there the near field is whole', () => {
    for (const pixel of [AFAR_PIXEL / 3, AFAR_PIXEL, AFAR_PIXEL * 2.5]) for (const h of [0, 0.5, 1, EYE_HEIGHT, AFAR_FROM]) expect(far(h, pixel)).toBe(0);
    expect(AFAR_FIELD[0]).toBeGreaterThan(EYE_HEIGHT);
  });

  it('grows with the height, without a jump, to its last size below the flight\'s highest', () => {
    for (const pixel of [AFAR_PIXEL, AFAR_PIXEL * 2]) {
      let last = 0;
      for (let h = 1; h < 600; h *= 1.01) {
        const x = far(h, pixel);
        expect(x).toBeGreaterThanOrEqual(last);
        expect(x - last).toBeLessThan(0.06);
        last = x;
      }
      expect(last).toBe(AFAR_LEVELS);
    }
    // (so that at its highest, where it stays for a while, all of it is of one size)
    for (const [w, h] of WINDOWS) {
      const tanV = tanOf(w, h);
      const q = newPose();
      coldCamera((COLD_OPEN.lift[1] + COLD_OPEN.down[0]) / 2, COLD_OPEN, false, 0, q, { tanV, tanH: (tanV * w) / h });
      const height = Math.hypot(Math.hypot(q.pos[0], q.pos[2]) - R_MAJOR, q.pos[1]) - R_TUBE;
      expect(height).toBeGreaterThan(300);
      expect(far(height, (2 * tanV) / h), `${w} x ${h}`).toBe(AFAR_LEVELS);
    }
  });

  it('keeps about the same size on the screen all the way up', () => {
    // (straight down, where a level is all there and the next has not begun)
    for (let level = 0; level < AFAR_LEVELS; level++) {
      let h = AFAR_FROM;
      while (far(h) < level + 1) h *= 1.001;
      const px = rod(level) / (h * AFAR_PIXEL);
      expect(px, `level ${level}, ${h.toFixed(1)} m up`).toBeGreaterThan(12);
      expect(px, `level ${level}, ${h.toFixed(1)} m up`).toBeLessThan(36);
    }
  });

  it('is on the title one size, at which a rod is some seven to fifteen pixels long in windows of every common shape', () => {
    for (const [w, h] of WINDOWS) {
      const tanV = tanOf(w, h);
      const q = newPose();
      titleCamera(0, true, { tanV, tanH: (tanV * w) / h }, q);
      const away = Math.hypot(q.pos[0], q.pos[1], q.pos[2]);
      const a: Afar = { level: -1, turn: 0 };
      afarTitle(away, (2 * tanV) / h, a);
      expect(a.turn).toBe(1);
      const px = rod(a.level) / (away * (2 * tanV)) * h;
      expect(px, `${w} x ${h}`).toBeGreaterThan(AFAR_ROD - 0.5);
      expect(px, `${w} x ${h}`).toBeLessThan(15);
    }
  });

  it('lies on lattices that close round the ring, four blocks of one level in one of the next', () => {
    expect(AFAR_COLS % 2).toBe(0);
    const [, u, v] = /AFAR_BLOCK = vec2\(([\d.]+), ([\d.]+)\)/.exec(AFAR_GLSL)!;
    expect(Number(u) * AFAR_COLS).toBeCloseTo(GU, 6);
    expect(Number(v)).toBeGreaterThan(Number(u));       // (a cell is wider than it is high on the crest)
    // pieces keep to the four blocks looked at: half a block's room about the middle, less how far they lie off it
    const jitter = Number(/AFAR_JIT = ([\d.]+)/.exec(AFAR_GLSL)![1]);
    const block = Number(u) * 0.2608;
    for (const tp of PLATES.flatMap((p) => p.toppings)) {
      const s = afarUniform(tp);
      const round = s.w < 2;
      expect(((round ? s.x + s.y : Math.max(s.x, s.y)) * AFAR_SCALE) / block, tp.id).toBeLessThan(1 - jitter / 2);
      expect(s.w % 1, `${tp.id}: the share of places filled`).toBeGreaterThan(0.4);
    }
  });
});
