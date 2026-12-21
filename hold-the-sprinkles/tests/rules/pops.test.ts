// The caps on a popping-candy chain's effects (src/render/pops.ts): the
// feedback table's "sparks are capped", with limits that merge rather than drop
// (JUICE-015), at any frame rate, and the blast square the renderer reads its
// blown-off pieces from.

import { describe, expect, it } from 'vitest';
import { WORLD_GEN } from '../../src/content/zones.ts';
import { BLAST_FLIGHT, BURST_CAP, BURST_LIFE, FLYER_CAP, SPARK_CAP, SPARK_LIFE, SPARK_LIFE_JITTER } from '../../src/render/fx.ts';
import { BLAST_RATE, BURST_RATE, RateCap, SPARKS_PER_POP, SPARK_RATE, blastAzimuth, capsHold, inBlast, type Planned } from '../../src/render/pops.ts';
import { GU, GU_SHIFT } from '../../src/sim/geom.ts';

const cellAt = (i: number, j: number): number => (j << GU_SHIFT) | (((i % GU) + GU) % GU);

/**
 * Feed a chain of `pops` pieces through a cap at a frame rate, a few pieces a
 * frame as the rings go off, and count what is alive at once (each effect
 * lives `life` seconds) and what the drawn effects stand for.
 */
function drive(rate: number, perPop: number, life: number, dt: number, pops: number, perFrame: number) {
  const cap = new RateCap(rate);
  const alive: number[] = [];
  const out: Planned[] = [];
  let most = 0;
  let drawn = 0;
  let standsFor = 0;
  let maxScale = 0;
  let t = 0;
  let left = pops;
  for (let frame = 0; frame < 100_000 && (left > 0 || cap.waiting > 0); frame++) {
    t += dt;
    const now = Math.min(left, perFrame);
    const cells: number[] = [];
    for (let k = 0; k < now; k++) cells.push(cellAt(left - k, 500));
    left -= now;
    cap.add(cells, perPop);
    cap.take(dt, out);
    for (const p of out) {
      alive.push(t + life);
      drawn++;
      standsFor += p.scale * p.scale;
      maxScale = Math.max(maxScale, p.scale);
    }
    while (alive.length > 0 && alive[0] <= t) alive.shift();
    alive.sort((a, b) => a - b);
    most = Math.max(most, alive.length);
  }
  return { most, drawn, standsFor, maxScale, waiting: cap.waiting };
}

describe('popping candy effects', () => {
  it('cannot overflow the spark and burst pools at any frame rate', () => {
    expect(capsHold()).toBe(true);
    // the worst a pool can hold: a tenth of a second banked, plus one, plus the longest life of what follows
    expect(SPARK_RATE * (0.1 + SPARK_LIFE * SPARK_LIFE_JITTER) + 1).toBeLessThanOrEqual(SPARK_CAP);
    expect(BURST_RATE * (0.1 + BURST_LIFE) + 1).toBeLessThanOrEqual(BURST_CAP);
    // pieces blown off keep a quarter of their pool free (fx.ts: a pool of their own, so they never write over plucks, pours, pulls, skitters, leaps or a gust's pieces)
    expect(BLAST_RATE * (0.1 + BLAST_FLIGHT) + 1).toBeLessThanOrEqual(0.75 * FLYER_CAP);
    // and played out: a long chain (every piece of a 4,000-piece vein, 40 a frame) at 240, 60, 30 and 8 frames a second
    for (const dt of [1 / 240, 1 / 60, 1 / 30, 1 / 8]) {
      const s = drive(SPARK_RATE, SPARKS_PER_POP, SPARK_LIFE * SPARK_LIFE_JITTER, dt, 4000, 40);
      expect(s.most, `sparks alive at ${(1 / dt).toFixed(0)} fps`).toBeLessThanOrEqual(SPARK_CAP);
      const b = drive(BURST_RATE, 1, BURST_LIFE, dt, 4000, 40);
      expect(b.most, `bursts alive at ${(1 / dt).toFixed(0)} fps`).toBeLessThanOrEqual(BURST_CAP);
    }
  });

  it('merges what is over the cap into fewer, larger sparks rather than dropping it', () => {
    for (const dt of [1 / 240, 1 / 60, 1 / 8]) {
      const s = drive(SPARK_RATE, SPARKS_PER_POP, SPARK_LIFE, dt, 4000, 40);
      // everything that waited is drawn in the end, and the drawn sparks stand for all 12,000 wanted
      expect(s.waiting).toBe(0);
      expect(s.standsFor).toBeCloseTo(4000 * SPARKS_PER_POP, 6);
      expect(s.drawn).toBeLessThan(4000 * SPARKS_PER_POP);
      expect(s.maxScale).toBeGreaterThan(1);
    }
    // under the cap nothing is merged: one spark for each one wanted, at its own size
    const calm = drive(SPARK_RATE, SPARKS_PER_POP, SPARK_LIFE, 1 / 60, 20, 1);
    expect(calm.drawn).toBe(20 * SPARKS_PER_POP);
    expect(calm.maxScale).toBe(1);
  });

  it('keeps the latest cells of a long wait and still counts the older ones', () => {
    const cap = new RateCap(SPARK_RATE);
    const cells = Array.from({ length: 200 }, (_, k) => cellAt(k, 300));
    cap.add(cells, 1);
    expect(cap.waiting).toBe(200);
    const out: Planned[] = [];
    cap.take(1, out);
    // a tenth of a second banked, at most, however long the frame was
    expect(out.length).toBe(Math.floor(SPARK_RATE * 0.1 + 1));
    expect(out.every((p) => cells.indexOf(p.cell) >= 200 - 64)).toBe(true);
    expect(out.reduce((a, p) => a + p.scale * p.scale, 0)).toBeCloseTo(200, 6);
    expect(cap.waiting).toBe(0);
    cap.reset();
    cap.take(1 / 60, out);
    expect(out.length).toBe(0);
  });

  it('reads the blast square around a pop, around the donut too, and its direction along the glaze', () => {
    const b = WORLD_GEN.candyBlastCells;
    const pop = cellAt(0, 500);
    expect(inBlast(pop, pop)).toBe(true);
    expect(inBlast(pop, cellAt(b, 500 + b))).toBe(true);
    expect(inBlast(pop, cellAt(-b, 500 - b))).toBe(true);
    expect(inBlast(pop, cellAt(b + 1, 500))).toBe(false);
    expect(inBlast(pop, cellAt(0, 500 + b + 1))).toBe(false);
    // the u seam: the cell just before u = 0 is a neighbour
    expect(inBlast(pop, cellAt(GU - 1, 500))).toBe(true);
    expect(blastAzimuth(pop, pop)).toBe(0);
    expect(blastAzimuth(pop, cellAt(1, 500))).toBeCloseTo(0, 9);
    expect(blastAzimuth(pop, cellAt(0, 501))).toBeCloseTo(Math.PI / 2, 9);
    expect(Math.abs(blastAzimuth(pop, cellAt(GU - 1, 500)))).toBeCloseTo(Math.PI, 9);
    expect(blastAzimuth(pop, cellAt(0, 499))).toBeCloseTo(-Math.PI / 2, 9);
  });
});
