// The receipt at the ending (src/ui/receiptdata.ts): read from the rules' state
// alone, it adds up to every sprinkle by type and by who took them, counts the
// protected one in its zone and to the tweezers, and draws the shift from the
// full donut at clock-in to none at the bell.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { passProp } from '../../src/content/pass.ts';
import { ZONES } from '../../src/content/zones.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES, aimAngles, ringAt, tileOfCell } from '../../src/sim/geom.ts';
import {
  BTN_USE,
  SRC_ANTS,
  SRC_BOTS,
  SRC_COUNT,
  SRC_TWEEZERS,
  TICK_HZ,
  applyCommand,
  lastSprinkleAt,
  neutralInput,
  step,
  sweepTile,
  type InputFrame,
  type Sim,
} from '../../src/sim/index.ts';
import { SOURCE_LINES, graphPath, receiptOf, type GraphPoint } from '../../src/ui/receiptdata.ts';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { attachSim, MODE_FIRST, MODE_NO_CREW, refreshDerived, secondHelping } from '../../src/sim/index.ts';
import { newSim, own, worldFor } from './helpers.ts';

/** Every zone certified, the tiles swept by the ants (every third by the busbots) but the protected sprinkle's, and one tick run. */
function lastOneLeft(): Sim {
  const sim = newSim();
  own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
  for (let t = 0; t < TILES && sim.s.remaining > 1; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, t % 3 === 0 ? SRC_BOTS : SRC_ANTS);
  expect(sim.s.remaining).toBe(1);
  step(sim, neutralInput(sim.s.p.yaw));
  expect(sim.s.lastOne).toBeGreaterThanOrEqual(0);
  sim.ev.length = 0;
  return sim;
}

/** A metre short of the protected sprinkle, aiming the tweezers at it. */
function aimAtLast(sim: Sim): InputFrame {
  const p = sim.s.p;
  const l = lastSprinkleAt(sim.world);
  p.u = l.u - 1 / ringAt(l.v);
  p.v = l.v;
  const out = [0, 0];
  aimAngles(p.u, p.v, EYE_HEIGHT, l.u, l.v, out);
  return { mf: 0, ms: 0, yaw: p.yaw, aimYaw: out[0], aimPitch: out[1], buttons: BTN_USE };
}

/** Pluck the last one, walk a while, and ring the bell at the Pass. */
function rungUp(): Sim {
  const sim = lastOneLeft();
  for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
  expect(sim.s.remaining).toBe(0);
  for (let i = 0; i < 90; i++) step(sim, neutralInput(sim.s.p.yaw));
  const b = passProp('bell');
  sim.s.p.u = b.x / R_MAJOR;
  sim.s.p.v = b.y / R_TUBE;
  expect(applyCommand(sim, { t: 'bell' })).toBe(true);
  expect(sim.s.endTick).toBeGreaterThanOrEqual(0);
  return sim;
}

function expectMonotone(graph: readonly GraphPoint[]): void {
  for (let i = 1; i < graph.length; i++) {
    expect(graph[i].secs).toBeGreaterThanOrEqual(graph[i - 1].secs);
    expect(graph[i].left).toBeLessThanOrEqual(graph[i - 1].left);
  }
}

describe('the receipt at the ending', () => {
  it('has words for every source, each listed once', () => {
    const srcs = SOURCE_LINES.map((l) => l.src).sort((a, b) => a - b);
    expect(srcs).toEqual(Array.from({ length: SRC_COUNT }, (_, i) => i));
    expect(new Set(SOURCE_LINES.map((l) => l.key)).size).toBe(SRC_COUNT);
  });

  it('reads a fresh shift as nothing done yet: the full donut at clock-in', () => {
    const r = receiptOf(newSim());
    expect(r.ended).toBe(false);
    expect(r.secs).toBe(0);
    expect(r.removed).toBe(0);
    expect(r.bySource).toEqual([]);
    expect(r.byType).toHaveLength(ZONES.length);
    expect(r.byType.every((l) => l.n === 0)).toBe(true);
    expect(r.graph).toEqual([{ secs: 0, left: TOTAL_SPRINKLES }]);
    expect(r.review).toBe(0);
  });

  it('adds up at the bell: every sprinkle by type and by who took them, the protected one in its zone and to the tweezers', () => {
    const sim = rungUp();
    const r = receiptOf(sim);
    expect(r.ended).toBe(true);
    expect(r.removed).toBe(TOTAL_SPRINKLES);
    expect(r.byType.reduce((a, l) => a + l.n, 0)).toBe(TOTAL_SPRINKLES);
    expect(r.bySource.reduce((a, l) => a + l.n, 0)).toBe(TOTAL_SPRINKLES);
    const w = sim.world;
    const lastZone = w.tileZone[tileOfCell(w.lastCell)];
    for (const l of r.byType) expect(l.n, `zone ${l.zone}`).toBe(w.zoneStart[l.zone] + (l.zone === lastZone ? 1 : 0));
    // the order of the table, and only those who took any
    expect(r.bySource.map((l) => l.src)).toEqual([SRC_TWEEZERS, SRC_ANTS, SRC_BOTS]);
    expect(r.bySource[0].n).toBe(1);
    expect(r.bySource[2].n).toBe(sim.s.removedBy[SRC_BOTS]);
    expect(r.secs).toBe(sim.s.endTick / TICK_HZ);
    expect(r.review).toBe(4);
    expect(r.earned).toBe(sim.s.earned);
    expect(r.money).toBe(sim.s.money);
    expect(r.walked).toBe(sim.s.p.dist);
    // the save goes on, and so do the walking and the wages; the receipt keeps the shift as it stood at the bell
    sim.s.p.dist += 500;
    sim.s.money += 7000;
    sim.s.earned += 7000;
    expect(receiptOf(sim)).toEqual(r);
  });

  it('draws the shift from the full donut at clock-in to none at the bell, never rising, and stops there', () => {
    const sim = rungUp();
    const r = receiptOf(sim);
    expect(r.graph[0]).toEqual({ secs: 0, left: TOTAL_SPRINKLES });
    expect(r.graph[r.graph.length - 1]).toEqual({ secs: sim.s.endTick / TICK_HZ, left: 0 });
    expectMonotone(r.graph);
    // time goes on after the bell; the receipt does not
    for (let i = 0; i < 4000; i++) step(sim, neutralInput(sim.s.p.yaw));
    expect(receiptOf(sim)).toEqual(r);
  });

  it('names the kind of shift, the plaques and badges up, and the Staff Party Fund once it is open', () => {
    const fresh = receiptOf(newSim());
    expect([fresh.ticks, fresh.mode, fresh.plaques, fresh.badges, fresh.fund, fresh.fundMc, fresh.party]).toEqual([0, MODE_FIRST, 0, [], false, 0, 0]);
    expect(fresh.plaquesTotal).toBe(ACHIEVEMENTS.filter((a) => !a.badge).length);
    const sim = rungUp();
    const r = receiptOf(sim);
    // the best time is kept in the shift clock's ticks at the bell
    expect(r.ticks).toBe(sim.s.endTick);
    const held = ACHIEVEMENTS.flatMap((a, i) => (!a.badge && sim.s.ach[i] !== 0 ? [a.id] : []));
    expect(held).toContain('bell');
    expect(r.plaques).toBe(held.length);
    expect(r.badges).toEqual([]);
    // a Second Helping: the plaques brought along count from the start; a badge waits for its own bell
    const w = worldFor(0x5eed_0002);
    const next = attachSim(w, secondHelping(sim.s, w, MODE_NO_CREW));
    refreshDerived(next);
    const r2 = receiptOf(next);
    expect([r2.mode, r2.plaques, r2.badges, r2.ended, r2.fund]).toEqual([MODE_NO_CREW, held.length, [], false, false]);
    // the badges by their place in the table, once up; the fund and its decorations as they stand
    const badges = ACHIEVEMENTS.flatMap((a, i) => (a.badge ? [i] : []));
    next.s.ach[badges[1]] = 99;
    next.s.fundAt = 1200;
    next.s.fund = partyMc(PARTY.length - 1) + 5;
    next.s.party = PARTY.length;
    const r3 = receiptOf(next);
    expect([r3.badges, r3.fund, r3.fundMc, r3.party, r3.plaques]).toEqual([[badges[1]], true, partyMc(PARTY.length - 1) + 5, PARTY.length, held.length]);
  });

  it('reads up to now before the bell', () => {
    const sim = newSim();
    for (let i = 0; i < 3 * 3600 + 10; i++) step(sim, neutralInput(sim.s.p.yaw));
    for (let t = 0; t < 40; t++) sweepTile(sim, t, SRC_ANTS);
    const r = receiptOf(sim);
    expect(r.ended).toBe(false);
    expect(r.secs).toBe(sim.s.tick / TICK_HZ);
    expect(r.graph[0]).toEqual({ secs: 0, left: TOTAL_SPRINKLES });
    expect(r.graph[r.graph.length - 1]).toEqual({ secs: sim.s.tick / TICK_HZ, left: sim.s.remaining });
    expectMonotone(r.graph);
    expect(r.removed).toBe(TOTAL_SPRINKLES - sim.s.remaining);
  });

  it('fits the graph to its box: clock-in at the top left, the bell at the bottom right, close points thinned but the last kept', () => {
    expect(graphPath([], 100, 50)).toEqual([]);
    const g: GraphPoint[] = [];
    for (let i = 0; i <= 100; i++) g.push({ secs: i * 60, left: Math.round(TOTAL_SPRINKLES * (1 - i / 100)) });
    const all = graphPath(g, 200, 50);
    expect(all).toHaveLength(101);
    expect(all[0]).toEqual([0, 0]);
    expect(all[100][0]).toBeCloseTo(200, 9);
    expect(all[100][1]).toBeCloseTo(50, 9);
    const thin = graphPath(g, 200, 50, 7);
    expect(thin.length).toBeLessThan(40);
    expect(thin[thin.length - 1]).toEqual(all[100]);
    for (let i = 1; i < thin.length - 1; i++) expect(thin[i][0] - thin[i - 1][0]).toBeGreaterThanOrEqual(7);
  });
});
