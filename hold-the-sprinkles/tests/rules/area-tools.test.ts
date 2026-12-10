// The brush and the scraper: what they take, how often, and what stops them.

import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex } from '../../src/content/catalog.ts';
import { TOOL_BRUSH, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { CELL_H, DU, DV, EYE_HEIGHT, GU_MASK, GU_SHIFT, GV, R_TUBE, TILES, V_MAX, aimAngles, ringAt, slotHash, slotU, slotV, tileCenterU, tileCenterV, surfDist } from '../../src/sim/geom.ts';
import { BTN_USE, SRC_BRUSH, SRC_SCRAPER, applyCommand, refreshDerived, step, type InputFrame, type SimEvent, type Sim } from '../../src/sim/index.ts';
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

/** Stand in the middle of a full tile of zone `z`, at least `away` metres from the Pass. */
function standInZone(sim: Sim, z: number, away = 7): void {
  const w = sim.world;
  for (let t = 0; t < TILES; t++) {
    if (w.tileZone[t] !== z || w.tileStart[t] < 300) continue;
    const u = tileCenterU(t);
    const v = tileCenterV(t);
    if (surfDist(u, v, 0, 0) < away || Math.abs(v) > 0.8) continue;
    sim.s.p.u = u;
    sim.s.p.v = v;
    return;
  }
  throw new Error(`no tile in zone ${z}`);
}

/** An input aimed at the surface point (u, v), with the use button as given. */
function aimAt(sim: Sim, u: number, v: number, buttons: number): InputFrame {
  const out = [0, 0];
  aimAngles(sim.s.p.u, sim.s.p.v, EYE_HEIGHT, u, v, out);
  return { mf: 0, ms: 0, yaw: sim.s.p.yaw, aimYaw: out[0], aimPitch: out[1], buttons };
}

/** Every original sprinkle position within `pad` metres of (u, v): cell, bit, distance in metres. */
function around(sim: Sim, u: number, v: number, pad: number): { cell: number; bit: number; d: number; du: number; dv: number }[] {
  const out: { cell: number; bit: number; d: number; du: number; dv: number }[] = [];
  const ring = ringAt(v);
  const ci = Math.floor(u / DU);
  const cj = Math.floor((v + V_MAX) / DV);
  const ri = Math.ceil(pad / (ring * DU)) + 1;
  const rj = Math.ceil(pad / CELL_H) + 1;
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -ri; di <= ri; di++) {
      const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      const m = sim.world.orig[cell];
      for (let slot = 0; slot < 16; slot++) {
        if ((m & (1 << slot)) === 0) continue;
        const h = slotHash(cell, slot);
        const du = wrapPi(slotU(cell, slot, h) - u) * ring;
        const dv = (slotV(cell, slot, h) - v) * R_TUBE;
        const d = Math.sqrt(du * du + dv * dv);
        if (d <= pad) out.push({ cell, bit: 1 << slot, d, du, dv });
      }
    }
  }
  return out;
}

describe('the pastry brush', () => {
  it('is selected only once it is bought', () => {
    const sim = newSim();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH })).toBe(false);
    expect(sim.s.p.tool).toBe(TOOL_TWEEZERS);
    own(sim, { 'brush.unlock': 1 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH })).toBe(true);
    expect(sim.s.p.tool).toBe(TOOL_BRUSH);
    expect(eventsOf(sim, 'tool')).toEqual([{ t: 'tool', tool: TOOL_BRUSH }]);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_SCRAPER })).toBe(false);
    expect(applyCommand(sim, { t: 'tool', tool: 2.5 })).toBe(false);
  });

  it('clears exactly the sprinkles within its radius of the reticle, into the pouch', () => {
    for (const radiusLevel of [0, 3, 6]) {
      const sim = newSim();
      own(sim, { 'brush.unlock': 1, 'brush.radius': radiusLevel, 'carry.apron': 5, 'carry.tub': 5 });
      applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH });
      standInZone(sim, 1);
      const p = sim.s.p;
      const tu = p.u + 1.3 / ringAt(p.v);
      const tv = p.v;
      // wait out the switch cooldown with the button up, then one stroke
      for (let i = 0; i < 20; i++) step(sim, aimAt(sim, tu, tv, 0));
      sim.ev.length = 0;
      step(sim, aimAt(sim, tu, tv, BTN_USE));
      const strokes = eventsOf(sim, 'stroke');
      expect(strokes).toHaveLength(1);
      const st = strokes[0];
      expect(st.r).toBe(sim.d.brushRadius);
      expect(surfDist(st.u, st.v, tu, tv)).toBeLessThan(0.05);
      let inside = 0;
      for (const x of around(sim, st.u, st.v, st.r + 0.3)) {
        const gone = (sim.s.rem[x.cell] & x.bit) === 0;
        if (x.d <= st.r - 1e-9) {
          expect(gone, `inside at ${x.d.toFixed(3)} m`).toBe(true);
          inside++;
        } else if (x.d > st.r + 1e-9) expect(gone, `outside at ${x.d.toFixed(3)} m`).toBe(false);
      }
      expect(inside).toBeGreaterThan(5);
      expect(st.n).toBe(sim.s.removedBy[SRC_BRUSH]);
      expect(sim.s.pouchN).toBe(st.n);
      expect(sim.s.pouchMc).toBe(st.n * sim.valTool[1]);
      assertConservation(sim);
      assertHealthy(sim);
    }
  });

  it('strokes at its stroke rate while held, and banks nothing while the button is up', () => {
    for (const rateLevel of [0, 2, 5]) {
      const sim = newSim();
      own(sim, { 'brush.unlock': 1, 'brush.rate': rateLevel, 'carry.apron': 5, 'carry.tub': 5, 'carry.hopper': 5 });
      applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH });
      standInZone(sim, 1);
      const p = sim.s.p;
      const tu = p.u + 1.3 / ringAt(p.v);
      for (let i = 0; i < 20; i++) step(sim, aimAt(sim, tu, p.v, 0));
      sim.ev.length = 0;
      const secs = 6;
      for (let i = 0; i < secs * 60; i++) step(sim, aimAt(sim, tu + (0.4 * Math.sin(i / 50)) / ringAt(p.v), p.v, BTN_USE));
      const n = eventsOf(sim, 'stroke').length;
      expect(Math.abs(n - secs * sim.d.brushRate), `level ${rateLevel}: ${n} strokes at ${sim.d.brushRate}/s`).toBeLessThanOrEqual(1);
      // after a long pause, the first stroke comes at once and the second one interval later, not sooner
      for (let i = 0; i < 300; i++) step(sim, aimAt(sim, tu, p.v, 0));
      sim.ev.length = 0;
      const gap = Math.ceil(60 / sim.d.brushRate);
      for (let i = 0; i < gap - 1; i++) step(sim, aimAt(sim, tu, p.v, BTN_USE));
      expect(eventsOf(sim, 'stroke')).toHaveLength(1);
    }
  });

  it('stops with a full pouch, and never touches an uncertified zone; both say why', () => {
    const sim = newSim();
    own(sim, { 'brush.unlock': 1 });
    applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH });
    standInZone(sim, 1);
    const p = sim.s.p;
    const tu = p.u + 1.3 / ringAt(p.v);
    for (let i = 0; i < 20; i++) step(sim, aimAt(sim, tu, p.v, 0));
    sim.s.pouchN = sim.d.pouchCap;
    sim.ev.length = 0;
    step(sim, aimAt(sim, tu, p.v, BTN_USE));
    expect(eventsOf(sim, 'blocked')).toEqual([{ t: 'blocked', why: 'full' }]);
    expect(sim.s.removedBy[SRC_BRUSH]).toBe(0);

    const z2 = newSim();
    own(z2, { 'brush.unlock': 1 });
    applyCommand(z2, { t: 'tool', tool: TOOL_BRUSH });
    standInZone(z2, 2, 12);
    const q = z2.s.p;
    const qu = q.u + 1.3 / ringAt(q.v);
    for (let i = 0; i < 20; i++) step(z2, aimAt(z2, qu, q.v, 0));
    z2.ev.length = 0;
    step(z2, aimAt(z2, qu, q.v, BTN_USE));
    expect(eventsOf(z2, 'blocked')).toEqual([{ t: 'blocked', why: 'cert' }]);
    expect(z2.s.remaining).toBe(31_415_926);
  });
});

describe('the bench scraper', () => {
  function scraperGame(widthLevel: number, pushLevel: number): Sim {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'scraper.unlock': 1, 'scraper.width': widthLevel, 'scraper.push': pushLevel, 'carry.apron': 5, 'carry.tub': 5, 'carry.hopper': 5 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_SCRAPER })).toBe(true);
    standInZone(sim, 1, 9);
    return sim;
  }

  it('clears the strip its blade passes over while walking forward, and only that strip', () => {
    for (const widthLevel of [0, 6]) {
      const sim = scraperGame(widthLevel, 0);
      const p = sim.s.p;
      const v0 = p.v;
      const u0 = p.u;
      const walk: InputFrame = { mf: 1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_USE };
      for (let i = 0; i < 90; i++) step(sim, walk);
      const u1 = p.u;
      const half = sim.d.bladeWidth / 2;
      const ahead = TOOL_TUNING.bladeAhead;
      const ring = ringAt(v0);
      // the blade ran from (u0 + ahead) to (u1 + ahead), half a blade either side of v0
      const from = ahead;
      const to = (u1 - u0) * ring + ahead;
      expect(to - from).toBeGreaterThan(1);
      expect(Math.abs(p.v - v0) * R_TUBE).toBeLessThan(1e-6);
      let inside = 0;
      for (const x of around(sim, u0, v0, to + 1)) {
        const gone = (sim.s.rem[x.cell] & x.bit) === 0;
        const along = x.du;
        const across = Math.abs(x.dv);
        const clearlyIn = along > from + 0.05 && along < to - 0.05 && across < half - 0.01;
        const clearlyOut = along < from - 0.05 || along > to + 0.05 || across > half + 0.01;
        if (clearlyIn) {
          expect(gone, `in the strip at ${along.toFixed(2)}, ${x.dv.toFixed(2)}`).toBe(true);
          inside++;
        } else if (clearlyOut) expect(gone, `outside the strip at ${along.toFixed(2)}, ${x.dv.toFixed(2)}`).toBe(false);
      }
      expect(inside).toBeGreaterThan(20);
      expect(sim.s.removedBy[SRC_SCRAPER]).toBe(sim.s.pouchN);
      assertConservation(sim);
      assertHealthy(sim);
    }
  });

  it('slows the walk to its push speed while the blade is loaded; the push levels win speed back', () => {
    const speeds: number[] = [];
    for (const pushLevel of [0, 4]) {
      const sim = scraperGame(0, pushLevel);
      const p = sim.s.p;
      const walk: InputFrame = { mf: 1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_USE };
      for (let i = 0; i < 90; i++) step(sim, walk);
      expect(p.load).toBeGreaterThan(0);
      const speed = Math.hypot(p.ve, p.vs);
      expect(speed).toBeLessThanOrEqual(sim.d.pushSpeed + 1e-9);
      expect(speed).toBeGreaterThan(sim.d.pushSpeed * 0.95);
      speeds.push(speed);
      // with the button up the blade unloads and the walk returns to full speed
      for (let i = 0; i < 90; i++) step(sim, { ...walk, buttons: 0 });
      expect(p.load).toBe(0);
      expect(Math.hypot(p.ve, p.vs)).toBeCloseTo(sim.d.walkSpeed, 6);
    }
    expect(speeds[1] / speeds[0]).toBeGreaterThanOrEqual(1.1);
  });

  it('never touches an uncertified zone, and says why', () => {
    const sim = newSim();
    own(sim, { 'scraper.unlock': 1, 'carry.apron': 5 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_SCRAPER })).toBe(true);
    standInZone(sim, 2, 12);
    expect(sim.s.zoneCert[2]).toBe(0);
    for (let i = 0; i < 30; i++) step(sim, { mf: 1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_USE });
    expect(Math.hypot(sim.s.p.ve, sim.s.p.vs)).toBeGreaterThan(1);
    expect(eventsOf(sim, 'blocked')).toEqual([{ t: 'blocked', why: 'cert' }]);
    expect(sim.s.remaining).toBe(31_415_926);
  });

  it('takes nothing while standing still or walking backwards', () => {
    const sim = scraperGame(0, 0);
    for (let i = 0; i < 60; i++) step(sim, { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_USE });
    for (let i = 0; i < 60; i++) step(sim, { mf: -1, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_USE });
    expect(sim.s.removedBy[SRC_SCRAPER]).toBe(0);
  });
});
