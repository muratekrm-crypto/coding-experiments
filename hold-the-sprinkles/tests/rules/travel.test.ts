// Getting around (docs/SPEC.md, "Logistics"): with the tube pass the player
// rides the tubes from the inlet they stand at to any other, and the zipline
// crosses the hole between its two anchors. A trip takes a fixed time; on the
// way the player does nothing (no walking, no tools) and the crew work on; the
// Glazier comes along. Where a trip ends is fixed when it starts.

import { describe, expect, it } from 'vitest';
import { SPAWN } from '../../src/content/pass.ts';
import { TOOL_RIDE, TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { wrapTau } from '../../src/sim/dmath.ts';
import { R_MAJOR, R_TUBE, ringAt, surfDist } from '../../src/sim/geom.ts';
import {
  BTN_POUR,
  BTN_USE,
  REGIONS,
  SRC_ANTS,
  applyCommand,
  attachSim,
  boardingInlet,
  encodeRegion,
  hashState,
  makeHeader,
  refreshDerived,
  restoreState,
  step,
  travelling,
  zipAnchor,
  zipAnchorInReach,
  type InputFrame,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own } from './helpers.ts';

/** Walking forward with the use button held: what the player would do if nothing stopped them. */
const busy: InputFrame = { mf: 1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_USE };

function play(sim: Sim, ticks: number, inp: InputFrame = busy): void {
  for (let i = 0; i < ticks; i++) step(sim, inp);
}

/** Stand a metre from inlet i. */
function standAt(sim: Sim, i: number): void {
  const inl = sim.s.inlets[i];
  sim.s.p.u = inl.u + 1 / ringAt(inl.v);
  sim.s.p.v = inl.v;
}

/** A game with the tube pass and one placed inlet `metres` from the Pass. */
function tubeGame(metres = 25, levels: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { 'carry.apron': 4, 'legs.permits': 3, 'legs.tubePass': 1, ...levels });
  const spot = goodSpot(sim, 'inlet', metres);
  expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: spot.u, v: spot.v })).toBe(true);
  return sim;
}

describe('tube rides', () => {
  it('take the player from the inlet they stand at to another in two seconds, a step from it toward the crest', () => {
    const sim = tubeGame();
    const to = sim.s.inlets[1];
    standAt(sim, 0);
    expect(boardingInlet(sim)).toBe(0);
    const from = { u: sim.s.p.u, v: sim.s.p.v };
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    const want = { u: to.u, v: to.v > 0 ? to.v - TRAVEL.arriveOffset / R_TUBE : to.v + TRAVEL.arriveOffset / R_TUBE };
    expect(eventsOf(sim, 'travelStart')).toEqual([{ t: 'travelStart', kind: 'tube', fromU: from.u, fromV: from.v, toU: want.u, toV: want.v, ticks: TRAVEL.tubeTicks }]);
    expect(travelling(sim)).toBe(true);
    // on the way: no walking, no plucking, no hookup
    play(sim, TRAVEL.tubeTicks - 1);
    expect(sim.s.p.u).toBe(from.u);
    expect(sim.s.p.v).toBe(from.v);
    expect(sim.s.pouchN).toBe(0);
    expect(sim.aim.ok).toBe(false);
    expect(sim.hooked).toBe(-1);
    expect(eventsOf(sim, 'travelEnd')).toEqual([]);
    play(sim, 1, { ...busy, mf: 0, buttons: 0 });
    expect(travelling(sim)).toBe(false);
    expect(eventsOf(sim, 'travelEnd')).toEqual([{ t: 'travelEnd', kind: 'tube' }]);
    expect(sim.s.p.u).toBe(want.u);
    expect(sim.s.p.v).toBe(want.v);
    expect(surfDist(sim.s.p.u, sim.s.p.v, to.u, to.v)).toBeCloseTo(TRAVEL.arriveOffset, 9);
    // and from there back to the Pass, where a shift starts
    expect(boardingInlet(sim)).toBe(1);
    expect(applyCommand(sim, { t: 'tube', to: 0 })).toBe(true);
    play(sim, TRAVEL.tubeTicks, { ...busy, mf: 0, buttons: 0 });
    expect(sim.s.p.u).toBe(wrapTau(SPAWN.x / R_MAJOR));
    expect(sim.s.p.v).toBe(SPAWN.y / R_TUBE);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('are refused without the pass, away from an inlet, to nowhere, and on the way', () => {
    const none = newSim();
    own(none, { 'carry.apron': 4, 'legs.permits': 1 });
    standAt(none, 0);
    none.ev.length = 0;
    expect(applyCommand(none, { t: 'tube', to: 0 })).toBe(false);
    expect(eventsOf(none, 'refused')).toEqual([{ t: 'refused', why: 'locked' }]);

    const sim = tubeGame();
    sim.s.p.u = 30 / R_MAJOR;
    sim.s.p.v = -0.4;
    expect(boardingInlet(sim)).toBe(-1);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(false);
    standAt(sim, 0);
    expect(applyCommand(sim, { t: 'tube', to: 0 })).toBe(false);
    expect(applyCommand(sim, { t: 'tube', to: 7 })).toBe(false);
    expect(applyCommand(sim, { t: 'tube', to: 0.5 })).toBe(false);
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    expect(applyCommand(sim, { t: 'tube', to: 0 })).toBe(false);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_TWEEZERS })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['notAtInlet', 'unknown', 'unknown', 'unknown', 'travelling', 'travelling']);
  });

  it('end a pour at the inlet left behind; the crew work on while the player travels', () => {
    const sim = tubeGame(25, { 'crew.ants': 1 });
    const colony = goodSpot(sim, 'colony', 6);
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u: colony.u, v: colony.v })).toBe(true);
    for (let i = 0; i < 900 && sim.s.pouchN < 12; i++) {
      const inp = aimAtNearest(sim, i * 0.05);
      if (!inp) break;
      step(sim, inp);
    }
    expect(sim.s.pouchN).toBeGreaterThanOrEqual(12);
    standAt(sim, 0);
    step(sim, { ...busy, mf: 0, buttons: BTN_POUR });
    expect(sim.s.pourInlet).toBe(0);
    sim.ev.length = 0;
    const ants = sim.s.removedBy[SRC_ANTS];
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    expect(sim.s.pourInlet).toBe(-1);
    expect(eventsOf(sim, 'pourEnd').length).toBe(1);
    const left = sim.s.pouchN;
    expect(left).toBeGreaterThan(0);
    play(sim, TRAVEL.tubeTicks, { ...busy, buttons: BTN_POUR });
    // nothing was poured on the way, and the ants carried on
    expect(sim.s.pouchN).toBe(left);
    expect(sim.s.removedBy[SRC_ANTS]).toBeGreaterThan(ants);
    assertConservation(sim);
  });

  it('take the Glazier along, hopper and all', () => {
    const sim = tubeGame(25, { 'vac.unlock': 1, 'ride.unlock': 1 });
    for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
    standAt(sim, 0);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    sim.s.hopperN = 0;
    const p = sim.s.p;
    // drive off a little to load the hopper, then come back to the chute
    p.u = sim.s.inlets[1].u + 12 / ringAt(sim.s.inlets[1].v);
    p.v = sim.s.inlets[1].v;
    p.yaw = 0;
    p.rideYaw = 0;
    play(sim, 90, { mf: 1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.4, buttons: BTN_USE });
    expect(sim.s.hopperN).toBeGreaterThan(0);
    const hopper = { n: sim.s.hopperN, mc: sim.s.hopperMc };
    // stand the machine still a few metres from the chute, out of its unloading range, and ride the tube
    standAt(sim, 0);
    sim.s.p.u = sim.s.inlets[0].u + 2.5 / ringAt(sim.s.inlets[0].v);
    sim.s.p.ve = 0;
    sim.s.p.vs = 0;
    sim.s.p.rideV = 0;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    play(sim, TRAVEL.tubeTicks, { mf: 1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.4, buttons: 0 });
    expect(sim.s.p.tool).toBe(TOOL_RIDE);
    expect(sim.s.p.rideV).toBe(0);
    expect(eventsOf(sim, 'travelEnd').length).toBe(1);
    // whatever the hopper held either came along or was being unloaded at the chute before leaving
    expect(sim.s.hopperN + (eventsOf(sim, 'unloadEnd')[0]?.n ?? 0)).toBeLessThanOrEqual(hopper.n);
    expect(sim.s.hopperN).toBeGreaterThan(0);
    assertConservation(sim);
    assertHealthy(sim);
  });
});

describe('the zipline', () => {
  it('crosses the hole between its anchors in four seconds, either way', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 3, 'legs.tubePass': 1, 'legs.zipline': 1 });
    const a0 = zipAnchor(0);
    const a1 = zipAnchor(1);
    // 226 m apart through the air: two inner rings across
    expect(surfDist(a0.u, a0.v, a1.u, a1.v)).toBeGreaterThan(300);
    sim.s.p.u = a0.u + 1.5 / ringAt(a0.v);
    sim.s.p.v = a0.v;
    expect(zipAnchorInReach(sim)).toBe(0);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'zip' })).toBe(true);
    expect(eventsOf(sim, 'travelStart')[0]).toMatchObject({ kind: 'zip', toU: a1.u, toV: a1.v, ticks: TRAVEL.zipTicks });
    play(sim, TRAVEL.zipTicks - 1);
    expect(travelling(sim)).toBe(true);
    play(sim, 1);
    expect(travelling(sim)).toBe(false);
    expect(sim.s.p.u).toBe(a1.u);
    expect(sim.s.p.v).toBe(a1.v);
    expect(zipAnchorInReach(sim)).toBe(1);
    expect(applyCommand(sim, { t: 'zip' })).toBe(true);
    play(sim, TRAVEL.zipTicks, { ...busy, mf: 0, buttons: 0 });
    expect(sim.s.p.u).toBe(a0.u);
    expect(sim.s.p.v).toBe(a0.v);
    assertConservation(sim);
  });

  it('is refused without it, away from an anchor, and on the way', () => {
    const sim = newSim();
    const a0 = zipAnchor(0);
    sim.s.p.u = a0.u;
    sim.s.p.v = a0.v;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'zip' })).toBe(false);
    own(sim, { 'legs.zipline': 1 });
    sim.s.p.u = a0.u + 4 / ringAt(a0.v);
    expect(applyCommand(sim, { t: 'zip' })).toBe(false);
    sim.s.p.u = a0.u;
    expect(applyCommand(sim, { t: 'zip' })).toBe(true);
    expect(applyCommand(sim, { t: 'zip' })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['locked', 'notAtZip', 'travelling']);
  });
});

describe('a trip in a save', () => {
  it('goes on after a load exactly as it would have', () => {
    const sim = tubeGame();
    standAt(sim, 0);
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    play(sim, 50);
    const regions: Uint8Array[] = [];
    for (let k = 0; k < REGIONS; k++) regions.push(encodeRegion(sim.world, sim.s, k));
    const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader;
    const back = attachSim(sim.world, restoreState(sim.world, header, regions, sim.s.tileDone.slice()));
    refreshDerived(back);
    expect(travelling(back)).toBe(true);
    play(sim, 200);
    play(back, 200);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(back.s.p.travelT).toBe(0);
  });
});
