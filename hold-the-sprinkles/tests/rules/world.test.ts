import { describe, expect, it } from 'vitest';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { HOUSE_SEED, WORLD_GEN, ZONES } from '../../src/content/zones.ts';
import { CELLS, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, ROW_RING, ROW_V, DU, TILES, TOTAL_SPRINKLES, slotHash, slotRoll, tileOfCell, variantOfRoll } from '../../src/sim/geom.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { popcount16 } from '../../src/sim/hash.ts';
import { distFromPass, generateWorld, isCandyCell, candySlot } from '../../src/sim/worldgen.ts';
import { worldFor } from './helpers.ts';

describe('the seeded donut', () => {
  it('holds exactly 31,415,926 sprinkles on the house donut and on other seeds', () => {
    for (const seed of [HOUSE_SEED, 1, 0xdeadbeef]) {
      const w = worldFor(seed);
      let total = 0;
      for (let c = 0; c < CELLS; c++) total += popcount16(w.orig[c]);
      expect(total).toBe(TOTAL_SPRINKLES);
      let tiles = 0;
      for (let t = 0; t < TILES; t++) tiles += w.tileStart[t];
      expect(tiles + 1).toBe(TOTAL_SPRINKLES); // the protected last sprinkle is counted apart
      let zones = 0;
      for (let z = 1; z <= ZONES.length; z++) zones += w.zoneStart[z];
      expect(zones + 1).toBe(TOTAL_SPRINKLES);
    }
  });

  it('is a pure function of the seed', () => {
    const a = generateWorld(4242);
    const b = generateWorld(4242);
    expect(Buffer.compare(Buffer.from(a.orig.buffer), Buffer.from(b.orig.buffer))).toBe(0);
    expect(Buffer.compare(Buffer.from(a.tileZone.buffer), Buffer.from(b.tileZone.buffer))).toBe(0);
    expect(Buffer.compare(Buffer.from(a.candy.buffer), Buffer.from(b.candy.buffer))).toBe(0);
    expect(a.finds).toEqual(b.finds);
    expect(a.lastCell).toBe(b.lastCell);
    const c = generateWorld(4243);
    expect(Buffer.compare(Buffer.from(a.orig.buffer), Buffer.from(c.orig.buffer))).not.toBe(0);
  });

  it('hits the zone shares and keeps density even', () => {
    const w = worldFor();
    for (let z = 1; z <= ZONES.length; z++) {
      const share = w.zoneStart[z] / TOTAL_SPRINKLES;
      expect(Math.abs(share - ZONES[z - 1].share)).toBeLessThan(0.0004);
      expect(w.zoneTileCount[z]).toBeGreaterThan(0);
    }
    // tiles hold about 320 on the hole side, about 640 on the outside, about 480 on average
    let inner = 0;
    let outer = 0;
    let n = 0;
    for (let ti = 100; ti < 400; ti++) {
      inner += w.tileStart[(8 << 9) | ti];
      outer += w.tileStart[(119 << 9) | ti];
      n++;
    }
    expect(inner / n).toBeGreaterThan(290);
    expect(inner / n).toBeLessThan(350);
    expect(outer / n).toBeGreaterThan(610);
    expect(outer / n).toBeLessThan(670);
  });

  it('keeps the Pass pad clean and puts a red last sprinkle next to it, in zone 1', () => {
    const w = worldFor();
    for (let c = 0; c < CELLS; c++) {
      const j = c >>> GU_SHIFT;
      const dy = R_TUBE * ROW_V[j];
      if (dy * dy > 16) continue;
      const dx = ROW_RING[j] * wrapPi(((c & GU_MASK) + 0.5) * DU);
      if (dx * dx + dy * dy < (WORLD_GEN.padRadius - 0.3) ** 2) expect(w.orig[c]).toBe(0);
    }
    expect(w.orig[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    expect(w.tileZone[tileOfCell(w.lastCell)]).toBe(1);
    const variants = TOPPINGS[ZONES[0].topping].variants.length;
    expect(variantOfRoll(slotRoll(slotHash(w.lastCell, w.lastSlot)), variants)).toBe(0);
    expect(TOPPINGS[ZONES[0].topping].variants[0].key).toBe('red');
    const lu = ((w.lastCell & GU_MASK) + 0.5) * DU;
    const lv = ROW_V[w.lastCell >>> GU_SHIFT];
    expect(distFromPass(lu, lv)).toBeLessThan(WORLD_GEN.lastSprinkleDist + 1);
    expect(distFromPass(lu, lv)).toBeGreaterThan(WORLD_GEN.padRadius - 0.2);
  });

  it('grows zones outward from the Pass', () => {
    const w = worldFor();
    // the mean distance of each zone's tiles from the Pass increases with the zone number
    const sum = new Float64Array(11);
    for (let t = 0; t < TILES; t++) sum[w.tileZone[t]] += w.tileDist[t];
    let prev = -1;
    for (let z = 1; z <= 10; z++) {
      const mean = sum[z] / w.zoneTileCount[z];
      expect(mean).toBeGreaterThan(prev);
      prev = mean;
    }
    // zone 1 is a patch about 9 m in radius
    expect(sum[1] / w.zoneTileCount[1]).toBeLessThan(9);
    expect(R_MAJOR).toBe(170);
  });

  it('lays popping candy only from zone 3 outward, always on a real sprinkle', () => {
    const w = worldFor();
    let n = 0;
    for (let c = 0; c < CELLS; c++) {
      if (!isCandyCell(w, c)) continue;
      n++;
      expect(w.tileZone[tileOfCell(c)]).toBeGreaterThanOrEqual(WORLD_GEN.candyFirstZone);
      expect(w.orig[c]).not.toBe(0);
      expect(w.orig[c] & (1 << candySlot(w, c))).not.toBe(0);
    }
    expect(n).toBe(w.veinCells);
    expect(w.veinCount).toBeGreaterThan(100);
  });
});
