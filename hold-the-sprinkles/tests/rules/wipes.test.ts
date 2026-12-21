// The tiles' wipes at late-game rates (job M6-16b, VER-045): "tiles finished close together within a frame are one
// wipe" across at most six tiles each way (FEEDBACK_CAPS.wipeSpan), in eight sheens at once (FEEDBACK_CAPS.sheens).
// What finishes past the slots joins a wipe it fits with within those six, or waits a frame or a few for a slot:
// every finished tile in range is lit once, none is dropped, and no wipe lights ground more than six tiles across.

import { describe, expect, it } from 'vitest';
import { FEEDBACK_CAPS } from '../../src/content/feedback.ts';
import { SHEEN_ZONE, Sheens } from '../../src/render/sheen.ts';
import { DU, DV, TILES, TU, TU_SHIFT, V_MAX, surfDist } from '../../src/sim/geom.ts';

const mid = (t: number): [number, number] => [((t & (TU - 1)) * 8 + 4) * DU, -V_MAX + ((t >> TU_SHIFT) * 8 + 4) * DV];

/** The tiles within `r` metres of (u, v), in a shuffled order that is the same every run. */
function near(u: number, v: number, r: number): number[] {
  const out: number[] = [];
  for (let t = 0; t < TILES; t++) {
    const [tu, tv] = mid(t);
    if (surfDist(u, v, tu, tv) <= r) out.push(t);
  }
  let seed = 12345;
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface Most {
  span: number;
  slots: number;
  waiting: number;
  /** Frames played after the last tile came, until none waited. */
  after: number;
  fed: number;
}

/**
 * Feed `perSec` tiles a second for `secs` seconds at 30 frames a second, then play on until none waits; the most of
 * each figure in a frame.
 */
function feed(sh: Sheens, tiles: readonly number[], perSec: number, secs: number, u: number, v: number, zones: ArrayLike<number>): Most {
  const most: Most = { span: 0, slots: 0, waiting: 0, after: 0, fed: 0 };
  const frames = Math.round(secs * 30);
  let owed = 0;
  for (let f = 0; f < frames + 3000; f++) {
    if (f < frames) {
      owed += perSec / 30;
      for (; owed >= 1 && most.fed < tiles.length; owed--) sh.tile(tiles[most.fed++]);
    }
    sh.update(1 / 30, u, v, zones);
    const a = sh.active();
    most.span = Math.max(most.span, a.span);
    most.slots = Math.max(most.slots, a.rect + a.zone + a.wave);
    most.waiting = Math.max(most.waiting, a.waiting);
    if (f >= frames) {
      most.after = f - frames + 1;
      if (a.waiting === 0) break;
    }
  }
  return most;
}

describe("the tiles' wipes", () => {
  // where the player stands in the 4h fixture (tools/balance/fixtures.ts)
  const u = 2.639;
  const v = -0.464;
  const zones = new Uint8Array(TILES);

  it('make tiles finished together within six each way one wipe, and split what is wider', () => {
    const t0 = (60 << TU_SHIFT) | 100;
    const [mu, mv] = mid(t0 + (3 << TU_SHIFT) + 3);
    // a block of 6 by 6 finished in one frame: one wipe across all of them
    const sh = new Sheens();
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) sh.tile(t0 + (j << TU_SHIFT) + i);
    sh.update(1 / 30, mu, mv, zones);
    expect(sh.active()).toMatchObject({ rect: 1, span: 6, waiting: 0 });
    expect(sh.fired).toMatchObject({ rect: 36, merged: 35, far: 0 });
    // a row of 13 in one frame: three wipes, none more than six across
    const row = new Sheens();
    for (let i = 0; i < 13; i++) row.tile(t0 + i);
    row.update(1 / 30, mu, mv, zones);
    expect(row.active()).toMatchObject({ rect: 3, span: FEEDBACK_CAPS.wipeSpan, waiting: 0 });
    expect(row.fired).toMatchObject({ rect: 13, merged: 10 });
  });

  it('hold six tiles across and eight sheens with tiles finished at 15 to 240 a second within 36 m: past the slots they join or wait, never dropped', () => {
    const tiles = near(u, v, 36);
    expect(tiles.length).toBeGreaterThan(1000);
    for (const [perSec, secs] of [[15, 4], [30, 2], [60, 2], [240, 1]] as const) {
      const sh = new Sheens();
      const m = feed(sh, tiles, perSec, secs, u, v, zones);
      const what = `${perSec} tiles a second for ${secs} s`;
      expect(m.fed).toBe(perSec * secs);
      expect(m.span, `${what}: a wipe's tiles across`).toBeLessThanOrEqual(FEEDBACK_CAPS.wipeSpan);
      expect(m.slots, `${what}: sheens at once`).toBeLessThanOrEqual(FEEDBACK_CAPS.sheens);
      // every tile lit once, the last of them within a few seconds of the crew stopping
      expect(sh.fired.rect, `${what}: tiles lit`).toBe(m.fed);
      expect(sh.fired.far).toBe(0);
      expect(sh.active().waiting).toBe(0);
      expect(m.after, `${what}: frames the last tiles waited after the crew stopped`).toBeLessThan(90);
      // (above the slots' pace, some waited and some joined)
      if (perSec >= 30) expect(sh.fired.waited, what).toBeGreaterThan(0);
      if (perSec >= 30) expect(sh.fired.merged, what).toBeGreaterThan(0);
    }
  });

  it('let zone wipes take every slot, and tiles finished meanwhile wait for one: nothing dropped', () => {
    // ten zones finished at once (each a band of tiles): the rolls take every slot, two wait for theirs
    const bands = new Uint8Array(TILES);
    for (let t = 0; t < TILES; t++) bands[t] = 1 + ((t >> TU_SHIFT) % 10);
    const sh = new Sheens();
    for (let z = 1; z <= 10; z++) sh.roll(SHEEN_ZONE, z, u, v);
    sh.update(1 / 30, u, v, bands);
    expect(sh.active().zone).toBe(FEEDBACK_CAPS.sheens);
    expect(sh.fired.zone).toBe(FEEDBACK_CAPS.sheens);
    // forty tiles finished while every slot rolls: none can start, and none is lost
    const tiles = near(u, v, 36).slice(0, 40);
    for (const t of tiles) sh.tile(t);
    sh.update(1 / 30, u, v, bands);
    expect(sh.active().waiting).toBe(40);
    expect(sh.fired.rect).toBe(0);
    let span = 0;
    for (let f = 0; f < 600 && (sh.active().waiting > 0 || sh.fired.zone < 10); f++) {
      sh.update(1 / 30, u, v, bands);
      const a = sh.active();
      span = Math.max(span, a.span);
      expect(a.rect + a.zone + a.wave).toBeLessThanOrEqual(FEEDBACK_CAPS.sheens);
    }
    expect(sh.fired.zone).toBe(10);
    expect(sh.fired.rect).toBe(40);
    expect(sh.fired.waited).toBeGreaterThan(0);
    expect(span).toBeLessThanOrEqual(FEEDBACK_CAPS.wipeSpan);
  });
});
