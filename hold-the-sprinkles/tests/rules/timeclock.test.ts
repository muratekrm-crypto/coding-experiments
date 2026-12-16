// The Time Clock's record (every tick in one activity, snapshots every 10 s)
// and the payback estimate read from it.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, priceMc, worthOf } from '../../src/content/catalog.ts';
import { TOOL_BRUSH, TOOL_RIDE, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import {
  ACT_COUNT,
  ACT_FULL,
  ACT_IDLE,
  ACT_WALK,
  ACT_WORK,
  G_COUNT,
  G_HAND,
  G_TOOLS,
  H_ACT,
  H_REM,
  H_TOOL,
  H_VAL,
  HIST_LEN,
  HIST_TICKS,
  PAYBACK_MIN_SECS,
  PAYBACK_WINDOW,
  SRC_RIDE,
  SRC_VAC,
  clearDirty,
  estimateGain,
  neutralInput,
  paybackSeconds,
  playShare,
  playWindow,
  rawRate,
  recent,
  savedPerMinute,
  step,
  type Sim,
} from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { aimAtNearest, newSim, own, run, withPlanned } from './helpers.ts';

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

/** The play share of the clock's last two minutes, which the old rule read the loop from (D137). */
function clockShare(sim: Sim): number {
  const w = recent(sim, PAYBACK_WINDOW);
  return 1 - w.c[H_ACT + ACT_IDLE] / 60 / w.secs;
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
    withPlanned('paper.raise', () => expect(estimateGain(sim, raise)).toBeNull());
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
    // the player's money over the loop of play and the standing that goes with it (the time at
    // play over the share of the last ten minutes spent at play), everyone else's over the window
    const you = w.c[H_VAL + G_HAND] + w.c[H_VAL + G_TOOLS];
    const loop = (w.secs - w.c[H_ACT + ACT_IDLE] / 60) / playShare(sim);
    const want = (you / loop + (v - you) / w.secs) * (CATALOG[raise].values![lv] / sim.d.raiseMult - 1);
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

  it('gives the seconds a minute a time-saving level would save, by the income estimate\'s own arithmetic (D198)', () => {
    const sim = session(8 * 60);
    const w = playWindow(sim, PAYBACK_WINDOW);
    const you = w.c[H_VAL + G_HAND] + w.c[H_VAL + G_TOOLS];
    expect(you).toBeGreaterThan(0);
    // the loop: the window's time at play over the share of the last ten minutes spent at play
    const loop = (w.secs - w.c[H_ACT + ACT_IDLE] / 60) / playShare(sim);
    let seen = 0;
    for (let i = 0; i < CATALOG.length; i++) {
      const item = CATALOG[i];
      // income levels show a payback, convenience items and certificates nothing: no seconds a minute for any of them
      if (worthOf(item) !== 'time') {
        expect(savedPerMinute(sim, i), item.id).toBeNull();
        continue;
      }
      if (sim.s.levels[i] >= levelCount(item)) {
        expect(savedPerMinute(sim, i), `${item.id} maxed`).toBeNull();
        continue;
      }
      const perMin = savedPerMinute(sim, i, w)!;
      expect(perMin, item.id).toBeGreaterThanOrEqual(0);
      expect(perMin, item.id).toBeLessThanOrEqual(54);
      expect(savedPerMinute(sim, i), item.id).toBe(perMin);
      const gain = estimateGain(sim, i, w)!;
      if (perMin === 0) {
        expect(gain, item.id).toBe(0);
        continue;
      }
      // the policies' estimate is the player's income over the loop shortened by the same seconds
      const saved = (perMin * loop) / 60;
      expect(gain / (you / (loop - saved) - you / loop), item.id).toBeCloseTo(1, 9);
      seen++;
    }
    expect(seen).toBeGreaterThanOrEqual(3);
    // too little play, or none at all, to judge from
    expect(savedPerMinute(session(PAYBACK_MIN_SECS - 2), idx('carry.funnel'))).toBeNull();
    const idle = newSim();
    run(idle, 150 * 60);
    expect(savedPerMinute(idle, idx('legs.walk'))).toBeNull();
  });

  it('reads the player\'s last two minutes of play: standing still stretches the window back', () => {
    const sim = session(6 * 60);
    const play = (w: { secs: number; c: Float64Array }): number => w.secs - w.c[H_ACT + ACT_IDLE] / 60;
    const before = playWindow(sim, PAYBACK_WINDOW);
    expect(play(before)).toBeGreaterThanOrEqual(PAYBACK_WINDOW);
    expect(before.secs).toBeGreaterThanOrEqual(recent(sim, PAYBACK_WINDOW).secs);
    const len = before.secs;
    // the player stops and reads for 45 s: two minutes of the clock now hold 45 s less play,
    // two minutes of play reach 45 s (and the 10-s snapshot they start on) further back
    run(sim, 45 * 60);
    expect(play(recent(sim, PAYBACK_WINDOW))).toBeLessThan(PAYBACK_WINDOW - 40);
    const after = playWindow(sim, PAYBACK_WINDOW);
    expect(play(after)).toBeGreaterThanOrEqual(PAYBACK_WINDOW);
    expect(after.secs).toBeGreaterThanOrEqual(len + 45 - 10);
    expect(after.secs).toBeLessThanOrEqual(len + 45 + 10);
    // the card (no window given) and the policies read this window, not the last two minutes of the clock
    const radius = idx('brush.radius');
    expect(estimateGain(sim, radius)).toBe(estimateGain(sim, radius, playWindow(sim, PAYBACK_WINDOW)));
    expect(estimateGain(sim, radius)).not.toBe(estimateGain(sim, radius, recent(sim, PAYBACK_WINDOW)));
    // a young shift's window is the whole shift, however little of it was play
    const young = newSim();
    run(young, 30 * 60);
    expect(playWindow(young, PAYBACK_WINDOW).secs).toBeCloseTo(30, 6);
  });

  it('judges a faster tool by the work, not by a pause just taken (D137)', () => {
    // eight minutes of the reference player: the brush is the work
    const sim = session(8 * 60);
    const level = idx('brush.radius');
    expect(sim.s.levels[idx('brush.unlock')]).toBe(1);
    expect(sim.s.levels[level]).toBeLessThan(levelCount(CATALOG[level]));
    const gain0 = estimateGain(sim, level)!;
    const share0 = playShare(sim);
    const clock0 = clockShare(sim);
    expect(gain0).toBeGreaterThan(0);
    // a long look at the catalog: 40 s standing still
    run(sim, 40 * 60);
    const gain1 = estimateGain(sim, level)!;
    const share1 = playShare(sim);
    // only the share of the last ten minutes spent at play moved (the loop is the play over that
    // share, and the gain goes with the square of the loop), not the two minutes of play read
    expect(share1).toBeLessThan(share0);
    expect(gain1 / gain0).toBeCloseTo((share1 / share0) ** 2, 1);
    expect(gain1 / gain0).toBeGreaterThan(0.8);
    // the old rule: the gain went with the square of the play share of the clock's last two minutes,
    // which lost the pause's 40 s; its reading would have fallen by over a third where this one keeps
    // over four fifths (each rule against itself before the pause: the session before it is the
    // reference player's and moves with every retune, D147)
    expect((clockShare(sim) / clock0) ** 2).toBeLessThan(0.7);
  });

  it('judges the best tool on foot on all the work on foot, however far it has taken over (D147)', () => {
    // five minutes of the reference player: the brush bought at about 3:00, the tweezers before it
    const sim = session(5 * 60);
    expect(sim.s.levels[idx('brush.unlock')]).toBe(1);
    const w = playWindow(sim, PAYBACK_WINDOW);
    const onFoot = w.c[H_TOOL + TOOL_TWEEZERS] + w.c[H_TOOL + TOOL_BRUSH];
    expect(onFoot).toBeGreaterThan(0);
    // the same window with its time on foot split between the tweezers and the brush
    const split = (brush: number): { secs: number; c: Float64Array } => {
      const c = w.c.slice();
      c[H_TOOL + TOOL_BRUSH] = onFoot * brush;
      c[H_TOOL + TOOL_TWEEZERS] = onFoot * (1 - brush);
      return { secs: w.secs, c };
    };
    const shares = [0.1, 0.4, 0.5, 0.6, 0.9];
    // the brush is the faster: its levels count every second on foot, before its own time passes
    // the tweezers' and after (judged on the larger of the two, a level read half as well around
    // the crossing, for a minute or more)
    const brush = shares.map((b) => estimateGain(sim, idx('brush.radius'), split(b))!);
    expect(brush[0]).toBeGreaterThan(0);
    for (const g of brush) expect(g).toBeCloseTo(brush[0], 9);
    // the tweezers keep their own time: their level is worth less the less they are used
    const tweezers = shares.map((b) => estimateGain(sim, idx('tweezers.speed'), split(b))!);
    for (let k = 1; k < shares.length; k++) expect(tweezers[k]).toBeLessThan(tweezers[k - 1]);
  });

  it('judges the Glazier and the swarm on the last ten minutes when two hold less of the Glazier (D167)', () => {
    const owned = { 'vac.unlock': 1, 'ride.unlock': 1, 'crew.flies': 1 };
    const sim = newSim();
    own(sim, owned);
    const deck = idx('ride.deck');
    const swarm = idx('crew.swarm');
    const ringSecs = ((HIST_LEN - 1) * HIST_TICKS) / 60;
    /** A minute of the record as if worked with `tool`, earning `mc` from `src`, written into the totals the clock reads. */
    const minute = (tool: number, src: number, mc: number): void => {
      for (let b = 0; b < 3600 / HIST_TICKS; b++) {
        run(sim, HIST_TICKS - 1);
        sim.s.act[ACT_IDLE] -= HIST_TICKS - 1;
        sim.s.act[ACT_WORK] += HIST_TICKS - 1;
        sim.s.toolWork[tool] += HIST_TICKS - 1;
        sim.s.valueBy[src] += (mc * HIST_TICKS) / 3600;
        run(sim, 1); // the snapshot
      }
    };
    // what the next deck level cuts from the Glazier's time, and the swarm's next size
    const after = newSim();
    own(after, { ...owned, 'ride.deck': 1, 'crew.swarm': 1 });
    const cut = 1 - rawRate(TOOL_RIDE, sim.d) / rawRate(TOOL_RIDE, after.d);
    const m0 = sim.d.flySwarm;
    const m1 = after.d.flySwarm;
    /** The readings from the last ten minutes: their income, with the Glazier's time in them cut by the level. */
    const fromRing = (): { deck: number; swarm: number } => {
      const r = recent(sim, ringSecs);
      const v = r.c[H_VAL + G_HAND] + r.c[H_VAL + G_TOOLS];
      const saved = (r.c[H_TOOL + TOOL_RIDE] / 60) * cut;
      return { deck: v / (r.secs - saved) - v / r.secs, swarm: (v / r.secs / (1 + m0)) * (m1 - m0) };
    };
    // four minutes with the vac, then six on a new Glazier at ten times the income: the Glazier is
    // the main tool over the ten minutes, but the window holds more of it, and is read as it is
    // (the ten minutes would read the old tool's income into the new one's levels)
    for (let m = 0; m < 4; m++) minute(TOOL_VAC, SRC_VAC, 1e5);
    for (let m = 0; m < 6; m++) minute(TOOL_RIDE, SRC_RIDE, 1e6);
    expect(estimateGain(sim, deck)!).toBeGreaterThan(1.2 * fromRing().deck);
    expect(estimateGain(sim, swarm)!).toBeGreaterThan(1.2 * fromRing().swarm);
    for (let m = 0; m < 4; m++) minute(TOOL_RIDE, SRC_RIDE, 1e6);
    const driving = estimateGain(sim, deck)!;
    const swarmDriving = estimateGain(sim, swarm)!;
    expect(driving).toBeGreaterThan(0);
    expect(swarmDriving).toBeGreaterThan(0);
    // then three finishing a zone's pockets with the vac at a tenth of the income: the last two
    // minutes of play were all on foot, the last ten mostly on the Glazier, and they decide
    for (let m = 0; m < 3; m++) minute(TOOL_VAC, SRC_VAC, 1e5);
    expect(playWindow(sim, PAYBACK_WINDOW).c[H_TOOL + TOOL_RIDE]).toBe(0);
    const r = recent(sim, ringSecs);
    expect(r.c[H_TOOL + TOOL_RIDE]).toBeGreaterThan(2 * r.c[H_TOOL + TOOL_VAC]);
    expect(estimateGain(sim, deck)!).toBeCloseTo(fromRing().deck, 6);
    expect(estimateGain(sim, swarm)!).toBeCloseTo(fromRing().swarm, 6);
    // about half the reading while driving for the deck, three quarters for the swarm
    expect(estimateGain(sim, deck)! / driving).toBeGreaterThan(0.4);
    expect(estimateGain(sim, swarm)! / swarmDriving).toBeGreaterThan(0.6);
    // a player ten minutes off the Glazier is judged on the window again: a tenth of the readings
    // while driving, which is what the window alone gave during the pockets before (levels at three
    // to nine times their half hour's median in the whole-game runs)
    for (let m = 0; m < 8; m++) minute(TOOL_VAC, SRC_VAC, 1e5);
    expect(estimateGain(sim, deck)! / driving).toBeLessThan(0.2);
    expect(estimateGain(sim, swarm)! / swarmDriving).toBeLessThan(0.2);
  });
});
