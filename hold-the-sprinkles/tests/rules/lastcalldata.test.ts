// Last Call on screen (src/ui/lastcalldata.ts, src/render/beacons.ts): the
// map's list of what is left, nearest first, which the map marks every one of,
// and the tiles that get a beacon, every one of them too, both read from the
// rules' own tile counts; nothing before Last Call, and nothing once only the
// protected sprinkle is left. Beacons that stand in a crowd share their light.
// And the stragglers' glow's slow swell
// (src/render/straggler.ts), which the browser test reads at its faintest and
// at its fullest.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { GU_SHIFT, TILES, TU, TV, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { SRC_ANTS, lastCallAt, neutralInput, removeBits, step, sweepTile, type Sim } from '../../src/sim/index.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import type { InstancedBufferGeometry, RawShaderMaterial } from 'three';
import { Beacons, CROWD_FULL, CROWD_REACH, MAX_BEACONS, beaconShares, beaconTiles } from '../../src/render/beacons.ts';
import { STRAGGLER_PERIOD, STRAGGLER_SWELL, stragglerPhase, stragglerSwell } from '../../src/render/straggler.ts';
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

/** Take sprinkles from tile t one at a time through the rules' own removal, until `keep` more than its Clean Sweep are left. */
function thin(sim: Sim, t: number, keep: number): void {
  const goal = sim.sweepAt[t] + keep;
  const c0 = tileOriginCell(t);
  for (let q = 0; q < 64 && sim.s.tileRem[t] > goal; q++) {
    const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
    for (let b = 0; b < 16 && sim.s.tileRem[t] > goal; b++) removeBits(sim, cell, 1 << b, SRC_ANTS);
  }
}

/** Every unfinished tile with something left, in tile order, as the rules count them. */
function openTiles(sim: Sim): number[] {
  const out: number[] = [];
  for (let t = 0; t < TILES; t++) if (sim.s.tileRem[t] > 0 && !sim.s.tileDone[t]) out.push(t);
  return out;
}

describe('Last Call on screen', () => {
  it('lists nothing and lights nothing before Last Call', () => {
    const sim = certified();
    sweepDownTo(sim, lastCallAt(sim) + 50_000, 2);
    expect(sim.s.lastCall).toBe(-1);
    const p = sim.s.p;
    expect(leftList(sim, p.u, p.v)).toEqual({ rows: [], tiles: 0, left: 0 });
    expect(beaconTiles(sim, [])).toEqual([]);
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
    // asked for no more than the nearest few, the list is the head of the whole list
    const all = leftList(sim, p.u, p.v);
    expect(all.rows).toHaveLength(tiles);
    expect(all.rows.slice(0, 8)).toEqual(L.rows);
    // a beacon stands over every one of them
    expect(beaconTiles(sim, [])).toEqual(openTiles(sim));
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
    expect(leftList(sim, p.u, p.v).tiles).toBe(0);
    expect(beaconTiles(sim, [])).toEqual([]);
  });

  it('gives every unfinished tile a beacon and a mark however many are left: here 1,600 or so, far more than 512', () => {
    const sim = certified();
    // a few sprinkles over Clean Sweep left in every fortieth tile round the donut, every other tile finished
    for (let t = 0; t < TILES; t += 40) if (sim.world.tileStart[t] > 0) thin(sim, t, 6);
    for (let t = 0; t < TILES; t++) if (t % 40 !== 0 && sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
    step(sim, neutralInput(sim.s.p.yaw));
    const s = sim.s;
    expect(s.lastCall).toBeGreaterThanOrEqual(0);
    expect(s.lastOne).toBe(-1);
    const open = openTiles(sim);
    expect(open.length).toBeGreaterThan(1500);
    // a beacon over each, and room for all of them in the one instanced draw
    expect(beaconTiles(sim, [])).toEqual(open);
    expect(MAX_BEACONS).toBe(TILES);
    // the renderer's own beacons: an instance on each of those tiles, in that one draw, steady with reduced flashing
    const b = new Beacons({ uTime: { value: 0 } }, [1, 0.8, 0.3], false);
    b.update(sim, 1, true);
    const geo = b.mesh.geometry as InstancedBufferGeometry;
    expect(b.count).toBe(open.length);
    expect(geo.instanceCount).toBe(open.length);
    expect(b.mesh.visible).toBe(true);
    // each instance holds its tile and its share of the light: one tile in forty is no crowd, so all of it
    const drawn = Array.from((geo.getAttribute('iTile').array as Float32Array).subarray(0, 2 * open.length));
    expect(drawn.filter((_, i) => i % 2 === 0)).toEqual(open);
    expect(drawn.filter((_, i) => i % 2 === 1)).toEqual(open.map(() => 1));
    const pulse = (b.mesh.material as RawShaderMaterial).uniforms.uBeamPulse;
    expect(pulse.value).toBe(0);
    b.update(sim, 1, false);
    expect(pulse.value).toBe(1);
    // the map's list, which the map marks every row of, holds each of them once, nearest first
    const p = s.p;
    const L = leftList(sim, p.u, p.v);
    expect(L.tiles).toBe(open.length);
    expect(L.left).toBe(s.remaining - 1);
    expect(L.rows.map((r) => r.tile).sort((a, b) => a - b)).toEqual(open);
    expect(L.rows.every((r, i) => i === 0 || r.dist >= L.rows[i - 1].dist)).toBe(true);
    // nearest first means nearest: the first row is as near as any tile left
    for (const t of open) expect(surfDist(p.u, p.v, tileCenterU(t), tileCenterV(t))).toBeGreaterThanOrEqual(L.rows[0].dist);
  });

  it('lets the beacons of a crowd share the light of sixteen, and leaves a few on their own at full strength', () => {
    expect([CROWD_REACH, CROWD_FULL]).toEqual([4, 16]);
    const at = (tu: number, tv: number): number => tv * TU + ((tu + TU) % TU);
    const block = (tu: number, tv: number, w: number, h: number): number[] => Array.from({ length: w * h }, (_, i) => at(tu + (i % w), tv + Math.floor(i / w)));
    /** The beacons in the square round tile t, counted one by one: the rows close round the ring and end at the glaze's edges. */
    const crowd = (set: ReadonlySet<number>, t: number): number => {
      let n = 0;
      for (let tv = Math.max(0, Math.floor(t / TU) - CROWD_REACH); tv <= Math.min(TV - 1, Math.floor(t / TU) + CROWD_REACH); tv++)
        for (let d = -CROWD_REACH; d <= CROWD_REACH; d++) if (set.has(at((t % TU) + d, tv))) n++;
      return n;
    };
    const share = (tiles: readonly number[], t: number): number => beaconShares(tiles, [])[tiles.indexOf(t)];
    expect(beaconShares([], [])).toEqual([]);
    expect(share([at(100, 60)], at(100, 60))).toBe(1);
    // sixteen together all stand at full strength; in the middle of a field each has its part among the 81 of its square
    expect(beaconShares(block(40, 30, 4, 4), [])).toEqual(Array(16).fill(1));
    const field = block(300, 20, 40, 30);
    expect(share(field, at(320, 35))).toBeCloseTo(16 / 81, 6);
    expect(share(field, at(300, 20))).toBeCloseTo(16 / 25, 6);
    // a field across the ring's seam is one field; the glaze's two edges are no neighbours
    expect(share(block(-4, 60, 9, 9), at(0, 64))).toBeCloseTo(16 / 81, 6);
    expect(share([...block(10, 0, 9, 1), ...block(10, TV - 1, 9, 1)], at(14, 0))).toBe(1);
    // over tiles strewn thick and thin round the whole donut, the count is the plain one
    let r = 7;
    const strewn: number[] = [];
    for (let t = 0; t < TILES; t++) {
      r = (r * 1103515245 + 12345) % 2147483648;
      if (r / 2147483648 < ((t >> 4) % 7) / 7) strewn.push(t);
    }
    const set = new Set(strewn);
    const shares = beaconShares(strewn, []);
    expect(shares).toHaveLength(strewn.length);
    for (let i = 0; i < strewn.length; i += 53) expect(shares[i]).toBeCloseTo(Math.min(1, CROWD_FULL / crowd(set, strewn[i])), 6);
    expect(Math.min(...shares)).toBeLessThan(0.4);
    expect(Math.max(...shares)).toBe(1);
  });

  it('swells the stragglers’ glow by a quarter every 2.8 s of display time, faintest at phase 0 and fullest at a half, and holds it at full strength with reduced flashing', () => {
    expect(STRAGGLER_SWELL).toBe(0.25);
    expect(STRAGGLER_PERIOD).toBe(2.8);
    /** How far apart two phases are round the swell. */
    const apart = (a: number, b: number): number => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
    for (let k = 0; k < 6; k++) {
      const t = k * STRAGGLER_PERIOD;
      expect(stragglerSwell(t, false)).toBeCloseTo(STRAGGLER_SWELL, 9);
      expect(apart(stragglerPhase(t), 0)).toBeLessThan(1e-9);
      expect(stragglerSwell(t + STRAGGLER_PERIOD / 2, false)).toBeCloseTo(0, 9);
      expect(apart(stragglerPhase(t + STRAGGLER_PERIOD / 2), 0.5)).toBeLessThan(1e-9);
    }
    for (let t = 0; t < 30; t += 0.037) {
      const swell = stragglerSwell(t, false);
      const phase = stragglerPhase(t);
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(1);
      expect(swell).toBeGreaterThanOrEqual(0);
      expect(swell).toBeLessThanOrEqual(STRAGGLER_SWELL);
      // the phase says where the swell is: from the faintest down to nothing at a half and back
      expect(swell).toBeCloseTo((STRAGGLER_SWELL * (1 + Math.cos(2 * Math.PI * phase))) / 2, 9);
      expect(stragglerSwell(t, true)).toBe(0);
    }
  });
});
