// The Fan Remote: a gust touches down at the reticle's point on the glaze,
// within the fan's reach, and scours a long swath from there straight on away
// from the player (for a point at the feet, the way the player faces), paid at
// once; a cooldown, not a resource. A point beyond reach, off the frosting, in
// an uncertified zone or at no glaze at all is refused, and costs nothing. The
// swath stops at an uncertified zone, dies at the frosting's edge (or comes
// back once with the fanBounce perk), and never takes the last sprinkle.

import { describe, expect, it } from 'vitest';
import { TOOL_FAN, TOOL_RIDE, TOOL_TUNING } from '../../src/content/tools.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { DENSITY, DU, DV, GU_MASK, GU_SHIFT, GV, R_TUBE, TU, V_MAX, aimAngles, ringAt, slotHash, slotU, slotV, surfDist, tileAt, tileOfCell } from '../../src/sim/geom.ts';
import { BTN_GUST, BTN_USE, SRC_FAN, TICK_HZ, applyCommand, fanEye, hashState, newGustPlan, planGust, rawRate, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, eventsOf, newSim, own } from './helpers.ts';

/** Every zone certified, the fan owned, the player `metres` from the Pass along the ring, facing along +u. */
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

/** The aim (yaw, pitch) at the glaze `along` metres ahead along +u and `across` metres toward +v of the player. */
function aimAt(sim: Sim, along: number, across: number): { yaw: number; pitch: number; u: number; v: number } {
  const p = sim.s.p;
  const u = p.u + along / ringAt(p.v);
  const v = p.v + across / R_TUBE;
  const out = [0, 0];
  aimAngles(p.u, p.v, fanEye(sim), u, v, out);
  return { yaw: out[0], pitch: out[1], u, v };
}

/** A frame with these buttons, facing `yaw` (the camera; also the way the player goes on foot) and aimed at (aimYaw, aimPitch). */
function frame(buttons: number, yaw: number, aimYaw: number, aimPitch: number): InputFrame {
  return { mf: 0, ms: 0, yaw, aimYaw, aimPitch, buttons };
}

/** Hold still for `ticks` ticks, facing +u, aimed as given (by default straight ahead and down at the feet). */
function hold(sim: Sim, ticks: number, buttons = 0, aim: { yaw: number; pitch: number } = { yaw: 0, pitch: -1.2 }): void {
  for (let i = 0; i < ticks; i++) step(sim, frame(buttons, 0, aim.yaw, aim.pitch));
}

/** Ticks a gust takes to blow itself out, and a few more. */
const GUST_TICKS = Math.ceil(TOOL_TUNING.gustTravel * TICK_HZ) + 3;

/**
 * Original sprinkles round the swath that starts at (u0, v0) and runs along `yaw`: metres along it from its
 * start (a, from -2 to len + 2) and across it (b, within `side`), each measured where the sprinkle lies.
 */
function aroundSwath(sim: Sim, u0: number, v0: number, yaw: number, len: number, side: number): { cell: number; bit: number; a: number; b: number }[] {
  const out: { cell: number; bit: number; a: number; b: number }[] = [];
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const reach = len + side + 2;
  const j0 = Math.floor((v0 - reach / R_TUBE + V_MAX) / DV);
  const j1 = Math.floor((v0 + reach / R_TUBE + V_MAX) / DV);
  for (let j = Math.max(0, j0); j <= Math.min(GV - 1, j1); j++) {
    const ring = ringAt(-V_MAX + (j + 0.5) * DV);
    const i0 = Math.floor((u0 - reach / ring) / DU);
    const i1 = Math.floor((u0 + reach / ring) / DU) + 1;
    for (let i = i0; i <= i1; i++) {
      const cell = (j << GU_SHIFT) | (i & GU_MASK);
      const m = sim.world.orig[cell];
      for (let slot = 0; slot < 16; slot++) {
        if ((m & (1 << slot)) === 0) continue;
        const h = slotHash(cell, slot);
        const sv = slotV(cell, slot, h);
        const dx = wrapPi(slotU(cell, slot, h) - u0) * ringAt(sv);
        const dy = (sv - v0) * R_TUBE;
        const a = dx * cy + dy * sy;
        const b = -dx * sy + dy * cy;
        if (a >= -2 && a <= len + 2 && Math.abs(b) <= side) out.push({ cell, bit: 1 << slot, a, b });
      }
    }
  }
  return out;
}

/** Every sprinkle in a disc of `r` metres round (u, v) still there? */
function untouched(sim: Sim, u: number, v: number, r: number): boolean {
  for (const q of aroundSwath(sim, u, v, 0, 0, r)) {
    if (Math.hypot(q.a, q.b) <= r && (sim.s.rem[q.cell] & q.bit) === 0) return false;
  }
  return true;
}

describe('the Fan Remote', () => {
  it('calls nothing until it is bought; then the gust key calls a gust that touches down at the reticle\'s point and starts the cooldown', () => {
    const sim = fanSim();
    own(sim, { 'fan.unlock': 0 });
    const aim = aimAt(sim, 12, 0);
    hold(sim, 2, BTN_GUST, aim);
    expect(sim.s.gust).toBeNull();
    expect(eventsOf(sim, 'gust')).toHaveLength(0);
    own(sim, { 'fan.unlock': 1 });
    hold(sim, 1, 0, aim);
    sim.ev.length = 0;
    hold(sim, 1, BTN_GUST, aim);
    const g = eventsOf(sim, 'gust');
    expect(g).toHaveLength(1);
    expect(g[0].len).toBe(sim.d.gustLength);
    expect(g[0].run).toBe(sim.d.gustLength);
    expect(g[0].wid).toBe(sim.d.gustWidth);
    expect(sim.s.gusts).toBe(1);
    expect(sim.s.fanCd).toBeGreaterThan(sim.d.fanCooldown - 0.1);
    // it touches down where the aim meets the glaze, 12 m ahead, and runs on away from the player
    expect(surfDist(g[0].u, g[0].v, aim.u, aim.v)).toBeLessThan(0.05);
    expect(g[0].yaw).toBeCloseTo(0, 3);
  });

  it('scours exactly its swath, from the point on away from the player, as wide as the gust, and pays at once', () => {
    const sim = fanSim(30);
    const p = sim.s.p;
    const L = sim.d.gustLength;
    const W = sim.d.gustWidth;
    // facing +u, pointing 10 m off to the side (toward +v): the swath runs on across the tube from there
    const aim = aimAt(sim, 0, 10);
    const u0 = p.u;
    const v0 = p.v;
    const earned0 = sim.s.earned;
    const pouch0 = sim.s.pouchN;
    hold(sim, 1, BTN_GUST, aim);
    const g = eventsOf(sim, 'gust');
    expect(surfDist(g[0].u, g[0].v, aim.u, aim.v)).toBeLessThan(0.05);
    expect(g[0].yaw).toBeCloseTo(Math.PI / 2, 3);
    const pts = aroundSwath(sim, g[0].u, g[0].v, g[0].yaw, L, W / 2 + 1);
    hold(sim, GUST_TICKS, 0, aim);
    expect(sim.s.gust).toBeNull();
    const end = eventsOf(sim, 'gustEnd');
    expect(end).toHaveLength(1);
    expect(end[0].why).toBe('done');
    // inside (a margin for the cell judgement aside): all gone; outside, on tiles not swept and away from
    // the popping candy the gust lit (a chain takes the cells round each piece it reaches): all there
    const popped = new Set(eventsOf(sim, 'pop').map((e) => tileOfCell(e.cell)));
    const nearPop = (cell: number): boolean => {
      const t = tileOfCell(cell);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (popped.has(t + dj * TU + di)) return true;
      return false;
    };
    let inside = 0;
    for (const q of pts) {
      const on = (sim.s.rem[q.cell] & q.bit) !== 0;
      if (q.a > 0.05 && q.a < L - 0.05 && Math.abs(q.b) < W / 2 - 0.05) {
        inside++;
        expect(on, `a ${q.a.toFixed(2)} b ${q.b.toFixed(2)}`).toBe(false);
      } else if ((q.a < -0.1 || q.a > L + 0.1 || Math.abs(q.b) > W / 2 + 0.1) && sim.s.tileDone[tileOfCell(q.cell)] === 0 && !nearPop(q.cell)) {
        expect(on, `a ${q.a.toFixed(2)} b ${q.b.toFixed(2)}`).toBe(true);
      }
    }
    // about length x width x density: the swath was fresh frosting
    expect(inside).toBeGreaterThan(0.9 * L * W * DENSITY);
    // the ground round the player is untouched: the gust landed away from them
    expect(untouched(sim, u0, v0, 6)).toBe(true);
    expect(end[0].n).toBeGreaterThanOrEqual(inside);
    // the popping candy it lit pops on: then all it took is the gust's tally, its chains' and what Clean
    // Sweep finished round their blasts (credited to the fan as well); all of it paid at once, nothing in the pouch
    for (let k = 0; k < 600 && sim.s.pops.length > 0; k++) hold(sim, 1, 0, aim);
    expect(sim.s.pops).toHaveLength(0);
    const chains = eventsOf(sim, 'chain').filter((c) => c.src === SRC_FAN);
    const swept = eventsOf(sim, 'tileDone').filter((e) => e.src === SRC_FAN).reduce((a, e) => a + e.n, 0);
    const lit = end[0].n + chains.reduce((a, c) => a + c.removed, 0);
    expect(sim.s.removedBy[SRC_FAN]).toBeGreaterThanOrEqual(lit);
    expect(sim.s.removedBy[SRC_FAN] - lit).toBeLessThanOrEqual(swept);
    expect(sim.s.valueBy[SRC_FAN]).toBeGreaterThanOrEqual(end[0].mc + chains.reduce((a, c) => a + c.mc, 0));
    expect(sim.s.pouchN).toBe(pouch0);
    expect(sim.s.earned - earned0).toBe(sim.s.valueBy[SRC_FAN]);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('from the Glazier\'s seat it is aimed from the seat and runs away from the Glazier, whatever its heading; at the feet, along the heading', () => {
    const sim = fanSim(30);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    hold(sim, 1, 0);
    expect(sim.s.p.rideYaw).toBeCloseTo(0, 9);
    // it is aimed from the seat's height, as the reticle behind the Glazier is
    expect(fanEye(sim)).toBe(TOOL_TUNING.seatEye);
    // the camera turned to look left (toward +v), the reticle 8 m off the Glazier's side: it runs out to the side
    const aim = aimAt(sim, 0, 8);
    step(sim, frame(BTN_GUST, Math.PI / 2, aim.yaw, aim.pitch));
    const g = eventsOf(sim, 'gust');
    expect(g).toHaveLength(1);
    expect(surfDist(g[0].u, g[0].v, aim.u, aim.v)).toBeLessThan(0.05);
    expect(g[0].yaw).toBeCloseTo(Math.PI / 2, 3);
    // a point at the Glazier's own wheels: along its heading
    const feet = fanSim(30);
    expect(applyCommand(feet, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    hold(feet, 1, 0);
    const down = aimAt(feet, 0.3, 0.2);
    const plan = newGustPlan();
    expect(planGust(feet, down.yaw, down.pitch, plan)).toBe(true);
    expect(plan.yaw).toBeCloseTo(feet.s.p.rideYaw, 9);
  });

  it('travels its length in gustTravel seconds, whatever its length', () => {
    for (const extra of [{}, { 'fan.length': 2 }] as Record<string, number>[]) {
      const sim = fanSim(30, extra);
      const aim = aimAt(sim, 5, 0);
      hold(sim, 1, BTN_GUST, aim);
      let ticks = 1;
      while (sim.s.gust !== null && ticks < 1000) {
        hold(sim, 1, 0, aim);
        ticks++;
      }
      expect(Math.abs(ticks - TOOL_TUNING.gustTravel * TICK_HZ)).toBeLessThanOrEqual(2);
    }
  });

  it('refuses a call while it cools down, saying so, and calls again once it is cool', () => {
    const sim = fanSim();
    const aim = aimAt(sim, 5, 0);
    hold(sim, 1, BTN_GUST, aim);
    hold(sim, 30, 0, aim);
    sim.ev.length = 0;
    hold(sim, 1, BTN_GUST, aim);
    expect(eventsOf(sim, 'blocked').map((e) => e.why)).toEqual(['cooldown']);
    expect(eventsOf(sim, 'gust')).toHaveLength(0);
    expect(sim.s.gusts).toBe(1);
    hold(sim, Math.ceil(sim.d.fanCooldown * TICK_HZ), 0, aim);
    expect(sim.s.fanCd).toBe(0);
    hold(sim, 1, BTN_GUST, aim);
    expect(sim.s.gusts).toBe(2);
  });

  it('refuses a point beyond its reach, no glaze at all, ground off the frosting and an uncertified zone, and spends nothing', () => {
    const cases: [string, (sim: Sim) => { yaw: number; pitch: number }][] = [
      // 30 m ahead along the crest: glaze, but beyond the reach
      ['far', (sim) => aimAt(sim, TOOL_TUNING.gustReach + 10, 0)],
      // straight up at the ceiling
      ['aim', () => ({ yaw: 0, pitch: 1.2 })],
    ];
    for (const [why, aimOf] of cases) {
      const sim = fanSim(30);
      const aim = aimOf(sim);
      hold(sim, 1, BTN_GUST, aim);
      expect(sim.s.gusts, why).toBe(0);
      expect(sim.s.fanCd, why).toBe(0);
      expect(eventsOf(sim, 'blocked').map((e) => e.why)).toEqual([why]);
    }
    // standing near the frosting's edge and pointing past it, at the bare side of the donut
    const edge = fanSim(30);
    edge.s.p.v = V_MAX - 3 / R_TUBE;
    const off = aimAt(edge, 0, 6);
    hold(edge, 1, BTN_GUST, off);
    expect(edge.s.gusts).toBe(0);
    expect(eventsOf(edge, 'blocked').map((e) => e.why)).toEqual(['edge']);
    // only zone 1 certified: a point out in zone 2
    const z = newSim();
    own(z, { 'fan.unlock': 1 });
    const chute = z.s.inlets[0];
    z.s.p.u = chute.u;
    z.s.p.v = chute.v;
    const far = aimAt(z, 15, 0);
    expect(z.world.tileZone[tileAt(far.u, far.v)]).not.toBe(1);
    hold(z, 1, BTN_GUST, far);
    expect(z.s.gusts).toBe(0);
    expect(eventsOf(z, 'blocked').map((e) => e.why)).toEqual(['cert']);
    // a held use button (the remote in hand) at nothing calls nothing and says so once, at the press
    const held = fanSim(30);
    expect(applyCommand(held, { t: 'tool', tool: TOOL_FAN })).toBe(true);
    hold(held, 1, 0);
    held.ev.length = 0;
    hold(held, 120, BTN_USE, { yaw: 0, pitch: 1.2 });
    expect(held.s.gusts).toBe(0);
    expect(eventsOf(held, 'blocked')).toHaveLength(1);
  });

  it('is called with the use button with the remote in hand, or from the Glazier\'s seat; held, it calls again when cool', () => {
    const sim = fanSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_FAN })).toBe(true);
    const aim = aimAt(sim, 5, 0);
    hold(sim, 1, 0, aim);
    hold(sim, 1, BTN_USE, aim);
    expect(sim.s.gusts).toBe(1);
    // held through two cooldowns: two more gusts, with no refusal while held
    sim.ev.length = 0;
    hold(sim, Math.ceil(2 * sim.d.fanCooldown * TICK_HZ) + 2, BTN_USE, aim);
    expect(sim.s.gusts).toBe(3);
    expect(eventsOf(sim, 'blocked')).toHaveLength(0);
    // from the seat
    const ride = fanSim();
    expect(applyCommand(ride, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    hold(ride, 1, 0);
    const raim = aimAt(ride, 6, -8);
    hold(ride, 1, BTN_USE, raim);
    expect(ride.s.gusts).toBe(1);
    // the gust key works with any tool in hand, the tweezers included
    const tw = fanSim();
    hold(tw, 1, BTN_GUST, aimAt(tw, 5, 0));
    expect(tw.s.gusts).toBe(1);
  });

  it('stops at an uncertified zone, and its plan says how far it will get', () => {
    // only zone 1 certified: a gust pointed a few metres from the chute, along +u
    const z = newSim();
    own(z, { 'fan.unlock': 1 });
    const chute = z.s.inlets[0];
    z.s.p.u = chute.u;
    z.s.p.v = chute.v;
    z.s.p.yaw = 0;
    const aim = aimAt(z, 3, 0);
    expect(z.world.tileZone[tileAt(aim.u, aim.v)]).toBe(1);
    const plan = newGustPlan();
    expect(planGust(z, aim.yaw, aim.pitch, plan)).toBe(true);
    // zone 1 is a patch about 9 m round the Pass: the swath is cut short
    expect(plan.len).toBeLessThan(z.d.gustLength / 2);
    hold(z, 1, BTN_GUST, aim);
    expect(z.s.gusts).toBe(1);
    const g = eventsOf(z, 'gust');
    expect(g[0].run).toBe(plan.len);
    hold(z, GUST_TICKS, 0, aim);
    const end = eventsOf(z, 'gustEnd');
    expect(end).toHaveLength(1);
    expect(end[0].why).toBe('border');
    expect(z.s.removedBy[SRC_FAN]).toBeGreaterThan(0);
    // nothing outside zone 1 was taken
    for (let zone = 2; zone < z.s.zoneRem.length; zone++) expect(z.s.zoneRem[zone]).toBe(z.world.zoneStart[zone]);
    assertConservation(z);
  });

  it('dies at the frosting\'s edge; with the fanBounce perk it comes back once', () => {
    for (const bounce of [false, true]) {
      const sim = fanSim(30);
      // near the edge, pointing 4 m toward it: the gust runs on into the edge
      sim.s.p.v = V_MAX - 12 / R_TUBE;
      if (bounce) sim.d.fanBounce = 1;
      const aim = aimAt(sim, 0, 4);
      hold(sim, 1, BTN_GUST, aim);
      expect(sim.s.gusts).toBe(1);
      expect(eventsOf(sim, 'gust')[0].run).toBeLessThan(sim.d.gustLength);
      let n = 0;
      while (sim.s.gust !== null && n < 1000) {
        hold(sim, 1, 0, aim);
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

  it('leaves the last sprinkle alone', () => {
    const sim = newSim();
    own(sim, { 'fan.unlock': 1, 'fan.width': 2 });
    const w = sim.world;
    const h = slotHash(w.lastCell, w.lastSlot);
    const lu = slotU(w.lastCell, w.lastSlot, h);
    const lv = slotV(w.lastCell, w.lastSlot, h);
    // stand 8 m short of it along +u and point 3 m ahead: the gust runs over it
    sim.s.p.u = lu - 8 / ringAt(lv);
    sim.s.p.v = lv;
    const aim = aimAt(sim, 3, 0);
    hold(sim, 1, BTN_GUST, aim);
    hold(sim, GUST_TICKS, 0, aim);
    expect(sim.s.removedBy[SRC_FAN]).toBeGreaterThan(0);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    expect(sim.s.lastAlive).toBe(1);
  });

  it('plans without changing anything, and the same seed and input give the same state', () => {
    const a = fanSim(30);
    const b = fanSim(30);
    const plan = newGustPlan();
    const h0 = hashState(a.s);
    for (let k = 0; k < 20; k++) planGust(a, -1 + k * 0.1, -0.05 - k * 0.02, plan);
    expect(hashState(a.s)).toBe(h0);
    const aim = aimAt(a, 5, 8);
    for (const sim of [a, b]) {
      hold(sim, 1, BTN_GUST, aim);
      hold(sim, GUST_TICKS, 0, aim);
    }
    expect(a.s.removedBy[SRC_FAN]).toBeGreaterThan(0);
    expect(hashState(a.s)).toBe(hashState(b.s));
  });

  it('blows on while its caller rides a tube, and its raw rate is its swath over its cooldown', () => {
    const sim = fanSim(30);
    const aim = aimAt(sim, 5, 0);
    hold(sim, 1, BTN_GUST, aim);
    // a trip starts mid-gust (a test-only shortcut: the trip as a tube ride would set it)
    sim.s.p.travelT = 200;
    sim.s.p.travelU = sim.s.p.u;
    sim.s.p.travelV = sim.s.p.v;
    hold(sim, GUST_TICKS, 0, aim);
    expect(eventsOf(sim, 'gustEnd')).toHaveLength(1);
    expect(sim.s.removedBy[SRC_FAN]).toBeGreaterThan(0.85 * sim.d.gustLength * sim.d.gustWidth * DENSITY);
    expect(rawRate(TOOL_FAN, sim.d)).toBeCloseTo((sim.d.gustLength * sim.d.gustWidth * DENSITY) / sim.d.fanCooldown, 6);
  });
});
