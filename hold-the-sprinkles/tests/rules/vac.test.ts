// The crumb vac: a cone on the glaze in front of the nozzle that pulls the
// nearest sprinkles first, at its suction rate, never past a missing
// certificate and never the last sprinkle.

import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex, levelCount } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { DEG, wrapPi } from '../../src/sim/dmath.ts';
import { CELL_H, DU, DV, GU_MASK, GU_SHIFT, GV, R_TUBE, TILES, V_MAX, ringAt, slotHash, slotU, slotV, surfDist, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import { BTN_USE, FIND_TAKEN, SRC_VAC, applyCommand, rawRate, step, vacNozzle, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, newSim, own } from './helpers.ts';

/** A sim with the vac in hand, hooked up to the Pass chute (so the pouch never limits it), facing +u on fresh glaze. */
function vacSim(extra: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { 'vac.unlock': 1, 'carry.instant': 1, 'carry.hookup': 1, 'paper.cert': 1, ...extra });
  const chute = sim.s.inlets[0];
  sim.s.p.u = chute.u + 8 / ringAt(chute.v);
  sim.s.p.v = chute.v;
  sim.s.p.yaw = 0;
  sim.s.p.aimYaw = 0;
  expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
  sim.s.p.cd = 0;
  return sim;
}

function hold(sim: Sim, ticks: number, buttons = BTN_USE): void {
  const f: InputFrame = { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw: sim.s.p.aimYaw, aimPitch: -0.4, buttons };
  for (let i = 0; i < ticks; i++) step(sim, f);
}

interface Spot {
  cell: number;
  bit: number;
  /** Metres along the cone's axis and across it, from the nozzle. */
  a: number;
  b: number;
  d: number;
}

/** Every original sprinkle within `pad` metres of the nozzle, placed in the cone's frame. */
function aroundNozzle(sim: Sim, pad: number): Spot[] {
  const noz = [0, 0];
  vacNozzle(sim, noz);
  const [u, v] = noz;
  const yaw = sim.s.p.aimYaw;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const ring = ringAt(v);
  const ci = Math.floor(u / DU);
  const cj = Math.floor((v + V_MAX) / DV);
  const ri = Math.ceil(pad / (ring * DU)) + 1;
  const rj = Math.ceil(pad / CELL_H) + 1;
  const out: Spot[] = [];
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -ri; di <= ri; di++) {
      const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      const m = sim.world.orig[cell];
      for (let slot = 0; slot < 16; slot++) {
        if ((m & (1 << slot)) === 0) continue;
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - u) * ring;
        const dy = (slotV(cell, slot, h) - v) * R_TUBE;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= pad) out.push({ cell, bit: 1 << slot, a: dx * cy + dy * sy, b: -dx * sy + dy * cy, d });
      }
    }
  }
  return out;
}

function inCone(sim: Sim, x: Spot, slack = 1e-9): boolean {
  const half = sim.d.vacCone * DEG;
  return x.a > -slack && x.d <= sim.d.vacRange + slack && Math.abs(x.b) <= x.a * Math.tan(half) + slack;
}

const gone = (sim: Sim, x: Spot): boolean => (sim.s.rem[x.cell] & x.bit) === 0;

describe('the crumb vac', () => {
  it('is selected only once it is bought, and its raw rate is its suction', () => {
    const sim = newSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(false);
    expect(sim.s.p.tool).toBe(TOOL_TWEEZERS);
    expect(rawRate(TOOL_VAC, sim.d)).toBe(0);
    own(sim, { 'vac.unlock': 1 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    expect(rawRate(TOOL_VAC, sim.d)).toBe(sim.d.vacSuction);
    expect(sim.d.vacSuction).toBe(650);
  });

  it('pulls at its suction rate while the cone holds enough, at every level, with the find that raises it and without', () => {
    const shell = FINDS.findIndex((f) => f.bonus.stat === 'vacSuction');
    for (const found of [false, true]) {
      for (let lv = 0; lv <= levelCount(CATALOG[catalogIndex('vac.suction')]); lv++) {
        const sim = vacSim(lv > 0 ? { 'vac.suction': lv } : {});
        if (found) sim.s.finds[shell] = FIND_TAKEN;
        // the cone is wide enough to hold a second's pull at every suction level
        own(sim, { 'vac.range': 5, 'vac.cone': 4 });
        const rate = sim.d.vacSuction;
        if (found) expect(rate).toBeCloseTo((lv > 0 ? CATALOG[catalogIndex('vac.suction')].values![lv - 1] : 650) * FINDS[shell].bonus.mult, 9);
        hold(sim, 1);
        const n1 = sim.s.removedBy[SRC_VAC];
        sim.ev.length = 0;
        hold(sim, 60);
        // a Clean Sweep's stragglers are credited to the vac too, but are not part of its pull
        const swept = sim.ev.reduce((a, e) => a + (e.t === 'tileDone' && e.src === SRC_VAC ? e.n : 0), 0);
        const n = sim.s.removedBy[SRC_VAC] - n1 - swept;
        expect(n, `suction ${rate}`).toBeGreaterThanOrEqual(rate - 1);
        expect(n, `suction ${rate}`).toBeLessThanOrEqual(rate + 1);
        assertConservation(sim);
        assertHealthy(sim);
      }
    }
  });

  it('takes only what lies in its cone, nearest first', () => {
    const sim = vacSim();
    const spots = aroundNozzle(sim, sim.d.vacRange + 1);
    const inside = spots.filter((x) => inCone(sim, x));
    expect(inside.length).toBeGreaterThan(600); // about 134 a square metre over 5.65 square metres
    hold(sim, 30);
    const taken = spots.filter((x) => gone(sim, x));
    expect(taken.length).toBe(sim.s.removedBy[SRC_VAC]);
    expect(taken.length).toBeGreaterThan(200);
    for (const x of taken) expect(inCone(sim, x, 1e-6), `taken outside the cone at a=${x.a} b=${x.b}`).toBe(true);
    // every sprinkle still in the cone is at least as far as every one taken
    const far = Math.max(...taken.map((x) => x.d));
    const left = inside.filter((x) => !gone(sim, x));
    expect(Math.min(...left.map((x) => x.d))).toBeGreaterThanOrEqual(far - 1e-9);
    // and, held long enough, it empties the cone and nothing more
    hold(sim, 120);
    expect(inside.every((x) => gone(sim, x))).toBe(true);
    expect(spots.filter((x) => gone(sim, x)).length).toBe(inside.length);
  });

  it('follows the aim, and its levels lengthen and widen the cone', () => {
    const sim = vacSim();
    hold(sim, 180);
    const n0 = sim.s.removedBy[SRC_VAC];
    // turned a quarter, it starts on a fresh cone and empties it
    sim.s.p.aimYaw = Math.PI / 2;
    sim.s.p.yaw = Math.PI / 2;
    const fresh = aroundNozzle(sim, sim.d.vacRange + 1).filter((x) => inCone(sim, x) && !gone(sim, x));
    expect(fresh.length).toBeGreaterThan(600);
    hold(sim, 180);
    const n1 = sim.s.removedBy[SRC_VAC] - n0;
    expect(fresh.every((x) => gone(sim, x))).toBe(true);
    expect(n1).toBeGreaterThanOrEqual(fresh.length);
    // facing the emptied cone again, a range level reaches past it
    sim.s.p.aimYaw = 0;
    sim.s.p.yaw = 0;
    hold(sim, 30);
    const n2 = sim.s.removedBy[SRC_VAC];
    expect(n2 - n0 - n1).toBe(0);
    own(sim, { 'vac.range': 1 });
    expect(sim.d.vacRange).toBeGreaterThanOrEqual(4.5 * 1.1);
    hold(sim, 180);
    const n3 = sim.s.removedBy[SRC_VAC] - n2;
    expect(n3).toBeGreaterThan(0);
    const spots = aroundNozzle(sim, sim.d.vacRange + 1);
    for (const x of spots) if (gone(sim, x) && x.a > 0) expect(x.d).toBeLessThanOrEqual(sim.d.vacRange + 1e-6);
    // and a cone level widens it
    own(sim, { 'vac.cone': 1 });
    expect(sim.d.vacCone).toBeGreaterThanOrEqual(16 * 1.1);
    hold(sim, 180);
    expect(sim.s.removedBy[SRC_VAC] - n2 - n3).toBeGreaterThan(0);
    assertConservation(sim);
  });

  it('stops at an uncertified zone and says why when nothing could be pulled', () => {
    const sim = newSim();
    own(sim, { 'vac.unlock': 1 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    // stand where every tile the cone could touch is in an uncertified zone
    const w = sim.world;
    let found = false;
    for (let t = 0; t < TILES && !found; t++) {
      if (w.tileZone[t] < 2 || w.tileStart[t] < 300) continue;
      const u = tileCenterU(t);
      const v = tileCenterV(t);
      if (Math.abs(v) > 0.8) continue;
      // every tile the cone could touch is zone 2
      let ok = true;
      for (let k = -12; k <= 12 && ok; k++) for (let q = -12; q <= 12 && ok; q++) {
        const tu = u + (k * 0.5) / ringAt(v);
        const tv = v + (q * 0.5) / R_TUBE;
        if (sim.s.zoneCert[w.tileZone[tileOfCell(((Math.floor((tv + V_MAX) / DV)) << GU_SHIFT) | (Math.floor(tu / DU) & GU_MASK))]] !== 0) ok = false;
      }
      if (!ok) continue;
      sim.s.p.u = u;
      sim.s.p.v = v;
      found = true;
    }
    expect(found).toBe(true);
    sim.s.p.cd = 0;
    sim.ev.length = 0;
    hold(sim, 1);
    hold(sim, 30);
    expect(sim.s.removedBy[SRC_VAC]).toBe(0);
    expect(sim.ev.some((e) => e.t === 'blocked' && e.why === 'cert')).toBe(true);
  });

  it('never takes the last sprinkle', () => {
    const sim = newSim();
    const w = sim.world;
    for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
    own(sim, { 'vac.unlock': 1, 'carry.instant': 1, 'carry.hookup': 1, 'vac.range': 5, 'vac.cone': 4 });
    const h = slotHash(w.lastCell, w.lastSlot);
    const lu = slotU(w.lastCell, w.lastSlot, h);
    const lv = slotV(w.lastCell, w.lastSlot, h);
    // stand two metres short of it along the ring, facing it
    sim.s.p.u = lu - 2 / ringAt(lv);
    sim.s.p.v = lv;
    sim.s.p.yaw = 0;
    sim.s.p.aimYaw = 0;
    expect(surfDist(sim.s.p.u, sim.s.p.v, lu, lv)).toBeLessThan(2.01);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    sim.s.p.cd = 0;
    hold(sim, 600);
    expect(sim.s.removedBy[SRC_VAC]).toBeGreaterThan(1000);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    assertConservation(sim);
  });

  it('fills the pouch when not hooked up, and a full pouch stops it', () => {
    const sim = newSim();
    own(sim, { 'vac.unlock': 1 });
    const chute = sim.s.inlets[0];
    sim.s.p.u = chute.u + 6 / ringAt(chute.v);
    sim.s.p.v = chute.v;
    sim.s.p.aimYaw = 0;
    sim.s.p.yaw = 0;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    sim.s.p.cd = 0;
    sim.ev.length = 0;
    hold(sim, 120);
    expect(sim.s.pouchN).toBe(sim.d.pouchCap);
    expect(sim.s.removedBy[SRC_VAC]).toBe(sim.d.pouchCap);
    expect(sim.ev.some((e) => e.t === 'blocked' && e.why === 'full')).toBe(true);
    expect(sim.s.pouchMc).toBe(sim.d.pouchCap * sim.valTool[1]);
  });

  it('keeps its nozzle in front of the feet, along the aim', () => {
    const sim = vacSim();
    const noz = [0, 0];
    vacNozzle(sim, noz);
    expect(surfDist(sim.s.p.u, sim.s.p.v, noz[0], noz[1])).toBeCloseTo(TOOL_TUNING.vacNozzle, 6);
  });
});
