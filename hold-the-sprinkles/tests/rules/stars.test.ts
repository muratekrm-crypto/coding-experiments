// Gold Stars and perks (M4): milestones paid in the order they come, stars for
// finished zones, perks taken and put back at the Pass for all their stars,
// and the rule each built perk changes.

import { describe, expect, it } from 'vitest';
import { MILESTONES } from '../../src/content/milestones.ts';
import { PERKS, PERK_TUNING, ZONE_STARS, perkIndex } from '../../src/content/perks.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TOOL_RIDE, TOOL_TUNING } from '../../src/content/tools.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { GU_SHIFT, R_TUBE, TILES, TOTAL_SPRINKLES, TU, TU_SHIFT, ringAt } from '../../src/sim/geom.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import {
  BTN_USE,
  MILESTONE_ORDER,
  SRC_ANTS,
  SRC_BRUSH,
  SRC_TWEEZERS,
  applyCommand,
  awayCapTicks,
  hookupReach,
  inletInReach,
  perkRefusal,
  removeBits,
  starsEarned,
  starsFree,
  step,
  sweepTile,
  variantAt,
  type InputFrame,
  type Sim,
} from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, eventsOf, newSim, own, perkPrice, run } from './helpers.ts';

const removed = (sim: Sim): number => TOTAL_SPRINKLES - sim.s.remaining;

/** The tiles of a zone that hold sprinkles, nearest the Pass first. */
function tilesOf(sim: Sim, z: number): number[] {
  const w = sim.world;
  const out: number[] = [];
  for (let k = 0; k < w.zoneTileCount[z]; k++) {
    const t = w.tilesByZone[w.zoneTileOffset[z] + k];
    if (w.tileStart[t] > 0) out.push(t);
  }
  return out;
}

/**
 * Remove sprinkles from zone 1 one at a time, a sprinkle from each tile in
 * turn, until `target` have been removed from the donut. Spread this thin, no
 * tile comes near its Clean Sweep, so the count lands exactly.
 */
function removeUntil(sim: Sim, target: number): void {
  const tiles = tilesOf(sim, 1);
  for (let pass = 0; removed(sim) < target; pass++) {
    let any = false;
    for (const t of tiles) {
      if (removed(sim) >= target) return;
      const c0 = tileOriginCell(t);
      for (let k = 0; k < 64; k++) {
        const cell = c0 + ((k >> 3) << GU_SHIFT) + (k & 7);
        const m = sim.s.rem[cell];
        if (m === 0 || cell === sim.world.lastCell) continue;
        if (removeBits(sim, cell, m & -m, SRC_ANTS) === 1) {
          any = true;
          break;
        }
      }
    }
    if (!any) throw new Error(`zone 1 ran out at ${removed(sim)} (pass ${pass})`);
  }
}

/** Stars as if from tickets (a test shortcut; tickets are not built yet). */
function giveStars(sim: Sim, n: number): void {
  sim.s.starsBy[2] += n;
}

describe('milestones', () => {
  it('come in the order of sprinkles removed: the 1-2-5 ladder, the shares, then the countdown to 10 left', () => {
    expect(MILESTONE_ORDER.length).toBe(MILESTONES.length);
    expect(new Set(MILESTONE_ORDER.map((m) => m.index)).size).toBe(MILESTONES.length);
    for (let k = 1; k < MILESTONE_ORDER.length; k++) expect(MILESTONE_ORDER[k].at, String(k)).toBeGreaterThan(MILESTONE_ORDER[k - 1].at);
    const kinds = MILESTONE_ORDER.map((m) => m.def.kind);
    expect(kinds.indexOf('share')).toBe(kinds.lastIndexOf('ladder') + 1);
    expect(kinds.indexOf('countdown')).toBe(kinds.lastIndexOf('share') + 1);
    expect(MILESTONE_ORDER[0].at).toBe(1_000);
    expect(MILESTONE_ORDER[MILESTONE_ORDER.length - 1].at).toBe(TOTAL_SPRINKLES - 10);
  });

  it('pays each one once, as the counter passes it, several in one tick when it jumps', () => {
    const sim = newSim();
    removeUntil(sim, 999);
    run(sim, 1);
    expect(sim.s.milestone).toBe(0);
    expect(starsEarned(sim.s)).toBe(0);
    removeUntil(sim, 1_000);
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'milestone')).toEqual([{ t: 'milestone', index: 0, stars: 1 }]);
    expect(eventsOf(sim, 'stars')).toEqual([{ t: 'stars', from: 0, n: 1 }]);
    expect(sim.s.starsBy[0]).toBe(1);
    sim.ev.length = 0;
    run(sim, 30);
    expect(eventsOf(sim, 'milestone')).toEqual([]);
    // 2,000, 5,000, 10,000 and 20,000 in one go
    removeUntil(sim, 25_000);
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'milestone').map((e) => MILESTONES[e.index].n)).toEqual([2_000, 5_000, 10_000, 20_000]);
    expect(sim.s.starsBy[0]).toBe(5);
    expect(sim.s.milestone).toBe(5);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('pays every milestone and every zone of a cleared donut exactly once: the stars a complete run earns from them', () => {
    const sim = newSim();
    for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
    for (let t = 0; t < TILES; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
    expect(sim.s.remaining).toBe(1); // the last sprinkle waits for the tweezers
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'milestone').length).toBe(MILESTONES.length);
    expect(sim.s.starsBy[0]).toBe(MILESTONES.reduce((a, m) => a + m.stars, 0));
    expect(sim.s.starsBy[1]).toBe(ZONE_STARS * ZONES.length);
    assertConservation(sim);
  });
});

describe('zone stars', () => {
  it('pays ZONE_STARS when a zone is finished, whoever finished it', () => {
    const sim = newSim();
    const tiles = tilesOf(sim, 1);
    for (const t of tiles.slice(0, -1)) sweepTile(sim, t, SRC_ANTS);
    expect(sim.s.starsBy[1]).toBe(0);
    sim.ev.length = 0;
    sweepTile(sim, tiles[tiles.length - 1], SRC_BRUSH);
    expect(eventsOf(sim, 'zoneDone').length).toBe(1);
    expect(eventsOf(sim, 'stars')).toEqual([{ t: 'stars', from: 1, n: ZONE_STARS }]);
    expect(sim.s.starsBy[1]).toBe(ZONE_STARS);
  });
});

describe('perks', () => {
  const EARLY = perkIndex('earlySweep');

  it('are taken at the Pass for their stars and put back there for all of them, at any time', () => {
    const sim = newSim();
    const n = PERKS[EARLY].price + 2;
    giveStars(sim, n);
    const at0 = Array.from(sim.sweepAt);
    expect(sim.d.sweepShare).toBe(0.03);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'perk', id: 'earlySweep', on: true })).toBe(true);
    expect(sim.s.perks[EARLY]).toBe(1);
    expect(eventsOf(sim, 'perk')).toEqual([{ t: 'perk', id: 'earlySweep', on: true }]);
    expect(starsFree(sim.s)).toBe(2);
    expect(starsEarned(sim.s)).toBe(n);
    // the rule changed: Clean Sweep at 6% of each tile instead of 3%
    expect(sim.d.sweepShare).toBe(0.06);
    for (let t = 0; t < TILES; t += 997) expect(sim.sweepAt[t]).toBe(Math.floor(0.06 * sim.world.tileStart[t]));
    expect(applyCommand(sim, { t: 'perk', id: 'earlySweep', on: false })).toBe(true);
    expect(sim.s.perks[EARLY]).toBe(0);
    expect(starsFree(sim.s)).toBe(n);
    expect(sim.d.sweepShare).toBe(0.03);
    expect(Array.from(sim.sweepAt)).toEqual(at0);
  });

  it('refuse, say why and change nothing: short of stars, held already, not offered yet, planned, away from the Pass', () => {
    const sim = newSim();
    giveStars(sim, PERKS[EARLY].price - 1);
    const check = (id: string, on: boolean, why: string): void => {
      const before = Array.from(sim.s.perks);
      expect(perkRefusal(sim, perkIndex(id), on), id).toBe(why);
      sim.ev.length = 0;
      expect(applyCommand(sim, { t: 'perk', id, on })).toBe(false);
      expect(sim.ev).toEqual([{ t: 'refused', why }]);
      expect(Array.from(sim.s.perks)).toEqual(before);
    };
    check('earlySweep', true, 'stars');
    check('earlySweep', false, 'unknown'); // not held: nothing to put back
    check('nightShift', true, 'locked'); // needs the ants
    const planned = PERKS.find((q) => q.planned === true); // whichever is still to be built
    if (planned !== undefined) check(planned.id, true, 'planned');
    check('noSuchPerk', true, 'unknown');
    giveStars(sim, 1);
    expect(applyCommand(sim, { t: 'perk', id: 'earlySweep', on: true })).toBe(true);
    check('earlySweep', true, 'maxed');
    // away from the Pass: neither taken nor put back
    sim.s.p.u += 20 / ringAt(sim.s.p.v);
    giveStars(sim, 50);
    check('wideChute', true, 'notAtPass');
    check('earlySweep', false, 'notAtPass');
  });

  it('nightShift: the crew work an hour while you are away, not half an hour', () => {
    const sim = newSim();
    own(sim, { 'crew.ants': 1 });
    giveStars(sim, perkPrice('nightShift'));
    expect(awayCapTicks(sim)).toBe(30 * 3600);
    expect(applyCommand(sim, { t: 'perk', id: 'nightShift', on: true })).toBe(true);
    expect(awayCapTicks(sim)).toBe(60 * 3600);
  });

  it('wideChute: inlets take a pour from twice as far, and the hookup reaches twice as far', () => {
    const sim = newSim();
    own(sim, { 'carry.instant': 1, 'carry.hookup': 1 });
    const chute = sim.s.inlets[0];
    sim.s.p.u = chute.u;
    sim.s.p.v = chute.v + 2.0 / R_TUBE; // the chute takes a pour from 1.45 m
    expect(inletInReach(sim)).toBe(-1);
    const reach = hookupReach(sim);
    giveStars(sim, perkPrice('wideChute'));
    // the perk is taken at the Pass, which the chute is part of
    expect(applyCommand(sim, { t: 'perk', id: 'wideChute', on: true })).toBe(true);
    expect(inletInReach(sim)).toBe(0);
    expect(hookupReach(sim)).toBeCloseTo(2 * reach, 9);
  });

  it('glazeSkate: on a finished tile the walk is half as fast again, elsewhere it is not', () => {
    const speedAfter = (perk: boolean, clean: boolean): number => {
      const sim = newSim();
      if (clean) for (const t of tilesOf(sim, 1)) sweepTile(sim, t, SRC_ANTS);
      if (perk) {
        giveStars(sim, perkPrice('glazeSkate'));
        expect(applyCommand(sim, { t: 'perk', id: 'glazeSkate', on: true })).toBe(true);
      }
      sim.s.p.u = 4.5 / ringAt(0); // just off the pad, heading round the ring
      sim.s.p.v = 0;
      sim.s.p.yaw = 0;
      run(sim, 20, { mf: 1, yaw: 0 });
      return Math.hypot(sim.s.p.ve, sim.s.p.vs);
    };
    const walk = STAT_DEFAULTS.walkSpeed;
    expect(speedAfter(false, true)).toBeCloseTo(walk, 6);
    expect(speedAfter(true, false)).toBeCloseTo(walk, 6);
    expect(speedAfter(true, true)).toBeCloseTo(walk * 1.5, 6);
  });

  it('sweepSpread: a finished tile takes its neighbours that have 10% or less left, credited to the same source', () => {
    const run1 = (perk: boolean): { sim: Sim; a: number; b: number; c: number } => {
      const sim = newSim();
      if (perk) {
        giveStars(sim, perkPrice('sweepSpread'));
        expect(applyCommand(sim, { t: 'perk', id: 'sweepSpread', on: true })).toBe(true);
      }
      // three tiles in a row along the ring inside zone 1, all full
      const z1 = new Set(tilesOf(sim, 1));
      const a = [...z1].find((t) => z1.has((t & ~(TU - 1)) | ((t + 1) & (TU - 1))) && z1.has((t & ~(TU - 1)) | ((t + 2) & (TU - 1))))!;
      const b = (a & ~(TU - 1)) | ((a + 1) & (TU - 1));
      const c = (a & ~(TU - 1)) | ((a + 2) & (TU - 1));
      expect(a >>> TU_SHIFT).toBe(b >>> TU_SHIFT);
      // b down to 10% or less (but above its own 3%); c to half; neither is finished
      const thin = (t: number, share: number): void => {
        const c0 = tileOriginCell(t);
        for (let k = 0; k < 64 && sim.s.tileRem[t] > Math.floor(share * sim.world.tileStart[t]); k++) {
          const cell = c0 + ((k >> 3) << GU_SHIFT) + (k & 7);
          if (cell !== sim.world.lastCell) removeBits(sim, cell, 0xffff, SRC_ANTS);
        }
      };
      thin(b, 0.1);
      thin(c, 0.5);
      expect(sim.s.tileDone[b]).toBe(0);
      expect(sim.s.tileDone[c]).toBe(0);
      sweepTile(sim, a, SRC_BRUSH);
      return { sim, a, b, c };
    };
    const off = run1(false);
    expect(off.sim.s.tileDone[off.a]).toBe(1);
    expect(off.sim.s.tileDone[off.b]).toBe(0);
    const on = run1(true);
    expect(on.sim.s.tileDone[on.b]).toBe(1);
    expect(on.sim.s.tileRem[on.b]).toBe(0);
    expect(on.sim.s.tileDone[on.c]).toBe(0); // half left is not "10% or less"
    expect(on.sim.s.removedBy[SRC_BRUSH]).toBeGreaterThan(off.sim.s.removedBy[SRC_BRUSH]);
    expect(eventsOf(on.sim, 'tileDone').filter((e) => e.src === SRC_BRUSH).map((e) => e.tile)).toEqual([on.a, on.b]);
    assertConservation(on.sim);
  });

  it('colourChain: a pluck takes the touching sprinkles of its colour too, and only those, into the pouch as hand-plucked', () => {
    const sim = newSim();
    giveStars(sim, perkPrice('colourChain'));
    expect(applyCommand(sim, { t: 'perk', id: 'colourChain', on: true })).toBe(true);
    let chains = 0;
    for (let k = 0; k < 40; k++) {
      const inp: InputFrame | null = aimAtNearest(sim, k * 0.9, 0.6 + (k % 6) * 0.25);
      if (!inp) break;
      inp.buttons = BTN_USE; // no pouring: everything stays in the pouch
      sim.ev.length = 0;
      const pouch = sim.s.pouchN;
      const handMc = sim.s.valueBy[SRC_TWEEZERS];
      step(sim, inp);
      const plucks = eventsOf(sim, 'pluck');
      if (plucks.length === 0) {
        run(sim, 10);
        continue;
      }
      expect(sim.s.pouchN - pouch).toBe(plucks.length);
      const zone = plucks[0].zone;
      const top = TOPPINGS[ZONES[zone - 1].topping];
      expect(sim.s.valueBy[SRC_TWEEZERS] - handMc).toBe(plucks.length * sim.valHand[zone]);
      expect(plucks.length).toBeLessThanOrEqual(1 + PERK_TUNING.colourChain.cap);
      for (let i = 1; i < plucks.length; i++) {
        const e = plucks[i];
        expect(e.zone).toBe(zone);
        expect(e.variant).toBe(plucks[0].variant);
        expect(variantAt(sim, e.cell, e.slot)).toBe(plucks[0].variant);
        // it touches one taken before it
        const touches = plucks.slice(0, i).some((f) => Math.hypot(wrapPi(f.u - e.u) * ringAt(e.v), (f.v - e.v) * R_TUBE) <= top.length * PERK_TUNING.colourChain.touch + 1e-9);
        expect(touches, `pluck ${i}`).toBe(true);
      }
      if (plucks.length > 1) chains++;
      if (sim.s.pouchN >= sim.d.pouchCap - 2) sim.s.pouchN = 0; // keep room (a test shortcut)
      run(sim, 20);
    }
    expect(chains).toBeGreaterThan(0);
    // and without the perk a pluck is one sprinkle
    const plain = newSim();
    const inp = aimAtNearest(plain)!;
    inp.buttons = BTN_USE;
    step(plain, inp);
    expect(eventsOf(plain, 'pluck').length).toBe(1);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('rideOnPour: the Glazier empties its whole hopper at an inlet it passes, in one go', () => {
    const sim = newSim();
    own(sim, { 'vac.unlock': 1, 'ride.unlock': 1 });
    giveStars(sim, perkPrice('rideOnPour'));
    expect(applyCommand(sim, { t: 'perk', id: 'rideOnPour', on: true })).toBe(true);
    const chute = sim.s.inlets[0];
    sim.s.p.u = chute.u + 6 / ringAt(chute.v);
    sim.s.p.v = chute.v;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    sim.s.hopperN = 30_000; // more than a second at the unloading rate
    sim.s.hopperMc = 30_000 * 777;
    expect(sim.s.hopperN).toBeGreaterThan(TOOL_TUNING.rideUnloadRate);
    const money = sim.s.money;
    run(sim, 1);
    expect(sim.s.hopperN).toBe(0);
    expect(sim.s.money - money).toBeGreaterThanOrEqual(30_000 * 777);
  });
});
