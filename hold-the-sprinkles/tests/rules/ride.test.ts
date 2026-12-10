// The Glazier: a ride-on floor machine. Choosing it mounts it where the player
// stands; its deck clears what it drives over into its own hopper, which it
// unloads itself near an inlet; choosing another tool steps off.

import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex } from '../../src/content/catalog.ts';
import { TOOL_RIDE, TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { CELL_H, DENSITY, DU, DV, GU_MASK, GU_SHIFT, GV, R_TUBE, V_MAX, ringAt, slotHash, slotU, slotV, surfDist } from '../../src/sim/geom.ts';
import { BTN_USE, SRC_RIDE, SRC_TWEEZERS, applyCommand, rawRate, refreshDerived, step, type InputFrame, type Sim, type SimEvent } from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, newSim } from './helpers.ts';

function own(sim: Sim, levels: Record<string, number>): void {
  for (const [id, lv] of Object.entries(levels)) sim.s.levels[catalogIndex(id)] = lv;
  const cert = catalogIndex('paper.cert');
  for (let k = 0; k < sim.s.levels[cert]; k++) sim.s.zoneCert[CATALOG[cert].zones![k]] = 1;
  refreshDerived(sim);
}

function eventsOf<T extends SimEvent['t']>(sim: Sim, t: T): Extract<SimEvent, { t: T }>[] {
  return sim.ev.filter((e): e is Extract<SimEvent, { t: T }> => e.t === t);
}

/** Every zone certified (a test-only shortcut), the Glazier owned, the player `metres` from the Pass along the ring, facing +u. */
function rideSim(metres = 30, extra: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { 'vac.unlock': 1, 'ride.unlock': 1, ...extra });
  for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
  const chute = sim.s.inlets[0];
  sim.s.p.u = chute.u + metres / ringAt(chute.v);
  sim.s.p.v = chute.v;
  sim.s.p.yaw = 0;
  sim.s.p.aimYaw = 0;
  return sim;
}

function drive(sim: Sim, ticks: number, mf: number, ms = 0, buttons = 0): void {
  const f: InputFrame = { mf, ms, yaw: sim.s.p.yaw, aimYaw: sim.s.p.aimYaw, aimPitch: -0.4, buttons };
  for (let i = 0; i < ticks; i++) step(sim, f);
}

/** Original sprinkles near the straight +u path from (u0, v0): metres along and across, from the seat. */
function alongPath(sim: Sim, u0: number, v0: number, len: number, half: number): { cell: number; bit: number; a: number; b: number }[] {
  const ring = ringAt(v0);
  const out: { cell: number; bit: number; a: number; b: number }[] = [];
  const j0 = Math.floor((v0 - half / R_TUBE + V_MAX) / DV) - 1;
  const j1 = Math.floor((v0 + half / R_TUBE + V_MAX) / DV) + 1;
  const i0 = Math.floor((u0 - 2 / ring) / DU);
  const i1 = Math.floor((u0 + len / ring) / DU) + 1;
  for (let j = Math.max(0, j0); j <= Math.min(GV - 1, j1); j++) {
    for (let i = i0; i <= i1; i++) {
      const cell = (j << GU_SHIFT) | (i & GU_MASK);
      const m = sim.world.orig[cell];
      for (let slot = 0; slot < 16; slot++) {
        if ((m & (1 << slot)) === 0) continue;
        const h = slotHash(cell, slot);
        const a = wrapPi(slotU(cell, slot, h) - u0) * ring;
        const b = (slotV(cell, slot, h) - v0) * R_TUBE;
        if (a >= -2 && a <= len && Math.abs(b) <= half) out.push({ cell, bit: 1 << slot, a, b });
      }
    }
  }
  return out;
}

describe('the Glazier', () => {
  it('is chosen only once bought; choosing it mounts it where the player stands, and another tool steps off', () => {
    const sim = newSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(false);
    own(sim, { 'ride.unlock': 1, 'vac.unlock': 1 });
    sim.s.p.yaw = 0.7;
    const u = sim.s.p.u;
    const v = sim.s.p.v;
    sim.s.p.ve = 2;
    sim.s.p.hop = 0.3;
    sim.s.p.hopVel = 1;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    expect(sim.s.p.tool).toBe(TOOL_RIDE);
    expect(sim.s.p.u).toBe(u);
    expect(sim.s.p.v).toBe(v);
    expect(sim.s.p.rideYaw).toBe(0.7);
    expect(sim.s.p.rideV).toBe(0);
    expect(sim.s.p.ve).toBe(0);
    expect(sim.s.p.hop).toBe(0);
    // driving away, then stepping off: the player stands where the seat was, at rest
    drive(sim, 60, 1);
    const u1 = sim.s.p.u;
    const v1 = sim.s.p.v;
    expect(surfDist(u, v, u1, v1)).toBeGreaterThan(2);
    sim.s.hopperN = 50;
    sim.s.hopperMc = 50_000;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    expect(sim.s.p.u).toBe(u1);
    expect(sim.s.p.v).toBe(v1);
    expect(sim.s.p.ve).toBe(0);
    expect(sim.s.p.vs).toBe(0);
    expect(sim.s.p.rideV).toBe(0);
    // the Glazier is never left behind: its hopper goes with the player
    expect(sim.s.hopperN).toBe(50);
    expect(eventsOf(sim, 'tool').map((e) => e.tool)).toEqual([TOOL_RIDE, TOOL_VAC]);
  });

  it('drives: the throttle reaches top speed, reverse is capped, and it steers at its turning rate', () => {
    const sim = rideSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    drive(sim, 60, 1);
    expect(sim.s.p.rideV).toBeCloseTo(sim.d.rideSpeed, 9);
    drive(sim, 120, -1);
    expect(sim.s.p.rideV).toBeCloseTo(-TOOL_TUNING.rideReverse * sim.d.rideSpeed, 9);
    drive(sim, 120, 0);
    expect(sim.s.p.rideV).toBe(0);
    // turning right for half a second, standing still: the heading turns clockwise at the turning rate
    const y0 = sim.s.p.rideYaw;
    const u = sim.s.p.u;
    drive(sim, 30, 0, 1);
    expect(wrapPi(sim.s.p.rideYaw - y0)).toBeCloseTo(-0.5 * TOOL_TUNING.rideTurnRate, 9);
    expect(sim.s.p.u).toBe(u);
    // the camera is free: looking elsewhere does not steer
    const f: InputFrame = { mf: 1, ms: 0, yaw: 2.5, aimYaw: 2.5, aimPitch: -0.4, buttons: 0 };
    const y1 = sim.s.p.rideYaw;
    for (let i = 0; i < 30; i++) step(sim, f);
    expect(sim.s.p.rideYaw).toBe(y1);
    // and a speed level is felt
    const top = sim.d.rideSpeed;
    own(sim, { 'ride.speed': 1 });
    expect(sim.d.rideSpeed).toBeGreaterThanOrEqual(top * 1.1 - 1e-9);
  });

  it('clears the strip it drives over, deck width by distance, and nothing beside it', () => {
    const sim = rideSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    // parked, the deck clears the footprint it was set down on
    drive(sim, 1, 0);
    const u0 = sim.s.p.u;
    const v0 = sim.s.p.v;
    const halfW = sim.d.deckWidth / 2;
    const near = alongPath(sim, u0, v0, 25, halfW + 1);
    drive(sim, 180, 1);
    const went = surfDist(u0, v0, sim.s.p.u, sim.s.p.v);
    expect(went).toBeGreaterThan(11);
    const ahead = TOOL_TUNING.deckAhead;
    const halfD = TOOL_TUNING.deckDepth / 2;
    const gone = (x: { cell: number; bit: number }): boolean => (sim.s.rem[x.cell] & x.bit) === 0;
    const eps = 1e-6;
    // inside the swept strip: all gone; beside it or ahead of it: all there
    const inside = near.filter((x) => x.a >= ahead - halfD + eps && x.a <= went + ahead + halfD - eps && Math.abs(x.b) <= halfW - eps);
    const outside = near.filter((x) => x.a < ahead - halfD - eps || x.a > went + ahead + halfD + eps || Math.abs(x.b) > halfW + eps);
    expect(inside.length).toBeGreaterThan(3000);
    expect(inside.every(gone)).toBe(true);
    expect(outside.some(gone)).toBe(false);
    // so it took about width x (distance + depth) x density, all into the hopper
    const n = sim.s.removedBy[SRC_RIDE];
    const expected = sim.d.deckWidth * (went + TOOL_TUNING.deckDepth) * DENSITY;
    expect(n / expected).toBeGreaterThan(0.94);
    expect(n / expected).toBeLessThan(1.06);
    // all of it into the hopper, but for a Clean Sweep's stragglers, which are paid at once
    const swept = eventsOf(sim, 'tileDone').reduce((a, e) => a + (e.src === SRC_RIDE ? e.n : 0), 0);
    expect(sim.s.hopperN).toBe(n - swept);
    expect(sim.s.hopperMc).toBeGreaterThan(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('turning at speed leaves no gaps', () => {
    const sim = rideSim(40, { 'ride.speed': 5, 'ride.deck': 6 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    drive(sim, 40, 1);
    // a full-lock turn at top speed: every sprinkle the deck's outer corner passed over is gone
    const before = sim.s.removedBy[SRC_RIDE];
    const corners: { u: number; v: number }[] = [];
    const f: InputFrame = { mf: 1, ms: 1, yaw: 0, aimYaw: 0, aimPitch: -0.4, buttons: 0 };
    for (let i = 0; i < 60; i++) {
      step(sim, f);
      const p = sim.s.p;
      const ring = ringAt(p.v);
      const a = TOOL_TUNING.deckAhead;
      const b = -sim.d.deckWidth / 2 + 0.15; // just inside the outer (left-hand) end
      const x = a * Math.cos(p.rideYaw) - b * Math.sin(p.rideYaw);
      const y = a * Math.sin(p.rideYaw) + b * Math.cos(p.rideYaw);
      corners.push({ u: p.u + x / ring, v: p.v + y / R_TUBE });
    }
    expect(sim.s.removedBy[SRC_RIDE] - before).toBeGreaterThan(0);
    // between consecutive corner positions the deck moved less than its depth
    for (let i = 1; i < corners.length; i++) {
      expect(surfDist(corners[i - 1].u, corners[i - 1].v, corners[i].u, corners[i].v)).toBeLessThan(TOOL_TUNING.deckDepth);
    }
    // and nothing survives within 0.1 m of where the corner went
    let left = 0;
    for (const c of corners) {
      const ring = ringAt(c.v);
      const ci = Math.floor(c.u / DU);
      const cj = Math.floor((c.v + V_MAX) / DV);
      for (let dj = -2; dj <= 2; dj++) {
        for (let di = -2; di <= 2; di++) {
          const cell = ((cj + dj) << GU_SHIFT) | ((ci + di) & GU_MASK);
          const m = sim.s.rem[cell];
          for (let slot = 0; slot < 16; slot++) {
            if ((m & (1 << slot)) === 0) continue;
            const h = slotHash(cell, slot);
            const dx = wrapPi(slotU(cell, slot, h) - c.u) * ring;
            const dy = (slotV(cell, slot, h) - c.v) * R_TUBE;
            if (dx * dx + dy * dy < 0.01) left++;
          }
        }
      }
    }
    expect(left).toBe(0);
    expect(CELL_H).toBeLessThan(TOOL_TUNING.deckDepth);
  });

  it('its raw rate is deck width x speed x density', () => {
    const sim = rideSim();
    expect(rawRate(TOOL_RIDE, sim.d)).toBeCloseTo(sim.d.deckWidth * sim.d.rideSpeed * DENSITY, 9);
    expect(sim.d.deckWidth).toBe(2.5);
    expect(sim.d.rideSpeed).toBe(4.5);
  });

  it('puts the hand tools away while driving', () => {
    const sim = rideSim(7);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    // set down, the deck clears its footprint: that is work
    drive(sim, 1, 0);
    expect(sim.s.p.lastUse).toBe(0);
    drive(sim, 60, 0, 0, BTN_USE);
    expect(sim.s.removedBy[SRC_TWEEZERS]).toBe(0);
    expect(sim.aim.ok).toBe(false);
    // holding the button while parked is not
    expect(sim.s.p.lastUse).toBe(0);
    expect(sim.s.p.tool).toBe(TOOL_RIDE);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_TWEEZERS })).toBe(true);
  });

  it('fills its hopper; a full hopper stops the deck and says so', () => {
    const sim = rideSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    const cap = sim.d.hopperCap;
    expect(cap).toBe(20_000);
    sim.s.hopperN = cap - 10;
    sim.s.hopperMc = (cap - 10) * sim.valTool[1];
    // keep the counter honest: those sprinkles came off somewhere (a test-only shortcut is fine
    // here, since only the hopper's limit is under test)
    sim.ev.length = 0;
    drive(sim, 120, 1);
    expect(sim.s.hopperN).toBe(cap);
    expect(sim.s.removedBy[SRC_RIDE]).toBe(10);
    expect(eventsOf(sim, 'hopperFull').length).toBe(1);
    expect(eventsOf(sim, 'blocked').some((e) => e.why === 'hopper')).toBe(true);
  });

  it('unloads itself near an inlet, paid as it goes, with nobody pressing anything', () => {
    const sim = rideSim(6);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    const chute = sim.s.inlets[0];
    expect(surfDist(sim.s.p.u, sim.s.p.v, chute.u, chute.v)).toBeLessThan(TOOL_TUNING.rideUnloadRange);
    sim.s.hopperN = 5000;
    sim.s.hopperMc = 5000 * 777;
    const money = sim.s.money;
    sim.ev.length = 0;
    drive(sim, 60, 0);
    // what the deck cleared where it was set down went into the hopper too
    const deck = sim.s.removedBy[SRC_RIDE];
    expect(deck).toBeGreaterThan(0);
    expect(sim.s.hopperN).toBe(5000 + deck - TOOL_TUNING.rideUnloadRate);
    expect(eventsOf(sim, 'unloadStart')).toEqual([{ t: 'unloadStart', inlet: 0 }]);
    drive(sim, 30, 0);
    expect(sim.s.hopperN).toBe(0);
    expect(sim.s.hopperMc).toBe(0);
    const worth = 5000 * 777 + sim.s.valueBy[SRC_RIDE];
    expect(sim.s.money - money).toBe(worth);
    expect(eventsOf(sim, 'unloadEnd')).toEqual([{ t: 'unloadEnd', inlet: 0, n: 5000 + deck, mc: worth }]);
    expect(sim.s.unloadInlet).toBe(-1);
    // out of range it keeps its load
    const far = rideSim(30);
    expect(applyCommand(far, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    drive(far, 1, 0);
    const kept = far.s.hopperN + 100;
    far.s.hopperN = kept;
    far.s.hopperMc += 100_000;
    drive(far, 60, 0);
    expect(far.s.hopperN).toBe(kept);
    // and stepping off is not unloading: the load waits for the next ride
    const off = rideSim(6);
    expect(applyCommand(off, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    off.s.hopperN = 100;
    off.s.hopperMc = 100_000;
    expect(applyCommand(off, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    drive(off, 60, 0);
    expect(off.s.hopperN).toBe(100);
  });

  it('hooked up, what the deck takes is paid at once and the hopper is left as it was', () => {
    const sim = rideSim(9, { 'carry.instant': 1, 'carry.hookup': 1 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    // facing away from the Pass, so the deck stays on open glaze within the hookup's range
    const money = sim.s.money;
    drive(sim, 30, 1);
    expect(sim.hooked).toBe(0);
    const n = sim.s.removedBy[SRC_RIDE];
    expect(n).toBeGreaterThan(100);
    expect(sim.s.hopperN).toBe(0);
    expect(sim.s.money - money).toBe(sim.s.valueBy[SRC_RIDE]);
    assertConservation(sim);
  });

  it('never takes the last sprinkle, and stops at an uncertified zone', () => {
    const sim = rideSim(30, { 'ride.deck': 6 });
    const w = sim.world;
    const h = slotHash(w.lastCell, w.lastSlot);
    const lu = slotU(w.lastCell, w.lastSlot, h);
    const lv = slotV(w.lastCell, w.lastSlot, h);
    sim.s.p.u = lu - 5 / ringAt(lv);
    sim.s.p.v = lv;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    drive(sim, 120, 1);
    expect(surfDist(lu, lv, sim.s.p.u, sim.s.p.v)).toBeGreaterThan(2);
    expect(sim.s.removedBy[SRC_RIDE]).toBeGreaterThan(1000);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    assertConservation(sim);
    // a zone without its certificate: the deck passes over it and says why
    const un = rideSim(30);
    for (let z = 2; z < un.s.zoneCert.length; z++) un.s.zoneCert[z] = 0;
    expect(applyCommand(un, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    un.ev.length = 0;
    drive(un, 120, 1);
    expect(un.s.removedBy[SRC_RIDE]).toBe(0);
    expect(eventsOf(un, 'blocked').some((e) => e.why === 'cert')).toBe(true);
  });

  it('stops at the frosting edge', () => {
    const sim = rideSim(30);
    sim.s.p.v = V_MAX - 4 / R_TUBE;
    sim.s.p.yaw = Math.PI / 2;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    drive(sim, 180, 1);
    expect(sim.s.p.v).toBeLessThanOrEqual(V_MAX - TOOL_TUNING.edgeMargin / R_TUBE + 1e-12);
    expect(Math.abs(sim.s.p.rideV)).toBeLessThan(0.2);
    assertHealthy(sim);
  });

  it('picking up the inlet it unloads into ends the unload and keeps the indices right', () => {
    const sim = rideSim(30, { 'carry.apron': 4, 'legs.permits': 2 });
    const p = sim.s.p;
    // two placed inlets: one far off, one right beside the seat
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: p.u + 20 / ringAt(p.v), v: p.v })).toBe(true);
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: p.u - 3 / ringAt(p.v), v: p.v })).toBe(true);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    sim.s.hopperN = 9000;
    sim.s.hopperMc = 9_000_000;
    drive(sim, 10, 0);
    expect(sim.s.unloadInlet).toBe(2);
    // picking up the far one moves the near one down a place; the unload follows it
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: 1 })).toBe(true);
    expect(sim.s.unloadInlet).toBe(1);
    drive(sim, 1, 0);
    expect(eventsOf(sim, 'unloadEnd')).toEqual([]);
    // picking up the one it unloads into ends that unload
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: 1 })).toBe(true);
    expect(sim.s.unloadInlet).toBe(-1);
    expect(eventsOf(sim, 'unloadEnd').length).toBe(1);
    expect(sim.hooked).toBe(-1);
  });
});
