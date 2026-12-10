// Logistics (M3): the hookup sends what the tools collect straight down the
// nearest inlet within its range, paid at once, and drains the pouch there.

import { describe, expect, it } from 'vitest';
import { ringAt, surfDist } from '../../src/sim/geom.ts';
import { BTN_POUR, BTN_USE, SRC_TWEEZERS, pourSpeed, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, newSim, own } from './helpers.ts';

/** Stand `metres` from the Pass chute along the ring, on zone 1's glaze. */
function standFromChute(sim: Sim, metres: number): void {
  const chute = sim.s.inlets[0];
  sim.s.p.u = chute.u + metres / ringAt(chute.v);
  sim.s.p.v = chute.v;
}

/** Pluck once at the nearest sprinkle in reach; returns how many were plucked. */
function pluck(sim: Sim, pour: boolean): number {
  const inp = aimAtNearest(sim);
  if (!inp) throw new Error('nothing within reach');
  const f: InputFrame = { ...inp, buttons: BTN_USE | (pour ? BTN_POUR : 0) };
  const before = sim.s.removedBy[SRC_TWEEZERS];
  for (let i = 0; i < 30 && sim.s.removedBy[SRC_TWEEZERS] === before; i++) step(sim, f);
  return sim.s.removedBy[SRC_TWEEZERS] - before;
}

describe('hookup', () => {
  it('without it, plucks go to the pouch', () => {
    const sim = newSim();
    standFromChute(sim, 7);
    const n = pluck(sim, false);
    expect(n).toBeGreaterThan(0);
    expect(sim.s.pouchN).toBe(n);
    expect(sim.hooked).toBe(-1);
  });

  it('within its range of an inlet, what the tools collect is paid at once and needs no pouch space', () => {
    const sim = newSim();
    own(sim, { 'carry.instant': 1, 'carry.hookup': 1 });
    expect(sim.d.hookupUnlocked).toBe(1);
    standFromChute(sim, 7);
    expect(surfDist(sim.s.p.u, sim.s.p.v, sim.s.inlets[0].u, sim.s.inlets[0].v)).toBeLessThan(sim.d.hookupRange);
    // a full pouch does not stop the tools while hooked up
    sim.s.pouchN = sim.d.pouchCap;
    sim.s.pouchMc = 0;
    const money = sim.s.money;
    const n = pluck(sim, false);
    expect(n).toBeGreaterThan(0);
    expect(sim.hooked).toBe(0);
    expect(sim.s.pouchN).toBe(sim.d.pouchCap);
    expect(sim.s.money - money).toBe(n * sim.valHand[1]);
    expect(sim.ev.some((e) => e.t === 'pluck' && !e.toPouch)).toBe(true);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('beyond its range the pouch takes over again, and a full pouch stops the tools', () => {
    const sim = newSim();
    own(sim, { 'carry.instant': 1, 'carry.hookup': 1, 'paper.cert': 1 });
    standFromChute(sim, sim.d.hookupRange + 0.5);
    sim.s.pouchN = sim.d.pouchCap;
    sim.ev.length = 0;
    const inp = aimAtNearest(sim);
    expect(inp).not.toBeNull();
    for (let i = 0; i < 30; i++) step(sim, { ...inp!, buttons: BTN_USE });
    expect(sim.hooked).toBe(-1);
    expect(sim.s.removedBy[SRC_TWEEZERS]).toBe(0);
    expect(sim.ev.some((e) => e.t === 'blocked' && e.why === 'full')).toBe(true);
  });

  it('drains the pouch into the hooked inlet as pouring at it would', () => {
    const sim = newSim();
    standFromChute(sim, 7);
    const n = pluck(sim, false);
    expect(sim.s.pouchN).toBe(n);
    const worth = sim.s.pouchMc;
    own(sim, { 'carry.instant': 1, 'carry.hookup': 1 });
    const money = sim.s.money;
    step(sim, { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw: sim.s.p.yaw, aimPitch: -0.6, buttons: BTN_POUR });
    expect(sim.s.pouchN).toBe(0);
    expect(sim.s.money - money).toBe(worth);
    expect(sim.ev.some((e) => e.t === 'pourStart' && e.inlet === 0)).toBe(true);
  });

  it('reaches further with each range level', () => {
    const sim = newSim();
    own(sim, { 'carry.instant': 1, 'carry.hookup': 1 });
    const r0 = sim.d.hookupRange;
    own(sim, { 'carry.hookupRange': 1 });
    expect(sim.d.hookupRange).toBeGreaterThanOrEqual(r0 * 1.1);
    standFromChute(sim, (r0 + sim.d.hookupRange) / 2);
    step(sim, { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw: sim.s.p.yaw, aimPitch: -0.6, buttons: 0 });
    expect(sim.hooked).toBe(0);
  });
});

describe('pouring', () => {
  it("pours at the funnel's rate times the inlet's intake, so every level of either is felt; instant deposit empties the pouch at once (D107)", () => {
    const sim = newSim();
    expect(pourSpeed(sim)).toBe(20);
    let last = pourSpeed(sim);
    for (let k = 1; k <= 5; k++) {
      own(sim, { 'carry.funnel': k });
      expect(pourSpeed(sim)).toBeGreaterThanOrEqual(last * 1.1);
      last = pourSpeed(sim);
    }
    for (let k = 1; k <= 4; k++) {
      own(sim, { 'carry.intake': k });
      expect(pourSpeed(sim)).toBeGreaterThanOrEqual(last * 1.1);
      last = pourSpeed(sim);
    }
    expect(pourSpeed(sim)).toBeCloseTo(sim.d.pourRate * sim.d.inletIntake, 9);
    // an intake level helps with any funnel, the first one included
    const fresh = newSim();
    own(fresh, { 'carry.intake': 1 });
    expect(pourSpeed(fresh)).toBeGreaterThan(20);
    own(sim, { 'carry.instant': 1 });
    expect(pourSpeed(sim)).toBe(Infinity);
  });
});
