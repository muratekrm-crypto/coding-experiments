// The yardstick: the model players and the band limits are part of the
// specification (docs/SPEC.md, "Pacing and balance bands"). These tests pin
// them to the brief's numbers, so that a change to either shows up as a
// failing test and has to be recorded, never made quietly to reach green.

import { beforeAll, describe, expect, it } from 'vitest';
import { CATALOG, levelCount, priceMc, worthOf } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { PAYBACK_WINDOW, createSim, playWindow, refreshDerived, requirementsMet, type Sim, type Window } from '../../src/sim/index.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { TOOLS, TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import {
  CATALOG_LEVELS,
  COMPLETE_STARS,
  REPORTED,
  RISE_FALL,
  RISE_MAX,
  TOOL_NAMES,
  WHOLE_GAME_BANDS,
  bestGapBand,
  byTheWay,
  drawnCell,
  finishBand,
  fmtClock,
  fmtHms,
  milestoneBands,
  milestoneSpacingTable,
  paybackRiseBand,
  paybackRiseTable,
  paybacks,
  playerShareMin,
  removalRisingBand,
  removalRisingTable,
  removalWindows,
  sameReading,
  steadyBands,
  timeSavers,
  toolOpenings,
  type BandResult,
} from '../../tools/balance/bands.ts';
import { FIND_DETOUR } from '../../tools/balance/bot.ts';
import { NEVER_SECS } from '../../tools/balance/design.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { Policy, incomeRate, openItems, paysPlucking, pluckingPay, policyPayback } from '../../tools/balance/policies.ts';
import { runModel, worldOf, type Opening, type RunResult, type Sample } from '../../tools/balance/sim-run.ts';
import { newSim, own } from '../rules/helpers.ts';

describe('the model players are the brief\'s fixed yardstick', () => {
  it('steady active (the reference): tickets that lie in the area being worked, the fork when a find is within about 60 m', () => {
    expect(MODELS.steady).toMatchObject({ share: 0.75, overlap: 0.15, extraWalk: 0.1, visitBase: 5, visitPer: 3, readPause: 15, idle: 0.05, policy: 'steady', tickets: 'area', finds: 'fork' });
    expect(FIND_DETOUR).toBe(60);
  });
  it('fast expert: only the tickets that pay for their time', () => {
    expect(MODELS.expert).toMatchObject({ share: 0.95, overlap: 0.05, extraWalk: 0, visitBase: 2, visitPer: 1, readPause: 5, idle: 0, policy: 'expert', tickets: 'pays', finds: 'fork' });
  });
  it('casual: every ticket offered, finds as they turn up', () => {
    expect(MODELS.casual).toMatchObject({ share: 0.6, overlap: 0.25, extraWalk: 0.25, visitBase: 10, visitPer: 5, readPause: 30, idle: 0.15, policy: 'casual', tickets: 'all', finds: 'seen' });
  });
  it('the completionist of the policy matrix: the reference\'s hands, every ticket and every find', () => {
    const { id: _id, label: _label, policy: _policy, tickets: _tickets, finds: _finds, ...hands } = MODELS.steady;
    expect(MODELS.completionist).toMatchObject({ ...hands, policy: 'completionist', tickets: 'all', finds: 'all' });
  });
});

function freshShift(): Sim {
  const sim = createSim({ seed: HOUSE_SEED, world: worldOf(HOUSE_SEED) });
  refreshDerived(sim);
  return sim;
}

function openAffordable(sim: Sim): number[] {
  const out: number[] = [];
  for (let i = 0; i < CATALOG.length; i++) {
    const item = CATALOG[i];
    if (item.planned || sim.s.levels[i] >= levelCount(item) || !requirementsMet(sim, item)) continue;
    if (priceMc(item, sim.s.levels[i] + 1) <= sim.s.money) out.push(i);
  }
  return out;
}

const priceOf = (sim: Sim, i: number): number => priceMc(CATALOG[i], sim.s.levels[i] + 1);

describe('the buying policies follow the brief', () => {
  it('casual buys the cheapest affordable item', () => {
    for (const dollars of [0.3, 3, 60]) {
      const sim = freshShift();
      sim.s.money = dollars * 100_000;
      const can = openAffordable(sim);
      expect(can.length).toBeGreaterThan(0);
      const cheapest = Math.min(...can.map((i) => priceOf(sim, i)));
      const pick = new Policy('casual', 1).next(sim);
      expect(pick).not.toBeNull();
      expect(priceOf(sim, pick!.idx)).toBe(cheapest);
    }
  });

  it('steady takes an affordable unlock or certificate first, the cheapest of them', () => {
    const sim = freshShift();
    sim.s.money = 60 * 100_000;
    const gates = openAffordable(sim).filter((i) => CATALOG[i].kind === 'unlock' || CATALOG[i].kind === 'cert');
    expect(gates.length).toBeGreaterThan(0);
    const pick = new Policy('steady', 1).next(sim);
    expect(pick).not.toBeNull();
    expect(gates).toContain(pick!.idx);
    expect(priceOf(sim, pick!.idx)).toBe(Math.min(...gates.map((i) => priceOf(sim, i))));
  });

  it('an item that never pays for itself is never the best payback: with nothing that pays back, steady buys only on its random fifth', () => {
    // a fresh shift has no play to judge from, so no item has a payback yet
    const sim = freshShift();
    sim.s.money = 0.35 * 100_000;
    const can = openAffordable(sim).filter((i) => CATALOG[i].kind !== 'unlock' && CATALOG[i].kind !== 'cert');
    expect(can.length).toBeGreaterThanOrEqual(2);
    const policy = new Policy('steady', 7);
    let none = 0;
    const picks = new Map<number, number>();
    for (let k = 0; k < 2000; k++) {
      const c = policy.next(sim);
      if (c === null) none++;
      else {
        expect(c.why).toBe('random');
        picks.set(c.idx, (picks.get(c.idx) ?? 0) + 1);
      }
    }
    expect(Math.abs(none / 2000 - 0.8)).toBeLessThan(0.04);
    for (const i of can) expect(Math.abs((picks.get(i) ?? 0) / 2000 - 0.2 / can.length), CATALOG[i].id).toBeLessThan(0.04);
    // the expert, which always buys the best payback, buys nothing
    expect(new Policy('expert', 7).next(sim)).toBeNull();
  });

  it('no policy buys what it cannot pay for', () => {
    for (const id of ['steady', 'expert', 'casual'] as const) {
      const sim = freshShift();
      sim.s.money = 0;
      expect(new Policy(id, 1).next(sim)).toBeNull();
    }
  });

  // The saving rules, probed at the boundaries on real states: the reference
  // player's own run is paused each minute and the policies are asked what
  // they would buy with chosen amounts of money (the money is put back).
  describe('saving', () => {
    interface Probe {
      minute: number;
      steady?: { at89: number | null; at91: number | null; rest: number[]; picks: Map<number, number>; best: number };
      expert?: { at179: number | null; at181: number | null; expect181: number };
    }
    const probes: Probe[] = [];
    beforeAll(() => {
      const w: Window = { secs: 0, c: new Float64Array(64) };
      runModel(HOUSE_SEED, 'steady', 45 * 60, (sim) => {
        const minute = Math.round(sim.s.tick / 3600);
        if (minute < 5) return;
        playWindow(sim, PAYBACK_WINDOW, w); // the window the policies read (D137)
        const income = incomeRate(w); // mc a second
        if (!(income > 0)) return;
        const money = sim.s.money;
        const items = openItems(sim);
        const isGate = (i: number): boolean => CATALOG[i].kind === 'unlock' || CATALOG[i].kind === 'cert';
        const pb = (i: number): number => policyPayback(sim, i, w) ?? Infinity;
        const probe: Probe = { minute };
        try {
          // steady: the cheapest gate 89 s away is saved for; 91 s away it is not
          const gates = items.filter(isGate).sort((a, b) => priceOf(sim, a) - priceOf(sim, b));
          if (gates.length > 0) {
            const g = priceOf(sim, gates[0]);
            const m91 = Math.floor(g - 91 * income);
            const rest = items.filter((i) => !isGate(i) && priceOf(sim, i) <= m91);
            if (m91 > 0 && rest.length >= 2) {
              sim.s.money = Math.ceil(g - 89 * income);
              const at89 = new Policy('steady', 7).next(sim)?.idx ?? null;
              sim.s.money = m91;
              const policy = new Policy('steady', 7);
              const at91 = policy.next(sim)?.idx ?? null;
              const picks = new Map<number, number>();
              for (let k = 0; k < 2000; k++) {
                const c = policy.next(sim)?.idx ?? -1;
                picks.set(c, (picks.get(c) ?? 0) + 1);
              }
              // the best payback among items that pay for themselves at all
              let best = -1;
              for (const i of rest) {
                if (!Number.isFinite(pb(i))) continue;
                if (best < 0 || pb(i) < pb(best) || (pb(i) === pb(best) && priceOf(sim, i) < priceOf(sim, best))) best = i;
              }
              if (best >= 0) probe.steady = { at89, at91, rest, picks, best };
            }
          }
          // expert: the best buy 179 s away is waited for; 181 s away the best within three minutes is bought
          const ranked = [...items].sort((a, b) => pb(a) - pb(b) || priceOf(sim, a) - priceOf(sim, b));
          const top = ranked[0];
          if (top !== undefined && Number.isFinite(pb(top))) {
            const p = priceOf(sim, top);
            const m181 = Math.floor(p - 181 * income);
            const reach = m181 + 180 * income;
            const within = ranked.filter((i) => priceOf(sim, i) <= reach);
            if (m181 > 0 && within.length > 0 && priceOf(sim, within[0]) <= m181) {
              sim.s.money = Math.ceil(p - 179 * income);
              const at179 = new Policy('expert', 7).next(sim)?.idx ?? null;
              sim.s.money = m181;
              const at181 = new Policy('expert', 7).next(sim)?.idx ?? null;
              probe.expert = { at179, at181, expect181: within[0] };
            }
          }
        } finally {
          sim.s.money = money;
        }
        if (probe.steady || probe.expert) probes.push(probe);
      });
    });

    it('steady saves for an unlock or certificate under 90 s of income away, and not for one further off', () => {
      const seen = probes.filter((p) => p.steady);
      expect(seen.length).toBeGreaterThanOrEqual(3);
      for (const { minute, steady } of seen) {
        expect(steady!.at89, `minute ${minute}: 89 s away`).toBeNull();
        expect(steady!.at91, `minute ${minute}: 91 s away`).not.toBeNull();
        expect(steady!.rest, `minute ${minute}`).toContain(steady!.at91);
      }
    });

    it('steady takes the best payback four times in five, and any affordable item otherwise', () => {
      const seen = probes.filter((p) => p.steady);
      expect(seen.length).toBeGreaterThanOrEqual(3);
      for (const { minute, steady } of seen) {
        const { picks, best, rest } = steady!;
        const n = rest.length;
        for (const i of picks.keys()) expect(rest, `minute ${minute}`).toContain(i);
        // the fifth time is a fair draw over every affordable item, the best one included
        expect(Math.abs(picks.get(best)! / 2000 - (0.8 + 0.2 / n)), `minute ${minute}`).toBeLessThan(0.04);
        for (const i of rest) if (i !== best) expect(Math.abs((picks.get(i) ?? 0) / 2000 - 0.2 / n), `minute ${minute} ${CATALOG[i].id}`).toBeLessThan(0.04);
      }
    });

    it('the expert waits up to three minutes of income for the best buy, and no longer', () => {
      const seen = probes.filter((p) => p.expert);
      expect(seen.length).toBeGreaterThanOrEqual(3);
      for (const { minute, expert } of seen) {
        expect(expert!.at179, `minute ${minute}: 179 s away`).toBeNull();
        expect(expert!.at181, `minute ${minute}: 181 s away`).toBe(expert!.expect181);
      }
    });
  });
});

describe('the band limits are the brief\'s', () => {
  let base: RunResult;
  beforeAll(() => {
    base = runModel(HOUSE_SEED, 'steady', 62 * 60);
  });

  const gate = (r: RunResult, id: string): boolean => {
    const b = steadyBands(r).find((x) => x.id === id);
    if (!b) throw new Error(`no band ${id}`);
    expect(b.gate).toBe(true);
    return b.pass;
  };
  const withFirst = (key: string, secs: number): RunResult => ({ ...base, firsts: { ...base.firsts, [key]: secs } });

  it('a band that is shown and not gated says why in the report, and only such a band does', () => {
    expect(steadyBands(base).filter((b) => !b.gate).map((b) => b.id).sort()).toEqual(Object.keys(REPORTED).sort());
    // every tool has its name in the report's tables
    expect(TOOL_NAMES.length).toBe(TOOLS.length);
  });

  it('the plaques no player is written to earn: the report says how many runs came by each all the same (D178)', () => {
    expect(byTheWay([{ id: 'theHair', runs: 46 }, { id: 'refund', runs: 0 }], 125)).toBe('theHair, which 46 of the 125 runs come by all the same; refund, which no run earns');
  });

  it('the reference run meets every gated band it can measure (the whole-game bands need the bell; none is held open since LG-7)', () => {
    const missed = steadyBands(base)
      .filter((b) => b.gate && !b.pass && !WHOLE_GAME_BANDS.includes(b.id))
      .map((b) => `${b.id} ${b.value}`);
    expect(missed).toEqual([]);
  });

  it('first minutes: pluck 10 s, sale 60 s, purchase 2 min, brush 5 min, tile 6 min', () => {
    for (const [id, key, limit] of [
      ['first.pluck', 'pluck', 10],
      ['first.sale', 'sale', 60],
      ['first.purchase', 'purchase', 120],
      ['first.brush', 'brush', 300],
      ['first.tile', 'tile', 360],
      ['first.inlet', 'inlet', 22 * 60],
      ['first.cert2', 'cert2', 22 * 60],
    ] as const) {
      expect(gate(withFirst(key, limit), id), `${id} at the limit`).toBe(true);
      expect(gate(withFirst(key, limit + 0.05), id), `${id} past the limit`).toBe(false);
    }
  });

  it('first crew between minutes 18 and 30', () => {
    expect(gate(withFirst('crew', 18 * 60), 'first.crew')).toBe(true);
    expect(gate(withFirst('crew', 18 * 60 - 0.05), 'first.crew')).toBe(false);
    expect(gate(withFirst('crew', 30 * 60), 'first.crew')).toBe(true);
    expect(gate(withFirst('crew', 30 * 60 + 0.05), 'first.crew')).toBe(false);
  });

  it('purchases: 8 by minute 10, 25 by minute 30', () => {
    const buys = (n: number, atMin: number): RunResult['purchases'] => Array.from({ length: n }, () => ({ ...base.purchases[0], tick: atMin * 3600 }));
    expect(gate({ ...base, purchases: buys(8, 9) }, 'buys.10')).toBe(true);
    expect(gate({ ...base, purchases: buys(7, 9) }, 'buys.10')).toBe(false);
    expect(gate({ ...base, purchases: buys(7, 10) }, 'buys.10')).toBe(false);
    expect(gate({ ...base, purchases: buys(25, 29) }, 'buys.30')).toBe(true);
    expect(gate({ ...base, purchases: buys(24, 29) }, 'buys.30')).toBe(false);
  });

  it('purchase cadence: median gap 60 s to 0:30, 90 s after, never over 4 minutes for the best-payback policy', () => {
    // purchases every `early` seconds to 0:30, then every `late` seconds, with one gap of `long` seconds near 0:40
    const buys = (early: number, late: number, long: number): RunResult['purchases'] => {
      const ts: number[] = [];
      for (let t = early; t < 1800; t += early) ts.push(t);
      for (let t = 1800; t < 2400; t += late) ts.push(t);
      for (let t = ts[ts.length - 1] + long; t < 3700; t += late) ts.push(t);
      return ts.map((t) => ({ ...base.purchases[0], tick: t * 60 }));
    };
    expect(gate({ ...base, purchases: buys(60, 90, 240) }, 'cadence.0-30')).toBe(true);
    expect(gate({ ...base, purchases: buys(61, 90, 240) }, 'cadence.0-30')).toBe(false);
    expect(gate({ ...base, purchases: buys(60, 90, 240) }, 'cadence.30-180')).toBe(true);
    expect(gate({ ...base, purchases: buys(60, 92, 240) }, 'cadence.30-180')).toBe(false);
    // the 4-minute ceiling is held by the policy that buys the best affordable item (D186)
    const best = (r: RunResult): boolean => {
      const b = bestGapBand(r);
      expect(b.gate).toBe(true);
      return b.pass;
    };
    expect(best({ ...base, purchases: buys(60, 90, 240) })).toBe(true);
    expect(best({ ...base, purchases: buys(60, 90, 241) })).toBe(false);
  });

  it('something new: a median gap of 8 minutes or less, and none longer than 15', () => {
    // beats at the given minutes of the 62-minute run; the gaps run from the start to its end
    const beats = (mins: number[]): RunResult => ({ ...base, beats: mins.map((m) => ({ t: m * 60, id: `beat${m}`, what: 'something new' })) });
    const every = (step: number): number[] => {
      const out: number[] = [];
      for (let m = step; m < 62; m += step) out.push(m);
      return out;
    };
    // every 8 minutes: gaps of 8 and a last one of 6
    expect(gate(beats(every(8)), 'novelty.median')).toBe(true);
    expect(gate(beats(every(8.02)), 'novelty.median')).toBe(false);
    // short gaps around one of exactly 15 minutes, then a second longer
    expect(gate(beats([5, 10, 15, 20, 35, 40, 45, 50, 55, 60]), 'novelty.max')).toBe(true);
    expect(gate(beats([5, 10, 15, 20, 35.02, 40, 45, 50, 55, 60]), 'novelty.max')).toBe(false);
  });

  it('milestones: one at least every 15 minutes until the countdown; none within 5 where a threshold was chosen (D199)', () => {
    const at = (kind: string, n: number): number => {
      const i = MILESTONES.findIndex((m) => m.kind === kind && Math.abs(m.n - n) < 1e-12);
      if (i < 0) throw new Error(`no milestone ${kind} ${n}`);
      return i;
    };
    // milestones at the given minutes, in the table's order of arrival; the run ends at `end` minutes
    const run = (pairs: [string, number, number][], end = 300): RunResult => ({ ...base, secs: end * 60, milestones: pairs.map(([kind, n, m]) => ({ t: m * 60, index: at(kind, n) })) });
    const band = (r: RunResult, id: string): boolean => {
      const b = milestoneBands(r).find((x) => x.id === id)!;
      expect(b.gate).toBe(true);
      // the reference's bands carry them
      expect(steadyBands(r).find((x) => x.id === id)!.pass).toBe(b.pass);
      return b.pass;
    };
    const early: [string, number, number][] = [['ladder', 1000, 6], ['ladder', 2000, 8], ['ladder', 5000, 12], ['ladder', 10_000, 15]];
    // the brief's own first rungs, two to four minutes apart, are not held to the five-minute floor
    expect(band(run(early, 20), 'milestone.floor')).toBe(true);
    expect(band(run(early, 20), 'milestone.gap')).toBe(true);
    // a gap of exactly 15 minutes passes, a second more does not; the start of the shift counts as the first end
    expect(band(run([...early, ['ladder', 20_000, 30]], 31), 'milestone.gap')).toBe(true);
    expect(band(run([...early, ['ladder', 20_000, 30 + 1 / 60]], 31), 'milestone.gap')).toBe(false);
    expect(band(run([['ladder', 1000, 15 + 1 / 60]], 16), 'milestone.gap')).toBe(false);
    // a run cut off before the countdown: the stretch since its last milestone counts too
    expect(band(run(early, 30), 'milestone.gap')).toBe(true);
    expect(band(run(early, 30 + 1 / 60), 'milestone.gap')).toBe(false);
    // the countdown's first step ends the last gap; the countdown itself may come fast
    // (every milestone before it ten minutes apart, the last of them, 90%, at `last` minutes)
    const upTo = (last: number): [string, number, number][] => {
      const before = MILESTONES.filter((m) => m.kind !== 'countdown');
      return before.map((m, k) => [m.kind, m.n, last - 10 * (before.length - 1 - k)]);
    };
    const late = (cd: number): [string, number, number][] => [...upTo(300), ['countdown', 1_000_000, cd], ['countdown', 100_000, cd + 1], ['countdown', 10_000, cd + 1.5]];
    expect(band(run(late(315), 400), 'milestone.gap')).toBe(true);
    expect(band(run(late(315 + 1 / 60), 400), 'milestone.gap')).toBe(false);
    expect(band(run(late(315), 400), 'milestone.floor')).toBe(true);
    // a chosen threshold (1,250,000 or 45%) at either end of a gap: five minutes is enough, a second less is not
    expect(band(run([['ladder', 1_000_000, 90], ['ladder', 1_250_000, 95], ['ladder', 1_500_000, 100]], 101), 'milestone.floor')).toBe(true);
    expect(band(run([['ladder', 1_000_000, 90], ['ladder', 1_250_000, 95 - 1 / 60], ['ladder', 1_500_000, 104]], 105), 'milestone.floor')).toBe(false);
    expect(band(run([['share', 0.4, 190], ['share', 0.45, 200], ['share', 0.5, 205 - 1 / 60]], 206), 'milestone.floor')).toBe(false);
    // two of the brief's own (the tenths) closer than five minutes: shown, not held to the floor
    expect(band(run([['share', 0.7, 190], ['share', 0.8, 194]], 200), 'milestone.floor')).toBe(true);
  });

  it('milestones in the matrix report: every player and seed, what is out of the band in bold (D199)', () => {
    const idx = (n: number): number => MILESTONES.findIndex((m) => m.kind === 'ladder' && m.n === n);
    // two milestones, at 6 and 10 minutes, and a run that ends at `end` minutes
    const run = (model: RunResult['model'], seed: number, end: number, second = 2000): RunResult => ({
      ...base,
      model,
      seed,
      secs: end * 60,
      milestones: [
        { t: 6 * 60, index: idx(second === 2000 ? 1000 : 1_000_000) },
        { t: 10 * 60, index: idx(second) },
      ],
    });
    const L = milestoneSpacingTable([run('steady', HOUSE_SEED, 20), run('steady', 11, 26), run('casual', HOUSE_SEED, 20, 1_250_000), run('casual', 11, 20)], ['steady', 'casual']);
    expect(L[0]).toBe('## Milestone spacing, every player');
    expect(L).toContain('| Player | house | 11 |');
    // the longest gap (here the stretch to the end of the run), then the shortest where a threshold was chosen
    expect(L).toContain(`| ${MODELS.steady.label} (gated) | 10:00 / - | **16:00** / - |`);
    expect(L).toContain(`| ${MODELS.casual.label} | 10:00 / **4:00** | 10:00 / - |`);
  });

  it('payback: a median of a minute or two in the first five minutes', () => {
    // two rate levels bought in the first five minutes, both paying back in `secs`, and one after
    const at = (secs: number): RunResult => ({
      ...base,
      purchases: [
        { ...base.purchases[0], item: 'tweezers.speed', level: 1, tick: 60 * 60, payback: secs, why: 'best' },
        { ...base.purchases[0], item: 'tweezers.speed', level: 2, tick: 120 * 60, payback: secs, why: 'best' },
        { ...base.purchases[0], item: 'brush.radius', level: 1, tick: 300 * 60, payback: 1000, why: 'best' },
      ],
    });
    expect(gate(at(60), 'payback.start')).toBe(true);
    expect(gate(at(120), 'payback.start')).toBe(true);
    expect(gate(at(59.9), 'payback.start')).toBe(false);
    expect(gate(at(120.1), 'payback.start')).toBe(false);
  });

  it('payback: one rule for the catalog card and the band (D198)', () => {
    // which levels are which, read from the table: time is friction and the hookup; the unlocks that earn are income
    const of = (w: string): string[] => CATALOG.filter((c) => worthOf(c) === w).map((c) => c.id);
    expect(of('time')).toEqual(CATALOG.filter((c) => c.kind === 'friction' || c.id === 'carry.hookup').map((c) => c.id));
    expect(of('income').filter((id) => CATALOG.find((c) => c.id === id)!.kind === 'unlock')).toEqual([
      'brush.unlock', 'scraper.unlock', 'vac.unlock', 'ride.unlock', 'fan.unlock', 'crew.ants', 'crew.bots', 'crew.posts', 'crew.flies', 'crew.flag',
    ]);
    expect(of('none')).toEqual(CATALOG.filter((c) => c.kind === 'convenience' || c.kind === 'cert').map((c) => c.id));
    type Buy = RunResult['purchases'][number];
    const buy = (item: string, level: number, payback: number | null, why: Buy['why'] = 'best', saves: number | null = null): Buy => ({
      ...base.purchases[0], item, level, tick: 10 * 3600, payback, saves, plucking: null, why,
    });
    const r: RunResult = {
      ...base,
      purchases: [
        // the player's own time: friction and the hookup, never judged however their income estimate reads
        buy('carry.tub', 1, 5, 'best', 2.1),
        buy('legs.skates', 1, 5, 'random', 0.4),
        buy('carry.hookup', 1, 5, 'gate', 4.3),
        // the late tweezers: judged with a payback in view, unseen with none
        buy('tweezers.speed', 3, 600),
        buy('tweezers.speed', 4, Infinity, 'random'),
        // unlocks that earn: a tool, a crew, the flag (a stated share of income)
        buy('brush.unlock', 1, 600, 'gate'),
        buy('crew.ants', 1, 600, 'gate'),
        buy('crew.flag', 1, 600, 'gate'),
        // convenience items and certificates: never
        buy('legs.permits', 1, 5),
        buy('tweezers.snap', 1, 5),
        buy('paper.cert', 1, null, 'gate'),
      ],
    };
    const ids = (xs: { item: string; level: number }[]): string[] => xs.map((p) => `${p.item} ${p.level}`);
    expect(ids(paybacks(r))).toEqual(['tweezers.speed 3', 'brush.unlock 1', 'crew.ants 1', 'crew.flag 1']);
    expect(ids(paybacks(r, 'unseen'))).toEqual(['tweezers.speed 4']);
    expect(ids(timeSavers(r))).toEqual(['carry.tub 1', 'legs.skates 1', 'carry.hookup 1']);
    // a friction level or a convenience paying back in 5 s does not trip the 20-s floor; a judged level does
    expect(gate(r, 'payback.min')).toBe(true);
    expect(gate({ ...r, purchases: [...r.purchases, buy('tweezers.speed', 5, 5)] }, 'payback.min')).toBe(false);
    // the time savers are shown for the repricing, never gated
    const time = steadyBands(r).find((b) => b.id === 'payback.time')!;
    expect(time.gate).toBe(false);
    expect(time.value).toBe('3 bought, 2 chosen, 1 random; saving 0.4 s to 4.3 s a minute, median 2.1 s');
  });

  // Every payback band, limit by limit (docs/SPEC.md, "Economy health"; D107, D108, D143, D198, and D207's reading
  // of "rises smoothly" and "about 40 minutes"): small lists of purchases just inside and just outside each limit, and
  // the same lists bought as each kind of level the bands leave out, so that a change to a limit or an exclusion fails
  describe('the payback bands, limit by limit', () => {
    type Bought = RunResult['purchases'][number];
    /** A purchase `t` seconds into the shift that paid back in `s` seconds at purchase (null: no estimate; Infinity: none in view). */
    const at = (t: number, s: number | null, item = 'brush.radius', why: Bought['why'] = 'best', level = 1): Bought => ({
      ...base.purchases[0],
      item,
      level,
      tick: Math.round(t * 60),
      payback: s,
      saves: null,
      plucking: null,
      why,
    });
    /** One judged level a half hour, ten minutes in, paying back in `mins[h]` minutes (null: none that half hour). */
    const halves = (mins: (number | null)[], extra: Bought[] = [], secs = mins.length * 1800): RunResult => ({
      ...base,
      secs,
      purchases: [...mins.flatMap((m, h) => (m === null ? [] : [at(h * 1800 + 600, m * 60)])), ...extra],
    });
    const valueOf = (r: RunResult, id: string): string => steadyBands(r).find((b) => b.id === id)!.value;

    it('payback.min: no level that earns pays back in under 20 s, however it was chosen', () => {
      const r = (s: number, why: Bought['why'] = 'best'): RunResult => ({ ...base, purchases: [at(600, 300), at(900, s, 'paper.raise', why)] });
      expect(gate(r(20), 'payback.min')).toBe(true);
      expect(gate(r(19.9), 'payback.min')).toBe(false);
      for (const why of ['random', 'gate', 'stuck'] as const) expect(gate(r(19.9, why), 'payback.min'), why).toBe(false);
    });

    it('payback.start: the median of the levels bought before 5:00, from 60 to 120 s', () => {
      const r = (buys: Bought[]): RunResult => ({ ...base, purchases: [...buys, at(600, 2000)] });
      // two levels: the mean of the two (50 and 130 s: 90 s; 50 and 191 s: 120.5 s)
      expect(gate(r([at(60, 50), at(120, 130)]), 'payback.start')).toBe(true);
      expect(gate(r([at(60, 50), at(120, 191)]), 'payback.start')).toBe(false);
      // the five minutes end at 5:00: a level bought a tick before counts, one bought at 5:00 does not
      expect(gate(r([at(60, 90), at(300 - 1 / 60, 400)]), 'payback.start')).toBe(false);
      expect(gate(r([at(60, 90), at(300, 400)]), 'payback.start')).toBe(true);
      // nothing judged in the first five minutes is not "a minute or two"
      expect(gate(r([]), 'payback.start')).toBe(false);
    });

    /** The matrix's payback.rise on these runs pooled (D216): it is gated; is it met? */
    const pooled = (runs: RunResult[]): boolean => {
      const b = paybackRiseBand(runs);
      expect(b.id).toBe('payback.rise');
      expect(b.gate).toBe(true);
      return b.pass;
    };

    it('payback.rise: no half-hour median more than a fifth below the highest before it', () => {
      // one run pooled alone is read as the run's own half hours
      const rise = (mins: (number | null)[]): boolean => pooled([halves(mins)]);
      expect(rise([7, 14, 20, 16])).toBe(true);
      expect(rise([7, 14, 20, 16 - 1 / 60])).toBe(false);
      // against the highest so far, not the half hour before: a slow slide adds up (15.9 is 94% of 17, 79.5% of 20)
      expect(rise([10, 20, 17, 16.1])).toBe(true);
      expect(rise([10, 20, 17, 15.9])).toBe(false);
      // a pause, or a rise of any size, is met; a spike is a fall after it
      expect(rise([10, 10, 10, 10])).toBe(true);
      expect(rise([1, 20, 40])).toBe(true);
      expect(rise([10, 30, 23.9])).toBe(false);
      // a half hour with nothing judged is passed over, and the highest so far carries across it
      expect(rise([20, null, 16])).toBe(true);
      expect(rise([20, null, 15.9])).toBe(false);
      expect(paybackRiseBand([halves([20, null, 16])]).value).toBe('0-30: 20:00 (1); 60-90: 16:00 (1)');
    });

    it('payback.rise: no half-hour median over 44 minutes ("about 40", a tenth over, as D50 reads "about")', () => {
      const rise = (mins: number[]): boolean => pooled([halves(mins)]);
      expect(rise([10, 20, 30, 44])).toBe(true);
      expect(rise([10, 20, 30, 44 + 1 / 600])).toBe(false);
      // in every half hour, not only the last hour's (40 is 91% of 44: nothing falls by a fifth here)
      expect(rise([10, 44, 40, 40])).toBe(true);
      expect(rise([10, 44 + 1 / 600, 40, 40])).toBe(false);
    });

    it('payback.rise: the seeds pooled, each half hour the median of all their levels together (D216)', () => {
      // one seed falls by a quarter alone (20 to 15), the other rises; pooled, 17 then 16.5: met
      const a = halves([10, 20, 15]);
      const b = { ...halves([10, 14, 18]), seed: 11 };
      expect([pooled([a]), pooled([b]), pooled([a, b])]).toEqual([false, true, true]);
      expect(paybackRiseBand([a, b]).value).toBe('0-30: 10:00 (2); 30-60: 17:00 (2); 60-90: 16:30 (2)');
      // the median of the levels, not of the seeds' medians: three levels at 30 and one at 10 make 30, where the two
      // seeds' medians (30 and 10) would make 20; so 23 after it is a fall of more than a fifth
      const three = (mins: number): Bought[] => [at(1800 + 300, mins * 60), at(1800 + 600, mins * 60), at(1800 + 900, mins * 60)];
      const c = halves([10, null, 23], three(30));
      const d = { ...halves([10, 10, 23]), seed: 22 };
      expect(paybackRiseBand([c, d]).value).toBe('0-30: 10:00 (2); 30-60: 30:00 (4); 60-90: 23:00 (2)');
      expect(pooled([c, d])).toBe(false);
      // and the pooled ceiling: one seed's half hour over 44 minutes is no miss while the pool's median is under it
      expect([pooled([halves([10, 50])]), pooled([halves([10, 50]), { ...halves([10, 30]), seed: 33 }, { ...halves([10, 40]), seed: 44 }])]).toEqual([false, true]);
    });

    it('payback.rise and payback.outliers read only the half hours the run covers in full (D108)', () => {
      // two full half hours, then levels bought from 1:00:30, every 30 s, paying back in the given minutes
      const run = (secs: number, stub: number[]): RunResult => halves([10, 20], stub.map((m, k) => at(3630 + 30 * k, m * 60)), secs);
      // a level that would be a fall, and one that would be over the ceiling: judged once 1:00 to 1:30 is covered in full
      for (const stub of [[1], [50]]) {
        expect(pooled([run(62 * 60, stub)]), `${stub}`).toBe(true);
        expect(pooled([run(90 * 60 - 1 / 60, stub)]), `${stub}`).toBe(true);
        expect(pooled([run(90 * 60, stub)]), `${stub}`).toBe(false);
        // pooled, only the half hours that every seed's run covers in full: the shorter run decides
        const longer = { ...halves([10, 20, stub[0]]), seed: 11 };
        expect(pooled([run(90 * 60 - 1 / 60, stub), longer]), `${stub}`).toBe(true);
        expect(pooled([longer, run(90 * 60 - 1 / 60, stub)]), `${stub}`).toBe(true);
        expect(pooled([run(90 * 60, stub), longer]), `${stub}`).toBe(false);
      }
      // three levels, one of them twelve times the others
      expect(gate(run(62 * 60, [10, 10, 120]), 'payback.outliers')).toBe(true);
      expect(gate(run(90 * 60, [10, 10, 120]), 'payback.outliers')).toBe(false);
    });

    it("payback.rise.seed: one seed's own reading, the same rule, shown and never gated (D216)", () => {
      for (const mins of [[7, 14, 20, 16], [7, 14, 20, 15.9], [10, 44, 40], [10, 44 + 1 / 600, 40], [20, null, 16]]) {
        const r = halves(mins);
        const own = steadyBands(r).find((x) => x.id === 'payback.rise.seed')!;
        expect(own.gate, `${mins}`).toBe(false);
        expect(own.pass, `${mins}`).toBe(pooled([r]));
      }
      expect(valueOf(halves([20, null, 16]), 'payback.rise.seed')).toBe('0-30: 20:00; 60-90: 16:00');
      // no band of one run is called payback.rise: that id is the matrix's pooled band, and nothing holds it open
      expect(steadyBands(halves([10, 20, 15])).some((x) => x.id === 'payback.rise')).toBe(false);
      expect(RISE_FALL).toBe(0.2);
      expect(RISE_MAX).toBe(44 * 60);
    });

    it('payback.outliers: judged against its own run\'s half-hour median, not the pooled one (D216)', () => {
      // a level at 35 minutes among two at 10: 3.5 times its own run's median, though the pool's would be 37:30
      const r = halves([10, null], [at(1800 + 300, 600), at(1800 + 600, 600), at(1800 + 900, 35 * 60)]);
      const other = { ...halves([10, null], [at(1800 + 300, 2400), at(1800 + 600, 2400), at(1800 + 900, 2400)]), seed: 11 };
      expect(paybackRiseBand([r, other]).value).toBe('0-30: 10:00 (2); 30-60: 37:30 (6)');
      expect(gate(r, 'payback.outliers')).toBe(false);
      expect(valueOf(r, 'payback.outliers')).toBe('1 of 4: brush.radius 1 at 45:00 3.5x');
    });

    it('payback.rise in the matrix report: every seed\'s medians beside the pooled, what the band would judge in bold (D216)', () => {
      // the house seed slides (17 is 85% of its highest, 15.9 is 79.5%); seed 11 falls, then goes over the ceiling in a
      // half hour the house run does not cover, so the pool stops before it; the pool falls too (13.95 is 79.7% of 17.5)
      const L = paybackRiseTable([halves([10, 20, 17, 15.9]), { ...halves([10, 14, 18, 12, 50]), seed: 11 }]);
      expect(L).toEqual([
        '| Half hour | house | 11 | The 2 pooled (gated) |',
        '|---|---|---|---|',
        '| 0:00-0:30 | 10:00 (1) | 10:00 (1) | 10:00 (2) |',
        '| 0:30-1:00 | 20:00 (1) | 14:00 (1) | 17:00 (2) |',
        '| 1:00-1:30 | 17:00 (1) | 18:00 (1) | 17:30 (2) |',
        '| 1:30-2:00 | **15:54 (1)** | **12:00 (1)** | **13:57 (2)** |',
        '| 2:00-2:30 | - | **50:00 (1)** | - |',
      ]);
    });

    it('payback.outliers: no level over three times the median of its own half hour', () => {
      // 0:00-0:30, three levels at 10 minutes; 0:30-1:00, three at 40 minutes; and one more
      const run = (extra: Bought): RunResult => ({
        ...base,
        secs: 3600,
        purchases: [at(300, 600), at(600, 600), at(900, 600), at(2100, 2400), at(2400, 2400), at(2700, 2400), extra],
      });
      expect(gate(run(at(1500, 1800)), 'payback.outliers')).toBe(true);
      expect(gate(run(at(1500, 1801)), 'payback.outliers')).toBe(false);
      // its own half hour's median, not a neighbour's: 3.5 times its 10 minutes is over, though under three times 40
      expect(gate(run(at(1500, 2100)), 'payback.outliers')).toBe(false);
      expect(valueOf(run(at(1500, 2100)), 'payback.outliers')).toBe('1 of 7: brush.radius 1 at 25:00 3.5x');
      // and 2.5 times its own 40 minutes is not, though ten times the half hour before
      expect(gate(run(at(1900, 6000)), 'payback.outliers')).toBe(true);
    });

    it('payback.unseen: a level bought with no payback in view is a random buy, never a chosen one', () => {
      const r = (why: Bought['why']): RunResult => ({ ...base, purchases: [at(600, 600), at(900, Infinity, 'tweezers.speed', why, 4)] });
      expect(gate(r('random'), 'payback.unseen')).toBe(true);
      expect(valueOf(r('random'), 'payback.unseen')).toBe('1 bought: tweezers.speed 4 at 15:00 (random)');
      for (const why of ['best', 'gate', 'stuck', 'cheapest'] as const) expect(gate(r(why), 'payback.unseen'), why).toBe(false);
      // a payback in view, however long, is judged instead; the policies hold one over five hours (a whole game) as none (D143)
      expect(NEVER_SECS).toBe(5 * 3600);
      const long: RunResult = { ...base, purchases: [at(600, 600), at(900, NEVER_SECS, 'tweezers.speed', 'best', 4)] };
      expect(paybacks(long).map((p) => `${p.item} ${p.level}`)).toEqual(['brush.radius 1', 'tweezers.speed 4']);
      expect(paybacks(long, 'unseen')).toEqual([]);
    });

    it("payback.plucking: the tweezers' own levels, bought with no payback in view, are judged by what they pay a player who plucks (D538)", () => {
      // two half hours, medians 10 and 20 minutes, and a level of the tweezers' own bought in the second
      const run = (plucking: number, payback: number | null = Infinity, secs = 3600, t = 2400): RunResult => ({
        ...base,
        secs,
        purchases: [at(300, 600), at(2100, 1200), at(2700, 1200), { ...at(t, payback, 'tweezers.multi', 'random', 2), plucking }],
      });
      expect(gate(run(3600), 'payback.plucking')).toBe(true);
      expect(valueOf(run(3600), 'payback.plucking')).toBe('0 of 1; the slowest tweezers.multi 2 at 40:00 60:00, 3.0x');
      expect(gate(run(3601), 'payback.plucking')).toBe(false);
      expect(valueOf(run(4200), 'payback.plucking')).toBe('1 of 1: tweezers.multi 2 at 40:00 70:00, 3.5x');
      // one bought an hour after it opened pays back in seconds: told, and no fault of its price
      expect(gate(run(19), 'payback.plucking')).toBe(true);
      expect(valueOf(run(19), 'payback.plucking')).toBe('0 of 1; the slowest tweezers.multi 2 at 40:00 0:19, 0.0x; under 20 s tweezers.multi 2 at 40:00 0:19, 0.0x');
      expect(valueOf(run(20), 'payback.plucking')).toBe('0 of 1; the slowest tweezers.multi 2 at 40:00 0:20, 0.0x');
      // with a payback in view, or no estimate, it is payback.outliers' or nobody's
      expect(valueOf(run(9000, 1200), 'payback.plucking')).toBe('0 of 0');
      expect(valueOf(run(9000, null), 'payback.plucking')).toBe('0 of 0');
      // only in a half hour the run covers in full (D108), and only levels of the tweezers' own
      expect(valueOf(run(9000, Infinity, 3500), 'payback.plucking')).toBe('0 of 0');
      const other: RunResult = { ...base, secs: 3600, purchases: [at(2100, 1200), at(2400, Infinity, 'vac.cone', 'random')] };
      expect(valueOf(other, 'payback.plucking')).toBe('0 of 0');
    });

    it("the payback of a tweezers' level is what a player who plucks without a pause earns more by, in the best paid certified zone (D538)", () => {
      expect(CATALOG.filter((c) => paysPlucking(c.stat)).map((c) => c.id)).toEqual(['tweezers.speed', 'tweezers.multi', 'paper.premium']);
      const sim = newSim();
      own(sim, { 'paper.cert': 3, 'tweezers.speed': 3, 'paper.premium': 1 });
      const zone = [1, 2, 3, 4].reduce((a, z) => (sim.valHand[z] > sim.valHand[a] ? z : a));
      expect(pluckingPay(sim)).toBe(sim.d.pluckRate * sim.valHand[zone]);
      own(sim, { 'tweezers.multi': 2 });
      expect(pluckingPay(sim)).toBe(sim.d.pluckRate * 3 * sim.valHand[zone]);
      // what it comes to in the hand: a minute of plucking pays that much, within the odd miss
      expect(base.purchases.every((p) => (p.plucking !== null) === paysPlucking(CATALOG.find((c) => c.id === p.item)!.stat))).toBe(true);
    });

    it('payback.time: the time savers are shown for the repricing and never gated, whatever they save or their payback reads', () => {
      const r: RunResult = {
        ...base,
        purchases: [at(600, 600), { ...at(700, 5, 'carry.tub'), saves: 0.04 }, { ...at(800, Infinity, 'legs.walk', 'random'), saves: 3 }, at(900, null, 'carry.hookup', 'gate')],
      };
      const b = steadyBands(r).find((x) => x.id === 'payback.time')!;
      expect(b.gate).toBe(false);
      expect(b.pass).toBe(true);
      // a saving not known at purchase (null, the hookup's here) is left out of the range and the median
      expect(b.value).toBe('3 bought, 2 chosen, 1 random; saving 0.0 s to 3.0 s a minute, median 1.5 s');
    });

    it('what the gated bands leave out: the time savers, convenience items, certificates, and a level with no estimate', () => {
      // a run that meets every gated payback band: 90 and 100 s before 5:00, half-hour medians 6:40, 15:00 and 18:20
      const kept = [at(60, 90), at(120, 100), at(600, 400), at(900, 500), at(1200, 600), at(2100, 800), at(2400, 900), at(2700, 1000), at(3900, 1000), at(4200, 1100), at(4500, 1200)];
      const run = (extra: Bought[]): RunResult => ({ ...base, secs: 5400, purchases: [...kept, ...extra] });
      // payback.rise is the matrix's band, read here on the one run pooled alone (D216); the others are each run's own
      const judge = (r: RunResult, id: string): boolean => (id === 'payback.rise' ? pooled([r]) : gate(r, id));
      const ids = ['payback.min', 'payback.start', 'payback.rise', 'payback.outliers', 'payback.unseen'];
      for (const id of ids) expect(judge(run([]), id), id).toBe(true);
      // purchases that break one band each when they are judged: seconds into the shift, payback in seconds
      const breaks: [string, [number, number][]][] = [
        ['payback.min', [[600, 5]]],
        ['payback.start', [[150, 1000], [200, 1000]]],
        ['payback.rise', [[3960, 30], [4020, 30], [4080, 30]]], // the last half hour's median falls to 8:35
        ['payback.rise', [[3960, 5000], [4020, 5000], [4080, 5000]]], // or rises to 51:40
        ['payback.outliers', [[2200, 9000]]],
        ['payback.unseen', [[2200, Infinity]]],
      ];
      for (const [id, list] of breaks) {
        const as = (item: string): Bought[] => list.map(([t, s]) => at(t, s, item));
        expect(judge(run(as('brush.radius')), id), `${id}: a level that earns`).toBe(false);
        // friction and the hookup (the player's own time), convenience items, certificates: whatever their estimate reads
        for (const item of ['carry.tub', 'legs.walk', 'carry.hookup', 'tweezers.snap', 'legs.permits', 'paper.cert']) {
          expect(judge(run(as(item)), id), `${id}: ${item}`).toBe(true);
        }
        // a level that earns, bought with no estimate (too little play to judge from)
        expect(judge(run(list.map(([t]) => at(t, null))), id), `${id}: no estimate`).toBe(true);
      }
    });
  });

  describe('the tool openings, limit by limit (D212)', () => {
    /** What one tool does in a minute: at work `secs` seconds, taking `perSec` sprinkles a second at work. */
    type Use = readonly [tool: number, secs: number, perSec: number];
    /** A run of `mins` whole minutes; in minute m (from 0) each tool in `plan(m)` works as given, and all it takes is the player's. */
    const played = (mins: number, plan: (m: number) => Use[], openings: Opening[]): RunResult => {
      const work = [0, 0, 0, 0, 0, 0];
      const took = [0, 0, 0, 0, 0, 0];
      let own = 0;
      const samples = Array.from({ length: mins }, (_, m): Sample => {
        for (const [k, secs, perSec] of plan(m)) {
          work[k] += secs;
          took[k] += secs * perSec;
          own += secs * perSec;
        }
        return { ...base.samples[0], t: (m + 1) * 60, toolWork: [...work], removedTool: [...took], removedPlayer: own };
      });
      return { ...base, secs: mins * 60, samples, openings };
    };
    /** A tool opening `t` seconds in, with these tools' work rates then (the rest 0). */
    const opens = (t: number, tool: number, rates: [number, number][]): Opening => {
      const rate = [0, 0, 0, 0, 0, 0];
      for (const [k, v] of rates) rate[k] = v;
      return { t, tool, rate };
    };
    const band = (r: RunResult, id: string): BandResult => steadyBands(r).find((b) => b.id === id)!;

    it('the reference run records each opening and the tool it replaced', () => {
      expect(toolOpenings(base).map((o) => [o.tool, o.old])).toEqual([[TOOL_BRUSH, TOOL_TWEEZERS], [TOOL_SCRAPER, TOOL_BRUSH]]);
    });

    it('tool.ahead: the new tool works at least 1.35 times as fast as the old one as it opens ("about 1.5", a tenth under)', () => {
      // the tweezers to 10:00, then the brush, which opens at 10:05
      const brush = (rate: number, more: Opening[] = []): RunResult =>
        played(20, (m) => [m < 10 ? [TOOL_TWEEZERS, 50, 10] : [TOOL_BRUSH, 50, 20]], [opens(605, TOOL_BRUSH, [[TOOL_TWEEZERS, 10], [TOOL_BRUSH, rate]]), ...more]);
      expect(gate(brush(13.5), 'tool.ahead')).toBe(true);
      expect(gate(brush(13.49), 'tool.ahead')).toBe(false);
      expect(band(brush(13.5), 'tool.ahead').value).toBe('brush 1.35x');
      // every opening is judged: one a little behind the limit is a miss
      const scraper = (rate: number): Opening => opens(1145, TOOL_SCRAPER, [[TOOL_BRUSH, 100], [TOOL_SCRAPER, rate]]);
      expect(gate(brush(13.5, [scraper(135)]), 'tool.ahead')).toBe(true);
      expect(gate(brush(13.5, [scraper(134.9)]), 'tool.ahead')).toBe(false);
    });

    it('tool.ahead: the old tool is the one most at work in the five minutes before the opening', () => {
      // the scraper opens at 20:30; tweezers to 15:00, then the brush for `brush` of the five minutes and the tweezers for the rest
      const run = (brush: number, scraper: number): RunResult =>
        played(30, (m) => [m >= 15 && m < 15 + brush ? [TOOL_BRUSH, 50, 100] : [TOOL_TWEEZERS, 50, 10]], [
          opens(1230, TOOL_SCRAPER, [[TOOL_TWEEZERS, 10], [TOOL_BRUSH, 100], [TOOL_SCRAPER, scraper]]),
        ]);
      // the brush most at work (150 s to 100 s; the tweezers' 750 s before 15:00 is not read): against the brush
      expect(toolOpenings(run(3, 135))[0].old).toBe(TOOL_BRUSH);
      expect(gate(run(3, 135), 'tool.ahead')).toBe(true);
      expect(gate(run(3, 134.9), 'tool.ahead')).toBe(false);
      // the tweezers most at work (150 s to 100 s): against the tweezers
      expect(toolOpenings(run(2, 134.9))[0].old).toBe(TOOL_TWEEZERS);
      expect(gate(run(2, 134.9), 'tool.ahead')).toBe(true);
    });

    it('tool.ahead: the fan is a second source beside the Glazier, read as the two together against the Glazier alone', () => {
      // the vac the most at work in the five minutes before; the fan still joins the Glazier
      const run = (fan: number): RunResult =>
        played(20, (m) => (m < 10 ? [[TOOL_VAC, 50, 1000], [TOOL_RIDE, 10, 3000]] : [[TOOL_RIDE, 50, 4000], [TOOL_FAN, 5, 1000]]), [
          opens(630, TOOL_FAN, [[TOOL_VAC, 1500], [TOOL_RIDE, 4000], [TOOL_FAN, fan]]),
        ]);
      expect(toolOpenings(run(1400))[0].old).toBe(TOOL_RIDE);
      expect(gate(run(1400), 'tool.ahead')).toBe(true);
      expect(gate(run(1399), 'tool.ahead')).toBe(false);
      expect(band(run(1400), 'tool.ahead').value).toBe('fan with the Glazier 1.35x');
    });

    it('tool.ahead.play: never behind in play, the new tool\'s take a second at work in the five minutes after at least the old one\'s in the five before', () => {
      // the brush opens at 10:30: the tweezers at 10 a second from 5:00 to 10:00, the brush at `after` from 11:00 to 16:00;
      // the tweezers' 100 a second before 5:00, and the minute the brush opens in, are not read
      const run = (after: number, mins = 20): RunResult =>
        played(mins, (m) => (m < 5 ? [[TOOL_TWEEZERS, 50, 100]] : m < 10 ? [[TOOL_TWEEZERS, 50, 10]] : m === 10 ? [[TOOL_TWEEZERS, 20, 1], [TOOL_BRUSH, 20, 1]] : [[TOOL_BRUSH, 50, after]]), [
          opens(630, TOOL_BRUSH, [[TOOL_TWEEZERS, 10], [TOOL_BRUSH, 20]]),
        ]);
      expect(gate(run(10), 'tool.ahead.play')).toBe(true);
      expect(gate(run(9.9), 'tool.ahead.play')).toBe(false);
      expect(band(run(15), 'tool.ahead.play').value).toBe('brush 1.50x');
      // a shift that ends before the five minutes after are over does not judge the opening
      expect(gate(run(5, 15), 'tool.ahead.play')).toBe(true);
      expect(band(run(5, 15), 'tool.ahead.play').value).toBe('n/a');
      expect(gate(run(5, 16), 'tool.ahead.play')).toBe(false);
    });

    it('tool.ahead.play: each tool at work 30 s or more in its five minutes, or the opening is a miss', () => {
      // the tweezers `before` seconds in all from 5:00 to 10:00, the brush `after` seconds in all from 11:00 to 16:00
      const run = (before: number, after: number): RunResult =>
        played(20, (m) => (m === 7 ? [[TOOL_TWEEZERS, before, 10]] : m === 12 ? [[TOOL_BRUSH, after, 20]] : []), [opens(630, TOOL_BRUSH, [[TOOL_TWEEZERS, 10], [TOOL_BRUSH, 20]])]);
      expect(gate(run(30, 30), 'tool.ahead.play')).toBe(true);
      expect(gate(run(30, 29), 'tool.ahead.play')).toBe(false);
      expect(gate(run(29, 30), 'tool.ahead.play')).toBe(false);
      expect(band(run(30, 29), 'tool.ahead.play').value).toBe('brush n/a (under 30 s at work)');
    });

    it('tool.ahead.play: for the fan, the Glazier and the fan together a second the Glazier is at work', () => {
      // the Glazier at 4,000 a second before; after, at 3,000 a second, with the fan adding `fan` a second for 10 s a minute
      const run = (fan: number): RunResult =>
        played(20, (m) => (m < 10 ? [[TOOL_RIDE, 50, 4000]] : [[TOOL_RIDE, 50, 3000], [TOOL_FAN, 10, fan]]), [opens(630, TOOL_FAN, [[TOOL_RIDE, 4000], [TOOL_FAN, 4000]])]);
      expect(gate(run(5000), 'tool.ahead.play')).toBe(true);
      expect(gate(run(4990), 'tool.ahead.play')).toBe(false);
    });

    it('tool.ahead.shift: the shift\'s own removal around an opening is shown, not gated (chance moves it by a fifth either way)', () => {
      const b = band(base, 'tool.ahead.shift');
      expect(b.gate).toBe(false);
      expect(b.value).toMatch(/^brush \d+\.\d\dx, scraper \d+\.\d\dx$/);
    });
  });

  it('share removed: 0.1-0.3% at 0:30, 0.6-1.6% at 1:00', () => {
    const at = (min: number, share: number): RunResult => ({ ...base, share: { ...base.share, [min]: share } });
    for (const [id, min, lo, hi] of [['share.0:30', 30, 0.001, 0.003], ['share.1:00', 60, 0.006, 0.016]] as const) {
      expect(gate(at(min, lo), id)).toBe(true);
      expect(gate(at(min, hi), id)).toBe(true);
      expect(gate(at(min, lo * 0.99), id)).toBe(false);
      expect(gate(at(min, hi * 1.01), id)).toBe(false);
    }
  });

  it('purchase cadence after 3:00: a median gap of 120 s until the catalog is bought out', () => {
    // a purchase a minute to 3:00, then one every `late` seconds for twenty minutes, then none
    const buys = (late: number): RunResult['purchases'] => {
      const ts: number[] = [];
      for (let t = 60; t < 10_800; t += 60) ts.push(t);
      for (let t = 10_800; t < 12_000; t += late) ts.push(t);
      return ts.map((t) => ({ ...base.purchases[0], tick: t * 60 }));
    };
    expect(gate({ ...base, secs: 15_000, purchases: buys(120) }, 'cadence.180+')).toBe(true);
    expect(gate({ ...base, secs: 15_000, purchases: buys(121) }, 'cadence.180+')).toBe(false);
  });

  /** A whole run of `mins` minutes whose share removed grows as `shareAt(minute)`, sampled each minute. */
  const whole = (mins: number, shareAt: (m: number) => number, extra: Partial<RunResult> = {}): RunResult => ({
    ...base,
    secs: mins * 60,
    samples: Array.from({ length: mins }, (_, k) => ({ ...base.samples[0], t: (k + 1) * 60, remaining: TOTAL_SPRINKLES * (1 - shareAt(k + 1)) })),
    ...extra,
  });

  it('share removed: 18-34% at 3:00, 55-80% at 4:00', () => {
    const at = (min: number, share: number): RunResult => ({ ...base, share: { ...base.share, [min]: share } });
    for (const [id, min, lo, hi] of [['share.3:00', 180, 0.18, 0.34], ['share.4:00', 240, 0.55, 0.8]] as const) {
      expect(gate(at(min, lo), id)).toBe(true);
      expect(gate(at(min, hi), id)).toBe(true);
      expect(gate(at(min, lo * 0.99), id)).toBe(false);
      expect(gate(at(min, hi * 1.01), id)).toBe(false);
    }
    // a shift that ended before 4:00 has removed it all by then
    expect(gate({ ...base, finish: 230 * 60 }, 'share.4:00')).toBe(false);
  });

  it('the finish between 4:15 and 5:00', () => {
    expect(gate({ ...base, finish: 255 * 60 }, 'finish')).toBe(true);
    expect(gate({ ...base, finish: 300 * 60 }, 'finish')).toBe(true);
    expect(gate({ ...base, finish: 255 * 60 - 0.05 }, 'finish')).toBe(false);
    expect(gate({ ...base, finish: 300 * 60 + 0.05 }, 'finish')).toBe(false);
    expect(gate({ ...base, finish: null }, 'finish')).toBe(false);
    expect(fmtHms(4 * 3600 + 31 * 60 + 7.4)).toBe('4:31:07');
  });

  it('the catalog bought out, the last purchase between 75% and 92% of the donut', () => {
    // a share of m/300 at minute m; every level bought, the last at `lastMin`
    const run = (lastMin: number, skip = 0): RunResult =>
      whole(300, (m) => m / 300, {
        purchases: CATALOG_LEVELS.slice(skip).map((key, i, all) => {
          const [item, level] = key.split('#');
          return { ...base.purchases[0], item, level: Number(level), tick: (i === all.length - 1 ? lastMin : 10 + i * 0.5) * 3600 };
        }),
      });
    expect(gate(run(225.3), 'catalog.last')).toBe(true);
    expect(gate(run(275.7), 'catalog.last')).toBe(true);
    expect(gate(run(224.7), 'catalog.last')).toBe(false);
    expect(gate(run(276.3), 'catalog.last')).toBe(false);
    expect(gate(run(250, 1), 'catalog.last')).toBe(false);
  });

  // The removal rate's rise (docs/SPEC.md: "Averaged over ten-minute windows, the removal rate keeps rising until Last
  // Call begins"), as the matrix gates it on the seeds pooled (D228) and as one seed's own reading is shown
  describe('the removal rate\'s rise, limit by limit (D228)', () => {
    /** The matrix's removal.rising on these runs pooled: it is gated; is it met? */
    const pooled = (runs: RunResult[]): boolean => {
      const b = removalRisingBand(runs);
      expect(b.id).toBe('removal.rising');
      expect(b.gate).toBe(true);
      return b.pass;
    };
    /**
     * A run of `rates.length` ten-minute windows, with no Last Call and no tool opened, removing `rates[k]` sprinkles a
     * second in window k (whole counts, minute by minute).
     */
    const windows = (rates: number[], extra: Partial<RunResult> = {}): RunResult => {
      const removed = [0];
      for (const r of rates) for (let k = 0; k < 10; k++) removed.push(removed[removed.length - 1] + r * 60);
      const samples = removed.slice(1).map((n, k) => ({ ...base.samples[0], t: (k + 1) * 60, remaining: TOTAL_SPRINKLES - n }));
      return { ...base, secs: rates.length * 600, lastCall: null, openings: [], samples, ...extra };
    };
    /** removed grows as m^2 (a rising rate), except that the window from 100 to 110 minutes is slower than the one before */
    const dip = (m: number): number => (m <= 100 ? m * m : m <= 110 ? 10_000 + (m - 100) * 150 : 11_500 + (m * m - 110 * 110));
    const share = (f: (m: number) => number) => (m: number): number => f(m) / 1e5;

    it('one run pooled alone is read as its own windows: a window below the one before it is a fall', () => {
      expect(pooled([whole(200, share((m) => m * m))])).toBe(true);
      expect(pooled([whole(200, share(dip))])).toBe(false);
      // Last Call at 1:45: the window that falls ends after it begins, so it is not read
      expect(pooled([whole(200, share(dip), { lastCall: 105 * 60 })])).toBe(true);
      // a window as fast as the one before is no fall; one sprinkle a second slower is
      expect(pooled([windows([10, 20, 20, 30])])).toBe(true);
      expect(pooled([windows([10, 20, 19, 30])])).toBe(false);
      expect(removalRisingBand([windows([10, 20, 19, 30])]).value).toBe('10 < 20 > **19** < 30 /s');
      // a missed run is set in bold as a whole and loses its own bold: the sign still shows where it fell
      expect(drawnCell({ runs: [{ value: '10 < 20 > **19** < 30 /s', pass: false }] })).toBe('**10 < 20 > 19 < 30 /s** (0 of 1)');
      // and the next report does not call a reading changed for a sign alone (older ones wrote "<" throughout)
      expect(sameReading('10 < 20 < **19** < 30 /s', '10 < 20 > **19** < 30 /s')).toBe(true);
      expect(sameReading('10 < 20 > **19** < 30 /s', '10 < 20 > **18** < 30 /s')).toBe(false);
      expect(sameReading('79.7% (2 of 3)', '79.7% (3 of 3)')).toBe(false);
    });

    it('the seeds pooled: the windows that end before the earliest Last Call, a run with none counting to its end', () => {
      // seed 11 falls in its third window (2:20 to 2:30 in shift minutes: 20 to 30 here)
      const falls = { ...windows([10, 20, 5, 40, 50]), seed: 11 };
      const rises = windows([10, 20, 30, 40, 50]);
      expect(pooled([rises, falls])).toBe(false);
      // with the house seed's Last Call at 0:25 the window from 0:20 to 0:30 ends after it begins: not read for either
      expect(removalWindows([{ ...rises, lastCall: 25 * 60 }, falls]).map((x) => x.w)).toEqual([0, 1]);
      expect(pooled([{ ...rises, lastCall: 25 * 60 }, falls])).toBe(true);
      // a window that ends as Last Call begins is read
      expect(pooled([{ ...rises, lastCall: 30 * 60 }, falls])).toBe(false);
      // a run with no Last Call counts to its end: cut off at 0:20, it ends the pooled reading there
      const cut = { ...windows([10, 20]), lastCall: null };
      expect(removalWindows([cut, falls]).map((x) => x.w)).toEqual([0, 1]);
      expect(pooled([cut, falls])).toBe(true);
      expect(pooled([{ ...windows([10, 20, 30]), lastCall: null }, falls])).toBe(false);
    });

    it("the runs' removal together, not a median or a vote of the seeds", () => {
      // two seeds of three rise from the first window to the second, and the median of the three rises (10 to 50), but
      // the three together fall (220 to 170 a second): a miss
      const a = windows([10, 100]);
      const b = { ...windows([10, 20]), seed: 11 };
      const c = { ...windows([200, 50]), seed: 22 };
      expect([pooled([a]), pooled([b]), pooled([c])]).toEqual([true, true, false]);
      expect(pooled([a, b, c])).toBe(false);
      // shown as a run's average: the three together over three
      expect(removalWindows([a, b, c]).map((x) => Math.round(x.rate * 3))).toEqual([220, 170]);
      expect(removalRisingBand([a, b, c]).value).toBe('73 > **57** /s');
    });

    it("one seed's fall is no miss when the pool rises; a pooled fall is one", () => {
      const a = windows([10, 20, 30]);
      const b = { ...windows([30, 25, 40]), seed: 11 };
      expect(pooled([b])).toBe(false);
      expect(pooled([a, b])).toBe(true);
      const c = { ...windows([30, 15, 40]), seed: 22 };
      expect(pooled([a, c])).toBe(false);
    });

    it("removal.rising.seed: one seed's own windows, the same rule, shown and never gated", () => {
      for (const rates of [[10, 20, 30], [10, 20, 19], [30, 25, 40], [5, 5, 5]]) {
        const r = windows(rates);
        const own = steadyBands(r).find((x) => x.id === 'removal.rising.seed')!;
        expect(own.gate, `${rates}`).toBe(false);
        expect(own.pass, `${rates}`).toBe(pooled([r]));
        expect(own.value, `${rates}`).toBe(removalRisingBand([r]).value);
      }
      // no band of one run is called removal.rising: that id is the matrix's pooled band, and nothing holds it open
      expect(steadyBands(windows([10, 20, 19])).some((x) => x.id === 'removal.rising')).toBe(false);
    });

    it("removal.rising in the matrix report: every seed's windows to its own Last Call beside the pooled, a fall in bold", () => {
      // the house seed rises; seed 11 falls in its second window and runs a window longer than the house seed's Last Call
      const L = removalRisingTable([{ ...windows([10, 20, 30]), lastCall: 30 * 60 }, { ...windows([30, 25, 40, 50]), seed: 11 }]);
      expect(L).toEqual([
        '| Window | house | 11 | The 2 pooled (gated) |',
        '|---|---|---|---|',
        '| 0:00-0:10 | 10 | 30 | 20 |',
        '| 0:10-0:20 | 20 | **25** | 23 |',
        '| 0:20-0:30 | 30 | 40 | 35 |',
        '| 0:30-0:40 | - | 50 | - |',
      ]);
    });
  });

  it('finds: one every 10 to 12 minutes over the whole run', () => {
    const finds = (n: number): RunResult => ({ ...base, secs: 270 * 60, finds: Array.from({ length: n }, (_, k) => ({ t: k, k })) });
    expect(gate(finds(27), 'finds.pace')).toBe(true);
    expect(gate(finds(23), 'finds.pace')).toBe(true);
    expect(gate(finds(28), 'finds.pace')).toBe(false);
    expect(gate(finds(22), 'finds.pace')).toBe(false);
  });

  it("stars: two thirds to three quarters of a complete run's", () => {
    const lo = Math.ceil((2 / 3) * COMPLETE_STARS);
    const hi = Math.floor(0.75 * COMPLETE_STARS);
    expect(gate({ ...base, stars: lo }, 'stars.share')).toBe(true);
    expect(gate({ ...base, stars: hi }, 'stars.share')).toBe(true);
    expect(gate({ ...base, stars: lo - 1 }, 'stars.share')).toBe(false);
    expect(gate({ ...base, stars: hi + 1 }, 'stars.share')).toBe(false);
  });

  it('the matrix: the expert no sooner than 3:15 and 75%, the casual within 6:30, the manager twice as long, the rest within twice', () => {
    const one = (model: string, finish: number | null, ref: number | null, secs = 600 * 60): boolean => finishBand(model, [{ finish, secs, ref }]).pass;
    const ref = 4.5 * 3600;
    expect(one('expert', 0.75 * ref, ref)).toBe(true);
    expect(one('expert', 0.75 * ref - 1, ref)).toBe(false);
    expect(one('expert', 195 * 60, 255 * 60)).toBe(true);
    expect(one('expert', 195 * 60 - 1, 255 * 60)).toBe(false);
    expect(one('casual', 390 * 60, ref)).toBe(true);
    expect(one('casual', 390 * 60 + 1, ref)).toBe(false);
    expect(one('casual', null, ref)).toBe(false);
    expect(one('manager', 2 * ref, ref)).toBe(true);
    expect(one('manager', 2 * ref - 1, ref)).toBe(false);
    expect(one('manager', null, ref, 2 * ref)).toBe(true);
    expect(one('manager', null, ref, 2 * ref - 1)).toBe(false);
    for (const p of ['best', 'cheapest', 'random', 'saver', 'rusher', 'nocrew', 'completionist']) {
      expect(one(p, 2 * ref, ref), p).toBe(true);
      expect(one(p, 2 * ref + 1, ref), p).toBe(false);
      expect(one(p, null, ref), p).toBe(false);
    }
  });

  it("the player's own work: at least 40% in every 30-minute window", () => {
    const samples = (playerShare: number, dipAt: number): Sample[] =>
      base.samples.map((s, k) => {
        // one minute with no player work at all, the rest at the given share
        const total = 100 * (k + 1);
        const dip = k >= dipAt ? 100 : 0;
        return { ...s, removedNobody: 0, removedPlayer: playerShare * total - playerShare * dip, removedCrew: (1 - playerShare) * total + playerShare * dip };
      });
    expect(gate({ ...base, samples: samples(0.42, 1e9) }, 'player.share')).toBe(true);
    // a 30-minute window that holds the dip sits at 0.42 x 29/30 = 40.6%: still met
    expect(gate({ ...base, samples: samples(0.42, 20) }, 'player.share')).toBe(true);
    expect(gate({ ...base, samples: samples(0.399, 1e9) }, 'player.share')).toBe(false);
    expect(gate({ ...base, samples: samples(0.41, 20) }, 'player.share')).toBe(false);
  });

  it('the share denominator counts the small moments (nobody) as removed sprinkles', () => {
    // per minute: player 40, crew 40, nobody 20 -> 40% of everything removed; without nobody it would read 50%
    const samples: Sample[] = base.samples.map((s, k) => ({ ...s, removedPlayer: 40 * (k + 1), removedCrew: 40 * (k + 1), removedNobody: 20 * (k + 1) }));
    expect(playerShareMin({ ...base, samples }).min).toBeCloseTo(0.4, 9);
    expect(gate({ ...base, samples }, 'player.share')).toBe(true);
    const worse = samples.map((s, k) => ({ ...s, removedNobody: 25 * (k + 1) }));
    expect(playerShareMin({ ...base, samples: worse }).min).toBeLessThan(0.4);
    expect(gate({ ...base, samples: worse }, 'player.share')).toBe(false);
  });

  it('formats times by rounding to the second first', () => {
    expect(fmtClock(959.7)).toBe('16:00');
    expect(fmtClock(61)).toBe('1:01');
    expect(fmtClock(3599.6)).toBe('60:00');
  });

  it('the run is honest: shares come from the counter, and each sprinkle removed is the player’s, the crew’s or (the small moments’) nobody’s', () => {
    const last = base.samples[base.samples.length - 1];
    expect(base.share[60]).toBeCloseTo((TOTAL_SPRINKLES - base.samples[59].remaining) / TOTAL_SPRINKLES, 9);
    expect(last.removedPlayer + last.removedCrew + last.removedNobody).toBe(TOTAL_SPRINKLES - last.remaining);
  });
});
