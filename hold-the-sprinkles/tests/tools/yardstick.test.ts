// The yardstick: the model players and the band limits are part of the
// specification (docs/SPEC.md, "Pacing and balance bands"). These tests pin
// them to the brief's numbers, so that a change to either shows up as a
// failing test and has to be recorded, never made quietly to reach green.

import { beforeAll, describe, expect, it } from 'vitest';
import { CATALOG, levelCount, priceMc } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { PAYBACK_WINDOW, createSim, playWindow, refreshDerived, requirementsMet, type Sim, type Window } from '../../src/sim/index.ts';
import { fmtClock, steadyBands } from '../../tools/balance/bands.ts';
import { FIND_DETOUR } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { Policy, incomeRate, openItems, policyPayback } from '../../tools/balance/policies.ts';
import { runModel, worldOf, type RunResult, type Sample } from '../../tools/balance/sim-run.ts';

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

  it('the reference run meets every gated band', () => {
    const missed = steadyBands(base).filter((b) => b.gate && !b.pass).map((b) => `${b.id} ${b.value}`);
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

  it('purchase cadence: median gap 60 s to 0:30, 90 s after, never over 4 minutes', () => {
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
    expect(gate({ ...base, purchases: buys(60, 90, 240) }, 'cadence.30+')).toBe(true);
    expect(gate({ ...base, purchases: buys(60, 92, 240) }, 'cadence.30+')).toBe(false);
    expect(gate({ ...base, purchases: buys(60, 90, 240) }, 'cadence.max')).toBe(true);
    expect(gate({ ...base, purchases: buys(60, 90, 241) }, 'cadence.max')).toBe(false);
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

  it('share removed: 0.1-0.3% at 0:30, 0.6-1.6% at 1:00', () => {
    const at = (min: number, share: number): RunResult => ({ ...base, share: { ...base.share, [min]: share } });
    for (const [id, min, lo, hi] of [['share.0:30', 30, 0.001, 0.003], ['share.1:00', 60, 0.006, 0.016]] as const) {
      expect(gate(at(min, lo), id)).toBe(true);
      expect(gate(at(min, hi), id)).toBe(true);
      expect(gate(at(min, lo * 0.99), id)).toBe(false);
      expect(gate(at(min, hi * 1.01), id)).toBe(false);
    }
  });

  it("the player's own work: at least 40% in every 30-minute window", () => {
    const samples = (playerShare: number, dipAt: number): Sample[] =>
      base.samples.map((s, k) => {
        // one minute with no player work at all, the rest at the given share
        const total = 100 * (k + 1);
        const dip = k >= dipAt ? 100 : 0;
        return { ...s, removedPlayer: playerShare * total - playerShare * dip, removedCrew: (1 - playerShare) * total + playerShare * dip };
      });
    expect(gate({ ...base, samples: samples(0.42, 1e9) }, 'player.share')).toBe(true);
    // a 30-minute window that holds the dip sits at 0.42 x 29/30 = 40.6%: still met
    expect(gate({ ...base, samples: samples(0.42, 20) }, 'player.share')).toBe(true);
    expect(gate({ ...base, samples: samples(0.399, 1e9) }, 'player.share')).toBe(false);
    expect(gate({ ...base, samples: samples(0.41, 20) }, 'player.share')).toBe(false);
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
