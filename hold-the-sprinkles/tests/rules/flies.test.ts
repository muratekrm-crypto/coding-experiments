// Trained flies: one swarm that follows the player and adds flySwarm to what
// the tool in hand takes by its own action, working beside and behind rather
// than in the path ahead; or, with flag training, parked on a flag as crew.

import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex } from '../../src/content/catalog.ts';
import { FLY_TUNING } from '../../src/content/crew.ts';
import { TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER } from '../../src/content/tools.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { R_TUBE, TU, TV, ringAt, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import { BTN_GUST, BTN_USE, SRC_FAN, SRC_FLIES, SRC_FLIES_PARKED, TICK_HZ, applyCommand, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { sweepTile } from '../../src/sim/removal.ts';
import { flagRate, followShare, swarmFollow } from '../../src/sim/swarm.ts';
import { assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own } from './helpers.ts';

/** The swarm bought, every zone certified, the player `metres` from the Pass along the ring, aiming along +u. */
function fliesSim(metres = 30, extra: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { 'scraper.unlock': 1, 'vac.unlock': 1, 'ride.unlock': 1, 'crew.postCount': 3, 'crew.flies': 1, ...extra });
  for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
  const chute = sim.s.inlets[0];
  sim.s.p.u = chute.u + metres / ringAt(chute.v);
  sim.s.p.v = chute.v;
  sim.s.p.yaw = 0;
  sim.s.p.aimYaw = 0;
  return sim;
}

/** Cells whose remaining sprinkles changed between two snapshots of s.rem. */
function changedCells(before: Uint16Array, after: Uint16Array): number[] {
  const out: number[] = [];
  for (let c = 0; c < after.length; c++) if (before[c] !== after[c]) out.push(c);
  return out;
}

/** A tile's middle relative to the player, metres: along the heading `yaw` and across it. */
function tileRel(sim: Sim, t: number, yaw: number): { fwd: number; lat: number; dist: number } {
  const p = sim.s.p;
  const tv = tileCenterV(t);
  const dx = wrapPi(tileCenterU(t) - p.u) * ringAt(0.5 * (p.v + tv));
  const dy = (tv - p.v) * R_TUBE;
  return { fwd: dx * Math.cos(yaw) + dy * Math.sin(yaw), lat: -dx * Math.sin(yaw) + dy * Math.cos(yaw), dist: Math.hypot(dx, dy) };
}

function frame(sim: Sim, buttons: number): InputFrame {
  return { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw: sim.s.p.aimYaw, aimPitch: -0.6, buttons };
}

describe('the swarm that follows the player', () => {
  it('takes flySwarm more for every sprinkle the tool takes, from the open tiles nearest, into the pouch; fractions carry', () => {
    const sim = fliesSim();
    // the swarm before any training
    expect(sim.d.flySwarm).toBe(0.3);
    sim.d.pouchCap = 100_000;
    const pouch0 = sim.s.pouchN;
    const got = swarmFollow(sim, 1000);
    expect(got).toBe(300);
    expect(sim.s.pouchN - pouch0).toBe(300);
    expect(sim.s.removedBy[SRC_FLIES]).toBeGreaterThanOrEqual(300);
    expect(sim.s.swarmAcc).toBeCloseTo(0, 9);
    // a sprinkle at a time: 0.3, 0.6, 0.9, then 1.2 (one taken, 0.2 carried)
    expect(swarmFollow(sim, 1)).toBe(0);
    expect(swarmFollow(sim, 1)).toBe(0);
    expect(swarmFollow(sim, 1)).toBe(0);
    expect(swarmFollow(sim, 1)).toBe(1);
    expect(sim.s.swarmAcc).toBeCloseTo(0.2, 9);
    // trained, it grows
    own(sim, { 'crew.swarm': 2 });
    expect(sim.d.flySwarm).toBe(CATALOG[catalogIndex('crew.swarm')].values![1]);
    // everything it took is within its reach of the player
    for (const t of new Set(changedCells(newSim().s.rem, sim.s.rem).map(tileOfCell))) {
      expect(tileRel(sim, t, 0).dist).toBeLessThanOrEqual(FLY_TUNING.reach);
    }
    assertConservation(sim);
  });

  it('keeps out of the path the tool is about to sweep while anything else in reach is open', () => {
    const sim = fliesSim();
    sim.d.pouchCap = 1_000_000;
    sim.s.p.tool = TOOL_SCRAPER;
    const half = 0.5 * sim.d.bladeWidth + FLY_TUNING.pathMargin;
    const before = sim.s.rem.slice();
    expect(swarmFollow(sim, 3000)).toBe(900);
    const tiles = new Set(changedCells(before, sim.s.rem).map(tileOfCell));
    expect(tiles.size).toBeGreaterThan(0);
    for (const t of tiles) {
      const r = tileRel(sim, t, 0);
      expect(r.fwd > -FLY_TUNING.pathBack && Math.abs(r.lat) < half, `tile ${t} fwd ${r.fwd.toFixed(1)} lat ${r.lat.toFixed(1)}`).toBe(false);
    }
  });

  it('follows the Glazier into its hopper, keeping out of the way it drives (behind it in reverse)', () => {
    for (const rev of [false, true]) {
      const sim = fliesSim(30, { 'ride.deck': 3 });
      sim.d.hopperCap = 1_000_000;
      sim.s.p.tool = TOOL_RIDE;
      sim.s.p.rideYaw = 0;
      sim.s.p.rideV = rev ? -2 : 2;
      const heading = rev ? Math.PI : 0;
      const half = 0.5 * sim.d.deckWidth + FLY_TUNING.pathMargin;
      const pouch0 = sim.s.pouchN;
      const hop0 = sim.s.hopperN;
      const before = sim.s.rem.slice();
      expect(swarmFollow(sim, 2000)).toBe(600);
      expect(sim.s.hopperN - hop0).toBe(600);
      expect(sim.s.pouchN).toBe(pouch0);
      for (const t of new Set(changedCells(before, sim.s.rem).map(tileOfCell))) {
        const r = tileRel(sim, t, heading);
        expect(r.fwd > -FLY_TUNING.pathBack && Math.abs(r.lat) < half).toBe(false);
      }
    }
  });

  it('lets go of what finds no open tile in reach or no room, banking nothing', () => {
    // in the middle of an uncertified zone, far from any certified one
    const sim = newSim();
    own(sim, { 'crew.postCount': 3, 'crew.flies': 1 });
    let found = false;
    for (let t = 0; t < TU * TV && !found; t++) {
      if (sim.world.tileZone[t] < 3) continue;
      sim.s.p.u = tileCenterU(t);
      sim.s.p.v = tileCenterV(t);
      let near = false;
      for (let k = 0; k < TU * TV && !near; k++) if (sim.s.zoneCert[sim.world.tileZone[k]] === 1 && tileRel(sim, k, 0).dist < FLY_TUNING.reach + 3) near = true;
      found = !near;
    }
    expect(found).toBe(true);
    expect(swarmFollow(sim, 1000)).toBe(0);
    expect(sim.s.swarmAcc).toBe(0);
    expect(sim.s.removedBy[SRC_FLIES]).toBe(0);
    // a full pouch: nothing taken, nothing banked
    const full = fliesSim();
    full.s.pouchN = full.d.pouchCap;
    expect(swarmFollow(full, 1000)).toBe(0);
    expect(full.s.swarmAcc).toBe(0);
  });

  it('works with the tool in hand, multiplying its own action, but leaves a gust alone', () => {
    const sim = fliesSim(30, { 'fan.unlock': 1 });
    sim.d.pouchCap = 1_000_000;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_SCRAPER })).toBe(true);
    step(sim, frame(sim, 0));
    for (let i = 0; i < 3 * TICK_HZ; i++) step(sim, { ...frame(sim, BTN_USE), mf: 1 });
    const flies = sim.s.removedBy[SRC_FLIES];
    expect(flies).toBeGreaterThan(0);
    // a gust: the fan's take is not the hands' take
    const g = fliesSim(30, { 'fan.unlock': 1 });
    step(g, frame(g, BTN_GUST));
    for (let i = 0; i < 3 * TICK_HZ; i++) step(g, frame(g, 0));
    expect(g.s.removedBy[SRC_FAN]).toBeGreaterThan(10_000);
    expect(g.s.removedBy[SRC_FLIES]).toBe(0);
    expect(g.s.p.tool).not.toBe(TOOL_FAN);
    assertHealthy(sim);
    assertConservation(sim);
  });
});

describe('the flag', () => {
  it('needs flag training; the swarm parks on it, works as crew at parkRate x flySwarm, paid at once, and stops following', () => {
    const sim = fliesSim();
    const spot = goodSpot(sim, 'flag', 20, ['noPermit']);
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...spot })).toBe(false);
    own(sim, { 'crew.swarm': 2, 'crew.flag': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...spot })).toBe(true);
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 26, ['noPermit']) })).toBe(false);
    expect(followShare(sim)).toBe(0);
    expect(flagRate(sim)).toBeCloseTo(FLY_TUNING.parkRate * sim.d.flySwarm, 9);
    const earned0 = sim.s.earned;
    const pouch0 = sim.s.pouchN;
    const secs = 20;
    for (let i = 0; i < secs * TICK_HZ; i++) step(sim, frame(sim, 0));
    const took = sim.s.removedBy[SRC_FLIES_PARKED];
    const want = flagRate(sim) * secs;
    expect(took).toBeGreaterThanOrEqual(want * 0.97);
    // its own take, and the stragglers of the tiles it finishes
    expect(took).toBeLessThan(want * 1.15);
    expect(sim.s.earned).toBeGreaterThan(earned0);
    expect(sim.s.pouchN).toBe(pouch0);
    expect(swarmFollow(sim, 1000)).toBe(0);
    // everything it took lies within flagRange of the flag
    const f = sim.s.flag!;
    const fresh = newSim();
    for (const c of changedCells(fresh.s.rem, sim.s.rem)) {
      const t = tileOfCell(c);
      const tv = tileCenterV(t);
      const d = Math.hypot(wrapPi(tileCenterU(t) - f.u) * ringAt(0.5 * (f.v + tv)), (tv - f.v) * R_TUBE);
      expect(d).toBeLessThan(FLY_TUNING.flagRange + 2);
    }
    assertConservation(sim);
  });

  it('keeps working while the player is away; picked up, the swarm follows again', () => {
    const sim = fliesSim(30, { 'crew.swarm': 1, 'crew.flag': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 20) })).toBe(true);
    expect(applyCommand(sim, { t: 'away', ticks: 5 * 60 * TICK_HZ })).toBe(true);
    const took = sim.s.removedBy[SRC_FLIES_PARKED];
    expect(took).toBeGreaterThanOrEqual(flagRate(sim) * 300 * 0.97);
    expect(applyCommand(sim, { t: 'pickup', kind: 'flag', index: 0 })).toBe(true);
    expect(sim.s.flag).toBeNull();
    expect(followShare(sim)).toBe(1);
    expect(flagRate(sim)).toBe(0);
    // well away from the ground the flag cleared
    sim.s.p.u += 120 / ringAt(sim.s.p.v);
    sim.d.pouchCap = 100_000;
    expect(swarmFollow(sim, 100)).toBe(Math.floor(100 * sim.d.flySwarm));
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('with the swarmSplit perk, the swarm works the flag and stays with the player as well: never less than without it', () => {
    const sim = fliesSim(30, { 'crew.swarm': 2, 'crew.flag': 1 });
    sim.d.swarmSplit = 1;
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 20) })).toBe(true);
    sim.d.swarmSplit = 1;
    // with the player as if no flag stood, and at the flag as if the perk were not held
    expect(followShare(sim)).toBe(1);
    expect(flagRate(sim)).toBeCloseTo(FLY_TUNING.parkRate * sim.d.flySwarm, 9);
    sim.d.pouchCap = 100_000;
    expect(swarmFollow(sim, 1000)).toBe(Math.floor(1000 * sim.d.flySwarm));
  });

  it('with nothing left in reach it stands idle; at Last Call it moves itself to open ground', () => {
    const sim = fliesSim(30, { 'crew.swarm': 2, 'crew.flag': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 20) })).toBe(true);
    const f = sim.s.flag!;
    // finish every tile within its reach
    for (let t = 0; t < TU * TV; t++) {
      const tv = tileCenterV(t);
      const d = Math.hypot(wrapPi(tileCenterU(t) - f.u) * ringAt(0.5 * (f.v + tv)), (tv - f.v) * R_TUBE);
      if (d < FLY_TUNING.flagRange + 3) sweepTile(sim, t, SRC_FLIES_PARKED);
    }
    const u0 = f.u;
    const v0 = f.v;
    const took0 = sim.s.removedBy[SRC_FLIES_PARKED];
    sim.ev.length = 0;
    for (let i = 0; i < 12 * TICK_HZ; i++) step(sim, frame(sim, 0));
    expect(sim.s.removedBy[SRC_FLIES_PARKED]).toBe(took0);
    expect(sim.s.flag!.u).toBe(u0);
    expect(eventsOf(sim, 'flagMoved')).toHaveLength(0);
    // Last Call
    sim.s.lastCall = sim.s.tick;
    for (let i = 0; i < 12 * TICK_HZ; i++) step(sim, frame(sim, 0));
    expect(eventsOf(sim, 'flagMoved')).toHaveLength(1);
    expect(sim.s.flag!.u !== u0 || sim.s.flag!.v !== v0).toBe(true);
    expect(sim.s.removedBy[SRC_FLIES_PARKED]).toBeGreaterThan(took0);
    assertConservation(sim);
  });
});

describe('the flag while the player is away', () => {
  it('the parked swarm works on as crew, and the away receipt gives it a line of its own', () => {
    const sim = fliesSim();
    own(sim, { 'crew.swarm': 2, 'crew.flag': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 20, ['noPermit']) })).toBe(true);
    const rem0 = sim.s.remaining;
    const took0 = sim.s.removedBy[SRC_FLIES_PARKED];
    const value0 = sim.s.valueBy[SRC_FLIES_PARKED];
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'away', ticks: 2 * 60 * TICK_HZ })).toBe(true);
    const r = eventsOf(sim, 'away')[0];
    expect(r.ticks).toBe(2 * 60 * TICK_HZ);
    expect(r.removed).toHaveLength(4);
    expect(r.removed[3]).toBe(sim.s.removedBy[SRC_FLIES_PARKED] - took0);
    expect(r.mc[3]).toBe(sim.s.valueBy[SRC_FLIES_PARKED] - value0);
    expect(r.removed[3]).toBeGreaterThan(flagRate(sim) * 120 * 0.95);
    // the receipt is exact: nobody else took anything meanwhile
    expect(rem0 - sim.s.remaining).toBe(r.removed.reduce((a, b) => a + b, 0));
    assertHealthy(sim);
    assertConservation(sim);
  });
});
