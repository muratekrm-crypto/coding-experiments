// The Time Clock's record (every tick in one activity, snapshots every 10 s)
// and the payback estimate read from it.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import {
  ACT_COUNT,
  ACT_FULL,
  ACT_IDLE,
  ACT_WALK,
  ACT_WORK,
  G_COUNT,
  G_HAND,
  H_ACT,
  H_REM,
  H_VAL,
  HIST_LEN,
  HIST_TICKS,
  PAYBACK_MIN_SECS,
  clearDirty,
  estimateGain,
  neutralInput,
  paybackSeconds,
  recent,
  step,
  type Sim,
} from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { aimAtNearest, newSim, run } from './helpers.ts';

const idx = (id: string): number => catalogIndex(id);

/** The reference player's first `secs` seconds of a shift. */
function session(secs: number): Sim {
  const sim = newSim();
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  for (let i = 0; i < secs * 60; i++) {
    step(sim, bot.tick());
    bot.observe(sim.ev);
    sim.ev.length = 0;
    sim.fx.n = 0;
    clearDirty(sim);
  }
  return sim;
}

function actTotal(sim: Sim): number {
  let n = 0;
  for (let k = 0; k < ACT_COUNT; k++) n += sim.s.act[k];
  return n;
}

describe('the Time Clock record', () => {
  it('puts every tick in exactly one activity', () => {
    const sim = newSim();
    run(sim, 300);
    expect(sim.s.act[ACT_IDLE]).toBe(300);
    run(sim, 60, { mf: 1, yaw: 0 }); // off the pad, onto zone 1
    expect(sim.s.act[ACT_WALK]).toBeGreaterThan(30);
    for (let i = 0; i < 600; i++) {
      step(sim, aimAtNearest(sim, i * 0.05) ?? neutralInput(sim.s.p.yaw));
      sim.ev.length = 0;
    }
    expect(sim.s.act[ACT_WORK]).toBeGreaterThan(100);
    expect(sim.s.act[ACT_FULL]).toBeGreaterThan(0); // the pouch filled and nobody poured
    expect(actTotal(sim)).toBe(sim.s.tick);
    expect(sim.s.toolWork[0]).toBe(sim.s.act[ACT_WORK]);
    const long = session(20 * 60);
    expect(actTotal(long)).toBe(long.s.tick);
    for (let k = 0; k < ACT_COUNT; k++) expect(long.s.act[k], `activity ${k}`).toBeGreaterThan(0);
  });

  it('writes a snapshot every 10 s and keeps the last ten minutes', () => {
    // a young shift: the window is as long as the shift
    const youngSim = session(95);
    const young = recent(youngSim, 120);
    expect(young.secs).toBeCloseTo(95, 6);
    expect(youngSim.s.histN).toBe(1 + Math.floor((95 * 60) / HIST_TICKS));
    const sim = session(12 * 60);
    const w = recent(sim, 120);
    expect(w.secs).toBeCloseTo(120, 6);
    // the window's activity adds up to its length, and its removal to what the counters say
    let ticks = 0;
    for (let k = 0; k < ACT_COUNT; k++) ticks += w.c[H_ACT + k];
    expect(ticks).toBe(w.secs * 60);
    const longest = recent(sim, 3600);
    expect(longest.secs).toBeCloseTo((HIST_LEN - 1) * (HIST_TICKS / 60), 6);
    let removed = 0;
    for (let g = 0; g < G_COUNT; g++) removed += longest.c[H_REM + g];
    expect(removed).toBeGreaterThan(0);
    expect(removed).toBeLessThanOrEqual(31_415_926 - sim.s.remaining);
    // a window of the whole shift (when it is young enough) is exactly the lifetime totals
    const fresh = session(200);
    const all = recent(fresh, 600);
    expect(all.secs).toBeCloseTo(200, 6);
    expect(all.c[H_REM + G_HAND]).toBe(fresh.s.removedBy[0]);
    expect(all.c[H_VAL + G_HAND]).toBe(fresh.s.valueBy[0]);
  });
});

describe('the payback estimate', () => {
  it('gives no estimate for certificates, unbuilt rows, maxed items or too little play', () => {
    const raise = idx('paper.raise');
    expect(estimateGain(session(PAYBACK_MIN_SECS - 2), raise)).toBeNull();
    const sim = session(PAYBACK_MIN_SECS + 2);
    expect(estimateGain(sim, raise)).not.toBeNull();
    expect(estimateGain(sim, idx(CERT_ITEM))).toBeNull();
    expect(paybackSeconds(sim, idx(CERT_ITEM))).toBeNull();
    expect(estimateGain(sim, CATALOG.findIndex((c) => c.planned))).toBeNull();
    sim.s.levels[raise] = levelCount(CATALOG[raise]);
    expect(estimateGain(sim, raise)).toBeNull();
  });

  it('scales the money for a value level, and pays back at price over gain', () => {
    const sim = session(150);
    const raise = idx('paper.raise');
    const lv = sim.s.levels[raise];
    const w = recent(sim, 120);
    let v = 0;
    for (let g = 0; g < G_COUNT; g++) v += w.c[H_VAL + g];
    expect(v).toBeGreaterThan(0);
    const want = (v / w.secs) * (CATALOG[raise].values![lv] / sim.d.raiseMult - 1);
    expect(estimateGain(sim, raise, w)).toBeCloseTo(want, 9);
    expect(paybackSeconds(sim, raise, w)).toBeCloseTo(priceMc(CATALOG[raise], lv + 1) / want, 6);
  });

  it('counts only what the level would change in what the player has been doing', () => {
    // the first minute: the tweezers only (the brush is bought a little later)
    const sim = session(60);
    expect(sim.s.levels[idx('brush.unlock')]).toBe(0);
    // nothing in the window used the brush: its radius would change nothing
    sim.s.levels[idx('brush.unlock')] = 1;
    expect(estimateGain(sim, idx('brush.radius'))).toBe(0);
    expect(paybackSeconds(sim, idx('brush.radius'))).toBe(Infinity);
    // the tweezers were the work: a faster pluck pays
    expect(estimateGain(sim, idx('tweezers.speed'))!).toBeGreaterThan(0);
    // a player who only stood still gains nothing from a bigger pouch or faster legs
    const idle = newSim();
    run(idle, 150 * 60);
    expect(estimateGain(idle, idx('carry.apron'))).toBe(0);
    expect(estimateGain(idle, idx('legs.walk'))).toBe(0);
  });
});
