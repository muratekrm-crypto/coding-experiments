// Popping candy (M4): a piece the player's tools remove lights its vein's
// fuse; the chain pops ring by ring, about 40 ms a ring, each piece taking the
// square of cells around it, paid at once and credited to whoever lit it. The
// crew remove pieces quietly; perks let chains jump gaps, finish thin tiles,
// pay as hand-plucked, and let the posts light them.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { CANDY, WORLD_GEN } from '../../src/content/zones.ts';
import { GU_MASK, GU_SHIFT, GV, tileOfCell } from '../../src/sim/geom.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import {
  REGIONS,
  SRC_ANTS,
  SRC_BRUSH,
  SRC_POSTS,
  SRC_TWEEZERS,
  applyCommand,
  attachSim,
  candySlot,
  encodeRegion,
  hashState,
  isCandyCell,
  makeHeader,
  pieceInPlace,
  plannedCells,
  refreshDerived,
  removeBits,
  restoreState,
  sweepTile,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, eventsOf, newSim, own, perkPrice, run, worldFor } from './helpers.ts';

/** A sim holding every certificate, and the given catalog levels. */
function candySim(levels: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { 'paper.cert': 9, ...levels });
  return sim;
}

/** Candy cells of a zone, in tile order (nearest the Pass first). */
function candyCells(sim: Sim, zone: number): number[] {
  const w = sim.world;
  const out: number[] = [];
  for (let k = 0; k < w.zoneTileCount[zone]; k++) {
    const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[zone] + k]);
    for (let q = 0; q < 64; q++) {
      const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
      if (isCandyCell(w, cell)) out.push(cell);
    }
  }
  return out;
}

const pieceBit = (sim: Sim, cell: number): number => 1 << candySlot(sim.world, cell);

/** Light the fuse of `cell` by removing its piece as `src`; returns the fuse event, if any. */
function light(sim: Sim, cell: number, src: number): { pieces: number; chain: number } | undefined {
  sim.ev.length = 0;
  expect(removeBits(sim, cell, pieceBit(sim, cell), src)).toBe(1);
  const f = eventsOf(sim, 'fuse');
  return f.length ? { pieces: f[0].pieces, chain: f[0].chain } : undefined;
}

/** Step until no chain is burning (or `max` ticks); returns the pop and chain events seen, with their ticks. */
function burn(sim: Sim, max = 60 * 30): { pops: { tick: number; cell: number; n: number }[]; chains: { src: number; pieces: number; removed: number; mc: number }[] } {
  const pops: { tick: number; cell: number; n: number }[] = [];
  const chains: { src: number; pieces: number; removed: number; mc: number }[] = [];
  for (let i = 0; i < max && sim.s.chains.length > 0; i++) {
    sim.ev.length = 0;
    const tick = sim.s.tick;
    run(sim, 1);
    for (const e of eventsOf(sim, 'pop')) pops.push({ tick, cell: e.cell, n: e.n });
    for (const e of eventsOf(sim, 'chain')) chains.push(e);
  }
  return { pops, chains };
}

/** Every countable sprinkle in the blast square of `cell` is gone. */
function blastClear(sim: Sim, cell: number): boolean {
  const b = WORLD_GEN.candyBlastCells;
  const ci = cell & GU_MASK;
  const cj = cell >>> GU_SHIFT;
  for (let dj = -b; dj <= b; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -b; di <= b; di++) {
      const c2 = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      let m = sim.s.rem[c2];
      if (c2 === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
      if (m !== 0) return false;
    }
  }
  return true;
}

describe('popping candy', () => {
  it('a piece the player removes lights its vein: every piece pops, ring by ring, clearing its square, paid at once to the player', () => {
    const sim = candySim();
    const cells = candyCells(sim, 3);
    expect(cells.length).toBeGreaterThan(20);
    const start = cells[Math.floor(cells.length / 2)];
    const money0 = sim.s.money;
    const pouch0 = sim.s.pouchN;
    const brush0 = sim.s.removedBy[SRC_BRUSH];
    const fuse = light(sim, start, SRC_BRUSH)!;
    expect(fuse).toBeDefined();
    expect(fuse.pieces).toBeGreaterThan(5);
    const tick0 = sim.s.tick;
    const { pops, chains } = burn(sim);
    expect(chains.length).toBe(1);
    expect(chains[0].src).toBe(SRC_BRUSH);
    expect(chains[0].pieces).toBe(fuse.pieces);
    expect(pops.length).toBe(fuse.pieces);
    // the first ring is the piece that was lit, in the same tick; then about 40 ms a ring
    expect(pops[0].cell).toBe(start);
    expect(pops[0].tick).toBe(tick0);
    for (let i = 1; i < pops.length; i++) expect(pops[i].tick).toBeGreaterThanOrEqual(pops[i - 1].tick);
    const lastTick = pops[pops.length - 1].tick;
    expect(lastTick - tick0).toBeGreaterThanOrEqual(2);
    // every popped piece is gone, and so is everything in its square
    for (const p of pops) {
      expect(isCandyCell(sim.world, p.cell)).toBe(true);
      expect(sim.s.rem[p.cell] & pieceBit(sim, p.cell)).toBe(0);
      expect(blastClear(sim, p.cell), `square of ${p.cell}`).toBe(true);
    }
    // paid at once, nothing in the pouch, all of it the brush's work
    expect(sim.s.pouchN).toBe(pouch0);
    expect(sim.s.money - money0).toBeGreaterThanOrEqual(chains[0].mc);
    // a blast near the zone's edge reaches into the next one, worth a little more
    expect(chains[0].mc).toBeGreaterThanOrEqual(chains[0].removed * sim.valTool[3]);
    expect(chains[0].mc).toBeLessThanOrEqual(chains[0].removed * sim.valTool[4]);
    expect(sim.s.removedBy[SRC_BRUSH] - brush0).toBeGreaterThanOrEqual(chains[0].removed + 1);
    expect(sim.s.pops).toEqual([]);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('the crew remove pieces quietly; suction posts light them only with the perk', () => {
    const sim = candySim({ 'crew.posts': 1 });
    const cells = candyCells(sim, 4);
    expect(light(sim, cells[0], SRC_ANTS)).toBeUndefined();
    expect(light(sim, cells[40], SRC_POSTS)).toBeUndefined();
    expect(sim.s.chains).toEqual([]);
    sim.s.starsBy[2] += perkPrice('postCandy'); // a test shortcut for stars
    expect(applyCommand(sim, { t: 'perk', id: 'postCandy', on: true })).toBe(true);
    expect(light(sim, cells[cells.length - 1], SRC_POSTS)).toBeDefined();
  });

  it('a piece already on a burning chain does not start another; a vein in an uncertified zone is not reached', () => {
    const sim = candySim();
    const cells = candyCells(sim, 5);
    const fuse = light(sim, cells[0], SRC_TWEEZERS)!;
    const planned = sim.s.pops.map((p) => p.cell);
    const ahead = planned[planned.length - 1];
    expect(light(sim, ahead, SRC_TWEEZERS)).toBeUndefined();
    expect(sim.s.chains.length).toBe(1);
    expect(fuse.pieces).toBe(planned.length);
    burn(sim);
    expect(sim.s.chains).toEqual([]);
    // uncertified: removeBits refuses the piece itself, so no fuse can be lit there
    const plain = newSim();
    const c6 = candyCells(plain, 6)[0];
    expect(removeBits(plain, c6, pieceBit(plain, c6), SRC_TWEEZERS)).toBe(0);
    expect(plain.s.chains).toEqual([]);
  });

  it('a Clean Sweep the player sets off lights the pieces it takes; one the crew set off takes them quietly', () => {
    const probe = candySim();
    const w = probe.world;
    // a zone-3 tile with one vein cell in it, thinned by the ants to one sprinkle above its sweep line
    const piece = candyCells(probe, 3).find((c) => {
      const c0 = tileOriginCell(tileOfCell(c));
      let k = 0;
      for (let q = 0; q < 64; q++) if (isCandyCell(w, c0 + ((q >> 3) << GU_SHIFT) + (q & 7))) k++;
      return k === 1 && w.tileStart[tileOfCell(c)] > 200;
    })!;
    expect(piece).toBeDefined();
    const tile = tileOfCell(piece);
    const c0 = tileOriginCell(tile);
    const go = (src: number): { fuse: number; tileDone: number; pieceGone: boolean } => {
      const sim = candySim();
      let last = -1;
      for (let q = 0; q < 64; q++) {
        const c = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
        if (c === piece || c === w.lastCell) continue;
        for (let b = 0; b < 16 && sim.s.tileRem[tile] > sim.sweepAt[tile] + 1; b++) {
          if ((sim.s.rem[c] >> b) & 1) removeBits(sim, c, 1 << b, SRC_ANTS);
        }
        if (sim.s.rem[c] !== 0) last = c;
      }
      expect(sim.s.tileRem[tile]).toBe(sim.sweepAt[tile] + 1);
      expect(sim.s.tileDone[tile]).toBe(0);
      expect(pieceInPlace(sim, piece)).toBe(true);
      sim.ev.length = 0;
      expect(removeBits(sim, last, sim.s.rem[last] & -sim.s.rem[last], src)).toBe(1); // the one that sets off the sweep
      const fuses = eventsOf(sim, 'fuse');
      return { fuse: fuses.length && fuses[0].cell === piece && fuses[0].src === src ? 1 : fuses.length * 100, tileDone: sim.s.tileDone[tile], pieceGone: !pieceInPlace(sim, piece) };
    };
    expect(go(SRC_BRUSH)).toEqual({ fuse: 1, tileDone: 1, pieceGone: true });
    expect(go(SRC_ANTS)).toEqual({ fuse: 0, tileDone: 1, pieceGone: true });
  });

  it('a chain does not cross into a zone without its certificate, and reaches into it once certified', () => {
    // a vein that wanders over a zone border: two touching pieces either side of it
    const probe = candySim();
    const w = probe.world;
    const zoneOf = (c: number): number => w.tileZone[tileOfCell(c)];
    let pair: [number, number] | undefined;
    for (let z = 3; z < 9 && !pair; z++) {
      for (const a of candyCells(probe, z)) {
        for (let d = 0; d < 9 && !pair; d++) {
          const b = (((a >>> GU_SHIFT) + Math.floor(d / 3) - 1) << GU_SHIFT) | (((a & GU_MASK) + (d % 3) - 1) & GU_MASK);
          if (isCandyCell(w, b) && zoneOf(b) === z + 1) pair = [a, b];
        }
        if (pair) break;
      }
    }
    expect(pair).toBeDefined();
    const [a, b] = pair!;
    const certs = CATALOG[catalogIndex(CERT_ITEM)].zones!;
    const go = (level: number): { planned: boolean; uncertified: number; bInPlace: boolean } => {
      const sim = newSim();
      own(sim, { 'paper.cert': level });
      light(sim, a, SRC_BRUSH);
      const planned = sim.s.pops.some((p) => p.cell === b);
      const uncertified = sim.s.pops.filter((p) => sim.s.zoneCert[zoneOf(p.cell)] !== 1).length;
      burn(sim);
      return { planned, uncertified, bInPlace: pieceInPlace(sim, b) };
    };
    const upTo = certs.indexOf(zoneOf(a)) + 1;
    expect(go(upTo)).toEqual({ planned: false, uncertified: 0, bInPlace: true });
    expect(go(upTo + 1)).toEqual({ planned: true, uncertified: 0, bInPlace: false });
  });

  it("a chain's blasts take other veins' pieces quietly: one chain, and the far side of a gap keeps its pieces", () => {
    const probe = candySim();
    const start = candyCells(probe, 7)[0];
    light(probe, start, SRC_BRUSH);
    const ringOf = new Map<number, number>();
    for (const p of probe.s.pops) ringOf.set(p.cell, p.at - probe.s.tick);
    const ats = [...new Set(ringOf.values())].sort((x, y) => x - y);
    expect(ats.length).toBeGreaterThan(10);
    const gap = [...ringOf].filter(([, at]) => at === ats[4]).map(([c]) => c);
    const sim = candySim();
    for (const c of gap) light(sim, c, SRC_ANTS); // a gap of one ring, taken quietly
    expect(light(sim, start, SRC_BRUSH)).toBeDefined();
    const { pops, chains } = burn(sim);
    expect(chains.length).toBe(1);
    // the ring past the gap is two cells from the last ring that popped: its blasts took a piece there, quietly
    const beyond = [...ringOf].filter(([, at]) => at === ats[5]).map(([c]) => c);
    expect(beyond.some((c) => !pieceInPlace(sim, c))).toBe(true);
    // further out, out of every blast's reach, the vein is untouched
    const b = WORLD_GEN.candyBlastCells;
    const near = (c: number, p: number): boolean => {
      const du = Math.abs((c & GU_MASK) - (p & GU_MASK));
      return Math.min(du, 4096 - du) <= b && Math.abs((c >>> GU_SHIFT) - (p >>> GU_SHIFT)) <= b;
    };
    const far = [...ringOf].filter(([c, at]) => at >= ats[8] && !pops.some((p) => near(c, p.cell))).map(([c]) => c);
    expect(far.length).toBeGreaterThan(0);
    for (const c of far) expect(pieceInPlace(sim, c)).toBe(true);
  });

  it('candyJump: where a vein is broken, the chain stops at the gap; with the perk it jumps up to three cells', () => {
    // plan a chain on a scratch copy to learn the vein's rings from one end
    const probe = candySim();
    const start = candyCells(probe, 7)[0];
    light(probe, start, SRC_BRUSH);
    const ringOf = new Map<number, number>();
    for (const p of probe.s.pops) ringOf.set(p.cell, p.at - probe.s.tick);
    const ats = [...new Set(ringOf.values())].sort((a, b) => a - b);
    expect(ats.length).toBeGreaterThan(8);
    const gapAt = ats[4]; // one whole ring, a few cells from the start
    const gap = [...ringOf].filter(([, at]) => at === gapAt).map(([c]) => c);
    const go = (perk: boolean): number => {
      const sim = candySim();
      if (perk) {
        sim.s.starsBy[2] += perkPrice('candyJump');
        expect(applyCommand(sim, { t: 'perk', id: 'candyJump', on: true })).toBe(true);
      }
      for (const c of gap) expect(light(sim, c, SRC_ANTS)).toBeUndefined(); // the ants took these quietly
      return light(sim, start, SRC_BRUSH)!.pieces;
    };
    const without = go(false);
    const withPerk = go(true);
    expect(without).toBeLessThan(ats.indexOf(gapAt) + 10);
    expect(withPerk).toBeGreaterThan(without);
    expect(withPerk).toBeGreaterThanOrEqual(probe.s.pops.length - gap.length);
  });

  it('handChains: a chain lit by the tweezers pays three times as much with the perk, whatever the premium', () => {
    const pay = (perk: boolean, src = SRC_TWEEZERS, premium = 0): { mc: number; removed: number } => {
      const sim = candySim();
      if (premium > 0) own(sim, { 'paper.premium': premium });
      if (perk) {
        sim.s.starsBy[2] += perkPrice('handChains');
        expect(applyCommand(sim, { t: 'perk', id: 'handChains', on: true })).toBe(true);
      }
      light(sim, candyCells(sim, 3)[10], src);
      const { chains } = burn(sim);
      return chains[0];
    };
    const plain = pay(false);
    const hand = pay(true);
    expect(hand.removed).toBe(plain.removed);
    expect(hand.mc).toBe(plain.mc * 3);
    // a rule, not the premium: that one is for what is plucked, and a chain lit by another tool pays as ever
    expect(pay(true, SRC_TWEEZERS, 5).mc).toBe(hand.mc);
    expect(pay(false, SRC_TWEEZERS, 5).mc).toBe(plain.mc);
    expect(pay(true, SRC_BRUSH).mc).toBe(pay(false, SRC_BRUSH).mc);
  });

  it('chainSweep: a chain finishes every tile it passes through with 10% or less left', () => {
    const start = candyCells(candySim(), 3)[25];
    // the squares the chain will blast, learnt on a copy
    const probe = candySim();
    light(probe, start, SRC_BRUSH);
    const blasted = new Set<number>();
    const b = WORLD_GEN.candyBlastCells;
    for (const p of probe.s.pops) {
      for (let dj = -b; dj <= b; dj++) {
        for (let di = -b; di <= b; di++) blasted.add((((p.cell >>> GU_SHIFT) + dj) << GU_SHIFT) | (((p.cell & GU_MASK) + di) & GU_MASK));
      }
    }
    // the tile it grazes least: no vein in it, and only a corner in the squares
    const graze = new Map<number, number>();
    for (const c of blasted) graze.set(tileOfCell(c), (graze.get(tileOfCell(c)) ?? 0) + 1);
    const w = probe.world;
    const hasVein = (t: number): boolean => {
      const c0 = tileOriginCell(t);
      for (let q = 0; q < 64; q++) if (isCandyCell(w, c0 + ((q >> 3) << GU_SHIFT) + (q & 7))) return true;
      return false;
    };
    const [tile] = [...graze].filter(([t, n]) => n < 20 && !hasVein(t) && w.tileStart[t] > 200 && w.tileZone[t] === 3).sort((x, y) => x[1] - y[1])[0];
    expect(tile).toBeDefined();
    const go = (perk: boolean): boolean => {
      const sim = candySim();
      if (perk) {
        sim.s.starsBy[2] += perkPrice('chainSweep');
        expect(applyCommand(sim, { t: 'perk', id: 'chainSweep', on: true })).toBe(true);
      }
      // the grazed corner is already bare; the rest is thinned to about 7%, still above its own 3%
      const c0 = tileOriginCell(tile);
      const keep = Math.floor(0.07 * w.tileStart[tile]);
      for (let q = 0; q < 64; q++) {
        const c = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
        if (blasted.has(c)) removeBits(sim, c, sim.s.rem[c], SRC_ANTS);
      }
      for (let q = 0; q < 64 && sim.s.tileRem[tile] > keep; q++) {
        const c = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
        if (!blasted.has(c) && c !== w.lastCell) removeBits(sim, c, sim.s.rem[c], SRC_ANTS);
      }
      expect(sim.s.tileDone[tile]).toBe(0);
      expect(sim.s.tileRem[tile]).toBeLessThanOrEqual(Math.floor(0.1 * w.tileStart[tile]));
      light(sim, start, SRC_BRUSH);
      burn(sim);
      return sim.s.tileDone[tile] === 1;
    };
    expect(go(false)).toBe(false); // the blast found nothing left to take there
    expect(go(true)).toBe(true);
  });

  it('saves mid-chain and loads to the same state, and both burn out the same', () => {
    const sim = candySim();
    light(sim, candyCells(sim, 8)[30], SRC_BRUSH);
    run(sim, 5);
    expect(sim.s.chains.length).toBe(1);
    expect(sim.s.pops.length).toBeGreaterThan(0);
    const w = worldFor();
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(w, sim.s, r));
    const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader;
    const back = attachSim(w, restoreState(w, header, regions, sim.s.tileDone.slice()));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    burn(sim);
    burn(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    // a pop that is not on a vein, or a chain whose pops do not add up, is refused
    const bad = (patch: Partial<SaveHeader>): unknown => {
      try {
        return restoreState(w, { ...header, ...patch }, regions, sim.s.tileDone.slice());
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    expect(bad({ pops: [...header.pops, { ...header.pops[0], cell: 0 }] })).toBe('chains');
    expect(bad({ pops: header.pops.slice(1) })).toBe('chains');
    expect(bad({ chains: [] })).toBe('chains');
    expect(bad({ pops: header.pops.map((p) => ({ ...p, at: header.tick - 1 })) })).toBe('chains');
  });

  it('keeps the cells planned to pop in step with the list: a burst of fuses in one tick, the pops, a load and an edited list', () => {
    const sim = candySim();
    const w = sim.world;
    const popCells = (x: Sim): number[] => x.s.pops.map((p) => p.cell).sort((a, b) => a - b);
    const inStep = (x: Sim, kept = true): void => {
      const cells = popCells(x);
      expect(new Set(cells).size).toBe(cells.length); // each cell planned once
      if (kept) {
        // kept in step by the rules as they plan and pop, not worked out again
        expect(x.popCells.pops).toBe(x.s.pops);
        expect(x.popCells.cells.size).toBe(cells.length);
      }
      expect([...plannedCells(x)].sort((a, b) => a - b)).toEqual(cells);
    };
    // half of zone 8's tiles swept in one tick: every fuse they hold lit at once
    sim.ev.length = 0;
    const n = w.zoneTileCount[8];
    for (let k = 0; k < n; k += 2) sweepTile(sim, w.tilesByZone[w.zoneTileOffset[8] + k], SRC_TWEEZERS);
    const fuses = eventsOf(sim, 'fuse');
    expect(fuses.length).toBeGreaterThan(5);
    expect(sim.s.pops.length).toBe(fuses.reduce((m, f) => m + f.pieces, 0));
    for (const c of sim.s.chains) expect(sim.s.pops.filter((p) => p.chain === c.id).length).toBe(c.left);
    inStep(sim);
    // part burnt: the pops that went are no longer planned
    run(sim, 5);
    expect(sim.s.pops.length).toBeGreaterThan(0);
    inStep(sim);
    // loaded mid-chain: worked out from the list that was loaded, and both burn out the same
    const wf = worldFor();
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(wf, sim.s, r));
    const back = attachSim(wf, restoreState(wf, JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader, regions, sim.s.tileDone.slice()));
    refreshDerived(back);
    inStep(back, false);
    for (let k = 1; k < n; k += 2) {
      sweepTile(sim, w.tilesByZone[w.zoneTileOffset[8] + k], SRC_TWEEZERS);
      sweepTile(back, w.tilesByZone[w.zoneTileOffset[8] + k], SRC_TWEEZERS);
    }
    inStep(sim);
    inStep(back);
    burn(sim);
    burn(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(plannedCells(sim).size).toBe(0);
    // a list edited from outside the rules is read afresh
    light(sim, candyCells(sim, 3).find((c) => pieceInPlace(sim, c))!, SRC_TWEEZERS);
    expect(sim.s.pops.length).toBeGreaterThan(3);
    inStep(sim);
    sim.s.pops.length = 3;
    inStep(sim, false);
    sim.s.pops = sim.s.pops.slice(1);
    inStep(sim, false);
  });

  it('takes no more than about 40 ms a ring', () => {
    expect(CANDY.ringTicks).toBeCloseTo(0.04 * 60, 9);
  });
});
