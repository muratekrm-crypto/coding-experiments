// Saves: the mask goes out as 64 region blobs, everything else as a JSON
// header; loading recounts every derived number from the mask and refuses
// anything that would break the counter's invariants.

import { describe, expect, it } from 'vitest';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import {
  REGIONS,
  REGION_BYTES,
  SaveError,
  attachSim,
  encodeRegion,
  hashState,
  makeHeader,
  neutralInput,
  refreshDerived,
  restoreState,
  step,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, newSim, worldFor } from './helpers.ts';

interface Snapshot {
  header: SaveHeader;
  json: string;
  regions: Uint8Array[];
  tileDone: Uint8Array;
}

function snapshot(sim: Sim): Snapshot {
  const regions: Uint8Array[] = [];
  for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(sim.world, sim.s, r));
  const json = JSON.stringify(makeHeader(sim.s));
  return { header: JSON.parse(json) as SaveHeader, json, regions, tileDone: sim.s.tileDone.slice() };
}

function load(snap: Snapshot): Sim {
  const sim = attachSim(worldFor(), restoreState(worldFor(), JSON.parse(snap.json) as SaveHeader, snap.regions, snap.tileDone));
  refreshDerived(sim);
  return sim;
}

/** A short session: pluck a pouchful, walk a little, keep plucking. */
function play(sim: Sim, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    if (i % 200 < 30) inp.mf = 1;
    step(sim, inp);
    sim.ev.length = 0;
  }
}

function expectRefused(fn: () => unknown, reason: string): void {
  let err: unknown = null;
  try {
    fn();
  } catch (e) {
    err = e;
  }
  expect(err, `expected the save to be refused for: ${reason}`).toBeInstanceOf(SaveError);
  expect((err as SaveError).reason).toBe(reason);
}

describe('saves', () => {
  it('round-trips a played state to the same hash, and save, load, save again gives identical bytes', () => {
    const sim = newSim();
    play(sim, 60 * 12);
    expect(TOTAL_SPRINKLES - sim.s.remaining).toBeGreaterThan(10);
    const a = snapshot(sim);
    expect(a.regions.every((r) => r.length === REGION_BYTES)).toBe(true);
    const loaded = load(a);
    expect(hashState(loaded.s)).toBe(hashState(sim.s));
    assertConservation(loaded);
    assertHealthy(loaded);
    const b = snapshot(loaded);
    expect(b.json).toBe(a.json);
    for (let r = 0; r < REGIONS; r++) expect(Buffer.from(b.regions[r]).equals(Buffer.from(a.regions[r])), `region ${r}`).toBe(true);
    expect(Buffer.from(b.tileDone).equals(Buffer.from(a.tileDone))).toBe(true);
    // and the loaded game carries on exactly like the original
    play(sim, 300);
    play(loaded, 300);
    expect(hashState(loaded.s)).toBe(hashState(sim.s));
  });

  it('refuses a save that would put a sprinkle back or break the counter', () => {
    const sim = newSim();
    play(sim, 60 * 6);
    const good = snapshot(sim);
    const w = worldFor();

    // a removed bit that was never there on the new donut
    {
      const regions = good.regions.map((r) => r.slice());
      let cell = 0;
      while (w.orig[cell] === 0xffff || w.orig[cell] === 0) cell++;
      const col = cell & 4095;
      const row = cell >>> 12;
      const r = (row >> 7) * 8 + (col >> 9);
      const k = ((row & 127) * 512 + (col & 511)) * 2;
      let missing = 0;
      for (let b = 0; b < 16; b++) if ((w.orig[cell] & (1 << b)) === 0) missing = 1 << b;
      const v = regions[r][k] | (regions[r][k + 1] << 8) | missing;
      regions[r][k] = v & 255;
      regions[r][k + 1] = v >> 8;
      expectRefused(() => restoreState(w, good.header, regions, good.tileDone), 'mask');
    }
    // a counter that disagrees with the mask (one sprinkle quietly added back)
    expectRefused(() => restoreState(w, { ...good.header, remaining: good.header.remaining + 1 }, good.regions, good.tileDone), 'counter');
    // removed + remaining must stay exactly the total
    const removedBy = good.header.removedBy.slice();
    removedBy[0] += 1;
    expectRefused(() => restoreState(w, { ...good.header, removedBy }, good.regions, good.tileDone), 'removed');
    // another donut, another format, a missing region, a truncated region
    expectRefused(() => restoreState(w, { ...good.header, seed: good.header.seed + 1 }, good.regions, good.tileDone), 'seed');
    expectRefused(() => restoreState(w, { ...good.header, format: 99 }, good.regions, good.tileDone), 'format');
    expectRefused(() => restoreState(w, good.header, good.regions.slice(1), good.tileDone), 'regions');
    expectRefused(() => restoreState(w, good.header, [good.regions[0].slice(0, 100), ...good.regions.slice(1)], good.tileDone), 'region size');
    // money cannot be negative, fractional or missing
    expectRefused(() => restoreState(w, { ...good.header, money: -1 }, good.regions, good.tileDone), 'field');
    expectRefused(() => restoreState(w, { ...good.header, money: 0.5 }, good.regions, good.tileDone), 'field');
    expectRefused(() => restoreState(w, { ...good.header, money: Number.NaN }, good.regions, good.tileDone), 'field');
    // the protected last sprinkle cannot be marked gone while others remain
    expectRefused(() => restoreState(w, { ...good.header, lastAlive: 0 }, good.regions, good.tileDone), 'last sprinkle');
    // and the untouched snapshot still loads
    expect(() => load(good)).not.toThrow();
  });
});
