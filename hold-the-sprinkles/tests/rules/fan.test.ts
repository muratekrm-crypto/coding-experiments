// The Fan Remote: a gust called along the aim scours a long swath, paid at
// once; a cooldown, not a resource. It stops at the frosting's edge (or comes
// back once with the fanBounce perk), at an uncertified zone, and never takes
// the last sprinkle.

import { describe, expect, it } from 'vitest';
import { TOOL_FAN, TOOL_RIDE, TOOL_TUNING } from '../../src/content/tools.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { DENSITY, DU, DV, GU_MASK, GU_SHIFT, GV, R_TUBE, V_MAX, ringAt, slotHash, slotU, slotV, tileOfCell } from '../../src/sim/geom.ts';
import { BTN_GUST, BTN_USE, SRC_FAN, TICK_HZ, applyCommand, rawRate, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, eventsOf, newSim, own } from './helpers.ts';

/** Every zone certified, the fan owned, the player `metres` from the Pass along the ring, aiming along +u. */
function fanSim(metres = 30, extra: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { 'vac.unlock': 1, 'ride.unlock': 1, 'ride.deck': 3, 'fan.unlock': 1, ...extra });
  for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
  const chute = sim.s.inlets[0];
  sim.s.p.u = chute.u + metres / ringAt(chute.v);
  sim.s.p.v = chute.v;
  sim.s.p.yaw = 0;
  sim.s.p.aimYaw = 0;
  return sim;
}

function frame(sim: Sim, buttons: number, aimYaw = sim.s.p.aimYaw): InputFrame {
  return { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw, aimPitch: -0.4, buttons };
}

function hold(sim: Sim, ticks: number, buttons = 0): void {
  for (let i = 0; i < ticks; i++) step(sim, frame(sim, buttons));
}

/** Ticks a gust of length `len` takes to blow itself out, and a few more. */
const GUST_TICKS = Math.ceil(TOOL_TUNING.gustTravel * TICK_HZ) + 3;

/** Original sprinkles around the straight +u swath from (u0, v0): metres along (a) and across (b). */
function aroundSwath(sim: Sim, u0: number, v0: number, len: number, half: number): { cell: number; bit: number; a: number; b: number }[] {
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
        if (a >= -2 && a <= len + 2 && Math.abs(b) <= half) out.push({ cell, bit: 1 << slot, a, b });
      }
    }
  }
  return out;
}

describe('the Fan Remote', () => {
  it('calls nothing until it is bought; then the gust key calls a gust along the aim and starts the cooldown', () => {
    const sim = fanSim();
    own(sim, { 'fan.unlock': 0 });
    hold(sim, 2, BTN_GUST);
    expect(sim.s.gust).toBeNull();
    expect(eventsOf(sim, 'gust')).toHaveLength(0);
    own(sim, { 'fan.unlock': 1 });
    hold(sim, 1, 0);
    sim.ev.length = 0;
    hold(sim, 1, BTN_GUST);
    const g = eventsOf(sim, 'gust');
    expect(g).toHaveLength(1);
    expect(g[0].len).toBe(sim.d.gustLength);
    expect(g[0].wid).toBe(sim.d.gustWidth);
    expect(sim.s.gusts).toBe(1);
    expect(sim.s.fanCd).toBeGreaterThan(sim.d.fanCooldown - 0.1);
    // it starts gustStart ahead along the aim
    const p = sim.s.p;
    expect(wrapPi(g[0].u - p.u) * ringAt(p.v)).toBeCloseTo(TOOL_TUNING.gustStart, 6);
    expect(g[0].v).toBeCloseTo(p.v, 9);
  });

  it('clears exactly its swath, ahead along the aim, as wide as the gust, and pays at once', () => {
    const sim = fanSim(30);
    const p = sim.s.p;
    const u0 = p.u + TOOL_TUNING.gustStart / ringAt(p.v);
    const v0 = p.v;
    const L = sim.d.gustLength;
    const W = sim.d.gustWidth;
    const pts = aroundSwath(sim, u0, v0, L, W / 2 + 1);
    const earned0 = sim.s.earned;
    const pouch0 = sim.s.pouchN;
    hold(sim, 1, BTN_GUST);
    hold(sim, GUST_TICKS, 0);
    expect(sim.s.gust).toBeNull();
    const end = eventsOf(sim, 'gustEnd');
    expect(end).toHaveLength(1);
    expect(end[0].why).toBe('done');
    // inside (a margin for the cell judgement aside): all gone; outside, on tiles not swept: all there
    let inside = 0;
    for (const q of pts) {
      const on = (sim.s.rem[q.cell] & q.bit) !== 0;
      if (q.a > 0.05 && q.a < L - 0.05 && Math.abs(q.b) < W / 2 - 0.05) {
        inside++;
        expect(on, `a ${q.a.toFixed(2)} b ${q.b.toFixed(2)}`).toBe(false);
      } else if ((q.a < -0.1 || q.a > L + 0.1 || Math.abs(q.b) > W / 2 + 0.1) && sim.s.tileDone[tileOfCell(q.cell)] === 0) {
        expect(on, `a ${q.a.toFixed(2)} b ${q.b.toFixed(2)}`).toBe(true);
      }
    }
    // about length x width x density: the swath was fresh frosting
    expect(inside).toBeGreaterThan(0.9 * L * W * DENSITY);
    expect(end[0].n).toBe(sim.s.removedBy[SRC_FAN]);
    expect(end[0].n).toBeGreaterThanOrEqual(inside);
    // paid at once (Clean Sweep's stragglers and bonuses included), nothing in the pouch
    expect(sim.s.pouchN).toBe(pouch0);
    expect(sim.s.earned - earned0).toBe(end[0].mc);
    expect(sim.s.valueBy[SRC_FAN]).toBe(end[0].mc);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('travels its length in gustTravel seconds, whatever its length', () => {
    for (const extra of [{}, { 'fan.length': 2 }] as Record<string, number>[]) {
      const sim = fanSim(30, extra);
      hold(sim, 1, BTN_GUST);
      let ticks = 1;
      while (sim.s.gust !== null && ticks < 1000) {
        hold(sim, 1, 0);
        ticks++;
      }
      expect(Math.abs(ticks - TOOL_TUNING.gustTravel * TICK_HZ)).toBeLessThanOrEqual(2);
    }
  });

  it('refuses a call while it cools down, saying so, and calls again once it is cool', () => {
    const sim = fanSim();
    hold(sim, 1, BTN_GUST);
    hold(sim, 30, 0);
    sim.ev.length = 0;
    hold(sim, 1, BTN_GUST);
    expect(eventsOf(sim, 'blocked').map((e) => e.why)).toEqual(['cooldown']);
    expect(eventsOf(sim, 'gust')).toHaveLength(0);
    expect(sim.s.gusts).toBe(1);
    hold(sim, Math.ceil(sim.d.fanCooldown * TICK_HZ), 0);
    expect(sim.s.fanCd).toBe(0);
    hold(sim, 1, BTN_GUST);
    expect(sim.s.gusts).toBe(2);
  });

  it('is called with the use button with the remote in hand, or from the Glazier\'s seat; held, it calls again when cool', () => {
    const sim = fanSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_FAN })).toBe(true);
    hold(sim, 1, 0);
    hold(sim, 1, BTN_USE);
    expect(sim.s.gusts).toBe(1);
    // held through two cooldowns: two more gusts, with no refusal while held
    sim.ev.length = 0;
    hold(sim, Math.ceil(2 * sim.d.fanCooldown * TICK_HZ) + 2, BTN_USE);
    expect(sim.s.gusts).toBe(3);
    expect(eventsOf(sim, 'blocked')).toHaveLength(0);
    // from the seat
    const ride = fanSim();
    expect(applyCommand(ride, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    hold(ride, 1, 0);
    hold(ride, 1, BTN_USE);
    expect(ride.s.gusts).toBe(1);
    // the gust key works with any tool in hand, the tweezers included
    const tw = fanSim();
    hold(tw, 1, BTN_GUST);
    expect(tw.s.gusts).toBe(1);
  });

  it('dies at the frosting\'s edge; with the fanBounce perk it comes back once', () => {
    for (const bounce of [false, true]) {
      const sim = fanSim(30);
      // aim straight across the tube toward the edge, starting near it
      sim.s.p.v = V_MAX - 8 / R_TUBE;
      sim.s.p.aimYaw = Math.PI / 2;
      if (bounce) {
        sim.d.fanBounce = 1;
      }
      hold(sim, 1, BTN_GUST);
      expect(sim.s.gusts).toBe(1);
      let n = 0;
      while (sim.s.gust !== null && n < 1000) {
        hold(sim, 1, 0);
        if (bounce) sim.d.fanBounce = 1;
        n++;
      }
      const end = eventsOf(sim, 'gustEnd');
      expect(end).toHaveLength(1);
      expect(eventsOf(sim, 'gustBounce')).toHaveLength(bounce ? 1 : 0);
      expect(end[0].why).toBe(bounce ? 'done' : 'edge');
      assertConservation(sim);
    }
  });

  it('refuses to start off the frosting or on uncertified glaze, and stops at an uncertified zone', () => {
    const sim = fanSim(30);
    sim.s.p.v = V_MAX - 1 / R_TUBE;
    sim.s.p.aimYaw = Math.PI / 2;
    hold(sim, 1, BTN_GUST);
    expect(sim.s.gusts).toBe(0);
    expect(eventsOf(sim, 'blocked').map((e) => e.why)).toEqual(['edge']);
    // only zone 1 certified: a gust from inside it toward the border dies at the border
    const z = newSim();
    own(z, { 'fan.unlock': 1 });
    const chute = z.s.inlets[0];
    z.s.p.u = chute.u;
    z.s.p.v = chute.v;
    z.s.p.aimYaw = 0;
    hold(z, 1, BTN_GUST);
    expect(z.s.gusts).toBe(1);
    hold(z, GUST_TICKS, 0);
    const end = eventsOf(z, 'gustEnd');
    expect(end).toHaveLength(1);
    expect(end[0].why).toBe('border');
    // nothing outside zone 1 was taken
    for (let zone = 2; zone < z.s.zoneRem.length; zone++) expect(z.s.zoneRem[zone]).toBe(z.world.zoneStart[zone]);
    assertConservation(z);
  });

  it('leaves the last sprinkle alone', () => {
    const sim = newSim();
    own(sim, { 'fan.unlock': 1, 'fan.width': 2 });
    const w = sim.world;
    const h = slotHash(w.lastCell, w.lastSlot);
    const lu = slotU(w.lastCell, w.lastSlot, h);
    const lv = slotV(w.lastCell, w.lastSlot, h);
    // stand 5 m short of it along +u and blow over it
    sim.s.p.u = lu - (TOOL_TUNING.gustStart + 2) / ringAt(lv);
    sim.s.p.v = lv;
    sim.s.p.aimYaw = 0;
    hold(sim, 1, BTN_GUST);
    hold(sim, GUST_TICKS, 0);
    expect(sim.s.removedBy[SRC_FAN]).toBeGreaterThan(0);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    expect(sim.s.lastAlive).toBe(1);
  });

  it('blows on while its caller rides a tube, and its raw rate is its swath over its cooldown', () => {
    const sim = fanSim(30);
    hold(sim, 1, BTN_GUST);
    // a trip starts mid-gust (a test-only shortcut: the trip as a tube ride would set it)
    sim.s.p.travelT = 200;
    sim.s.p.travelU = sim.s.p.u;
    sim.s.p.travelV = sim.s.p.v;
    hold(sim, GUST_TICKS, 0);
    expect(eventsOf(sim, 'gustEnd')).toHaveLength(1);
    expect(sim.s.removedBy[SRC_FAN]).toBeGreaterThan(0.9 * sim.d.gustLength * sim.d.gustWidth * DENSITY);
    expect(rawRate(TOOL_FAN, sim.d)).toBeCloseTo((sim.d.gustLength * sim.d.gustWidth * DENSITY) / sim.d.fanCooldown, 6);
  });
});
