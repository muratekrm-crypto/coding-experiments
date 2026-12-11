// Last Call on screen (src/ui/lastcalldata.ts, src/render/beacons.ts): the
// map's list of what is left, nearest first, and the tiles that get a beacon,
// both read from the rules' own tile counts; nothing before Last Call, and
// nothing once only the protected sprinkle is left.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { TILES, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { SRC_ANTS, lastCallAt, neutralInput, step, sweepTile, type Sim } from '../../src/sim/index.ts';
import { beaconTiles } from '../../src/render/beacons.ts';
import { glowShareOf, tileGlows } from '../../src/render/worldtex.ts';
import { leftList } from '../../src/ui/lastcalldata.ts';
import { newSim, own } from './helpers.ts';

function certified(): Sim {
  const sim = newSim();
  own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
  return sim;
}

/** Sweep tiles in order until fewer than `left` sprinkles remain; then one tick, so the rules see it. */
function sweepDownTo(sim: Sim, left: number, every = 1): void {
  for (let t = 0; t < TILES && sim.s.remaining >= left; t += every) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
  for (let t = 0; t < TILES && sim.s.remaining >= left; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
  step(sim, neutralInput(sim.s.p.yaw));
}

describe('Last Call on screen', () => {
  it('lists nothing and lights nothing before Last Call', () => {
    const sim = certified();
    sweepDownTo(sim, lastCallAt(sim) + 50_000, 2);
    expect(sim.s.lastCall).toBe(-1);
    const p = sim.s.p;
    expect(leftList(sim, p.u, p.v, 10)).toEqual({ rows: [], tiles: 0, left: 0 });
    expect(beaconTiles(sim, p.u, p.v, 10, [])).toEqual([]);
    expect(glowShareOf(sim)).toBe(sim.d.stragglerGlow);
  });

  it('lists every unfinished tile with something left, nearest first, holding all but the protected sprinkle', () => {
    const sim = certified();
    // every other tile first, so that what is left is spread round the donut
    sweepDownTo(sim, lastCallAt(sim) - 2_000, 2);
    expect(sim.s.lastCall).toBeGreaterThanOrEqual(0);
    const s = sim.s;
    const p = s.p;
    let tiles = 0;
    for (let t = 0; t < TILES; t++) if (s.tileRem[t] > 0 && !s.tileDone[t]) tiles++;
    const L = leftList(sim, p.u, p.v, 8);
    expect(L.tiles).toBe(tiles);
    expect(L.tiles).toBeGreaterThan(8);
    expect(L.left).toBe(s.remaining - 1);
    expect(L.rows).toHaveLength(8);
    for (let i = 0; i < L.rows.length; i++) {
      const r = L.rows[i];
      expect(s.tileRem[r.tile]).toBe(r.left);
      expect(r.zone).toBe(sim.world.tileZone[r.tile]);
      expect(r.dist).toBeCloseTo(surfDist(p.u, p.v, tileCenterU(r.tile), tileCenterV(r.tile)), 9);
      if (i > 0) expect(r.dist).toBeGreaterThanOrEqual(L.rows[i - 1].dist);
    }
    // nothing nearer than the first row was left out
    for (let t = 0; t < TILES; t++) {
      if (s.tileRem[t] > 0 && !s.tileDone[t]) expect(surfDist(p.u, p.v, tileCenterU(t), tileCenterV(t))).toBeGreaterThanOrEqual(L.rows[0].dist);
    }
    // the beacons stand over the same tiles, nearest first, as many as allowed
    expect(beaconTiles(sim, p.u, p.v, 8, [])).toEqual(L.rows.map((r) => r.tile));
    expect(beaconTiles(sim, p.u, p.v, 100_000, [])).toHaveLength(tiles);
    // and every one of them glows
    expect(glowShareOf(sim)).toBe(1);
    for (const r of L.rows) expect(tileGlows(sim, r.tile, glowShareOf(sim))).toBe(true);
  });

  it('empties once only the protected sprinkle is left', () => {
    const sim = certified();
    sweepDownTo(sim, 2);
    expect(sim.s.remaining).toBe(1);
    expect(sim.s.lastOne).toBeGreaterThanOrEqual(0);
    const p = sim.s.p;
    expect(leftList(sim, p.u, p.v, 8).tiles).toBe(0);
    expect(beaconTiles(sim, p.u, p.v, 8, [])).toEqual([]);
  });
});
