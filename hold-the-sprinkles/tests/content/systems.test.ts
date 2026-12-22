// Content checks for the tables of systems built after M2 (crew, finds,
// milestones, tickets, perks, small moments, achievements, the planned beats,
// the time of day and the Staff Party Fund).
// Written while their rows were still planned (none is now: planned.test.ts),
// these tests hold the shapes, the cross-references and the first values'
// arithmetic against the brief; the balance simulator measures the timing.

import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { BEATS } from '../../src/content/beats.ts';
import { CATALOG, catalogIndex, findItem, levelCount } from '../../src/content/catalog.ts';
import { CREW, INLET_CAP } from '../../src/content/crew.ts';
import { DAYLIGHT } from '../../src/content/daylight.ts';
import { FINDS, FIND_TUNING, HAIR_INDEX } from '../../src/content/finds.ts';
import { MILESTONES, NAMED_RUNGS, milestoneRemoved, namedByBrief } from '../../src/content/milestones.ts';
import { MOMENTS } from '../../src/content/moments.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { PERKS, ZONE_STARS } from '../../src/content/perks.ts';
import { STAT_DEFAULTS, STAT_KEYS, STAT_SHOW_ADD, STAT_UNITS } from '../../src/content/stats.ts';
import { PARTY_STARS, TICKETS, TICKET_SLOTS, TICKET_SWAP_SECS } from '../../src/content/tickets.ts';
import { FORK_TUNING, TOOLS } from '../../src/content/tools.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { HOUSE_SEED, WORLD_GEN, ZONES } from '../../src/content/zones.ts';
import { colonyCap, deriveStats } from '../../src/sim/catalog.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { freshDerived } from '../../src/sim/state.ts';
import { generateWorld } from '../../src/sim/worldgen.ts';
import { PLAN, planMinuteAt } from '../../tools/balance/design.ts';

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const gaps = (ts: number[]): number[] => ts.slice(1).map((t, i) => t - ts[i]);
/** Target time of a catalog level for the reference player (minutes). */
const planTime = (item: string, level: number): number => {
  const row = PLAN.find((r) => r.id === item);
  if (!row) throw new Error('no plan row for ' + item);
  return row.t[level - 1];
};
const expectUnique = (ids: string[]): void => expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
const expectNeeds = (needs: readonly [string, number] | undefined, who: string): void => {
  if (!needs) return;
  const i = findItem(needs[0]);
  expect(i, who).toBeGreaterThanOrEqual(0);
  expect(needs[1], who).toBeGreaterThanOrEqual(1);
  expect(needs[1], who).toBeLessThanOrEqual(levelCount(CATALOG[i]));
};

describe('crew table', () => {
  it('has the four crew types of the brief, each tied to its catalog rows', () => {
    expect(CREW.map((c) => c.id)).toEqual(['ants', 'bots', 'posts', 'flies']);
    for (const c of CREW) {
      const unlock = CATALOG[catalogIndex(c.unlock)];
      expect(unlock.branch, c.id).toBe('crew');
      expect(unlock.kind, c.id).toBe('unlock');
      // a crew row is planned exactly when its catalog rows are
      expect(!!c.planned, c.id).toBe(!!unlock.planned);
      if (c.countItem) {
        const count = CATALOG[catalogIndex(c.countItem)];
        expect(count.stat, c.id).toBe(c.countStat);
        expect(!!count.planned, c.id).toBe(!!c.planned);
      }
    }
  });

  it('caps the counts as the brief says: 8 inlets, 8 colonies, 8 busbots, 8 posts and one swarm', () => {
    const caps = Object.fromEntries(CREW.map((c) => [c.id, c.cap]));
    expect(caps).toEqual({ ants: 8, bots: 8, posts: 8, flies: 1 });
    for (const c of CREW) {
      if (!c.countItem || !c.countStat) {
        expect(c.cap, c.id).toBe(1);
        continue;
      }
      // the unlock brings the first unit; the count item adds the rest, and the card shows the sum
      const values = CATALOG[catalogIndex(c.countItem)].values!;
      expect(1 + Math.max(...values), c.id).toBe(c.cap);
      expect(STAT_SHOW_ADD[c.countStat], c.id).toBe(1);
    }
    expect(Math.max(...CATALOG[catalogIndex('legs.permits')].values!)).toBe(INLET_CAP);
    // and the rule that places colonies agrees with the table
    const levels = new Uint8Array(CATALOG.length);
    levels[catalogIndex('crew.ants')] = 1;
    levels[catalogIndex('crew.colonies')] = levelCount(CATALOG[catalogIndex('crew.colonies')]);
    const d = freshDerived();
    deriveStats(levels, d);
    expect(colonyCap(d)).toBe(CREW[0].cap);
  });

  it('plans each crew type to arrive when the brief says', () => {
    const brief: Record<string, readonly [number, number]> = { ants: [18, 30], bots: [70, 90], posts: [100, 120], flies: [170, 190] };
    for (const c of CREW) {
      expect(c.arrives, c.id).toEqual(brief[c.id]);
      const t = planTime(c.unlock, 1);
      expect(t, c.id).toBeGreaterThanOrEqual(c.arrives[0]);
      expect(t, c.id).toBeLessThanOrEqual(c.arrives[1]);
    }
  });
});

describe('finds table', () => {
  it('has about two dozen finds in zone order, at least two a zone, and the Hair last', () => {
    expect(FINDS.length).toBe(WORLD_GEN.findsPerZone.reduce((a, b) => a + b, 0) + 1);
    expect(HAIR_INDEX).toBe(FINDS.length - 1);
    expect(FINDS[HAIR_INDEX].hair).toBe(true);
    expect(FINDS.filter((f) => f.hair).length).toBe(1);
    const perZone = new Array<number>(ZONES.length + 1).fill(0);
    let prev = 1;
    for (const f of FINDS.slice(0, HAIR_INDEX)) {
      expect(f.zone, f.id).toBeGreaterThanOrEqual(prev);
      prev = f.zone;
      perZone[f.zone]++;
    }
    for (let z = 1; z <= ZONES.length; z++) {
      expect(perZone[z], `zone ${z}`).toBe(WORLD_GEN.findsPerZone[z]);
      expect(perZone[z], `zone ${z}`).toBeGreaterThanOrEqual(2);
    }
    expectUnique(FINDS.map((f) => f.id));
  });

  it('the fork: the Hair asks for its top range; it pins inside its first range; a find in reach has been seen', () => {
    const ranges = CATALOG[findItem('fork.range')].values ?? [];
    expect(ranges.length).toBe(3);
    expect(FORK_TUNING.hairRange).toBe(ranges[ranges.length - 1]);
    expect(ranges[0]).toBeGreaterThan(STAT_DEFAULTS.forkRange);
    expect(FORK_TUNING.pinRange).toBeLessThan(STAT_DEFAULTS.forkRange);
    expect(FIND_TUNING.reach).toBeLessThan(STAT_DEFAULTS.glintRange);
    expect(FORK_TUNING.widenMax).toBeGreaterThan(1);
    expect(FORK_TUNING.widenStep).toBeGreaterThan(0);
  });

  it('matches the world generator: on the house donut each placed find lies in its row\'s zone', () => {
    const w = generateWorld(HOUSE_SEED);
    expect(w.finds.length).toBe(FINDS.length);
    w.finds.forEach((p, k) => {
      expect(p.index).toBe(k);
      if (p.index === HAIR_INDEX) {
        expect(p.zone).toBeGreaterThanOrEqual(6);
        expect(p.zone).toBeLessThanOrEqual(9);
      } else expect(p.zone, FINDS[p.index].id).toBe(FINDS[p.index].zone);
    });
  });

  it('pays every find in stars and a small permanent bonus, and only a few in dollars', () => {
    for (const f of FINDS) {
      expect(Number.isInteger(f.stars) && f.stars >= 1, f.id).toBe(true);
      expect(STAT_KEYS, f.id).toContain(f.bonus.stat);
      // a multiplier makes sense only on a stat where more is better and that is not a switch or a count
      expect(['flag', 'count', 'sec'], f.id).not.toContain(STAT_UNITS[f.bonus.stat]);
      expect(f.bonus.mult, f.id).toBeGreaterThanOrEqual(1.01);
      expect(f.bonus.mult, f.id).toBeLessThanOrEqual(1.05);
      if (f.cashSecs !== undefined) {
        expect(f.cashSecs, f.id).toBeGreaterThanOrEqual(30);
        expect(f.cashSecs, f.id).toBeLessThanOrEqual(180);
      }
      expect(f.note.length, f.id).toBeGreaterThan(0);
    }
    const paying = FINDS.filter((f) => f.cashSecs !== undefined).length;
    expect(paying).toBeGreaterThanOrEqual(2);
    expect(paying).toBeLessThanOrEqual(4);
  });
});

describe('milestones table', () => {
  const removed = MILESTONES.map((m) => milestoneRemoved(m, TOTAL_SPRINKLES));
  const minutes = removed.map((n) => planMinuteAt(n / TOTAL_SPRINKLES));

  it('climbs the 1-2-5 ladder, then the tenths of the donut, then counts down what is left', () => {
    const kinds = MILESTONES.map((m) => m.kind);
    expect(kinds).toEqual([...kinds].sort((a, b) => ['ladder', 'share', 'countdown'].indexOf(a) - ['ladder', 'share', 'countdown'].indexOf(b)));
    const ladder = MILESTONES.filter((m) => m.kind === 'ladder').map((m) => m.n);
    expect(ladder.slice(0, NAMED_RUNGS.length)).toEqual([...NAMED_RUNGS]);
    // every rung of the 1-2-5 ladder up to the last ladder milestone is there
    for (let e = 1_000; e <= ladder[ladder.length - 1]; e *= 10) for (const k of [1, 2, 5]) if (k * e <= ladder[ladder.length - 1]) expect(ladder).toContain(k * e);
    const shares = MILESTONES.filter((m) => m.kind === 'share').map((m) => m.n);
    for (let k = 1; k <= 9; k++) expect(shares.some((s) => Math.abs(s - k / 10) < 1e-12), `${k}0%`).toBe(true);
    expect(MILESTONES.filter((m) => m.kind === 'countdown').map((m) => m.n)).toEqual([1_000_000, 100_000, 10_000, 1_000, 100, 10]);
    for (let i = 1; i < removed.length; i++) expect(removed[i], `milestone ${i}`).toBeGreaterThan(removed[i - 1]);
    expect(removed[removed.length - 1]).toBeLessThan(TOTAL_SPRINKLES);
    for (const m of MILESTONES) expect(m.stars).toBeGreaterThanOrEqual(1);
  });

  it("knows which thresholds the brief names (the 1-2-5 rungs, the tenths, the countdown) and which were chosen for the curve (D199)", () => {
    expect(MILESTONES.filter((m) => m.fromRuns).map((m) => `${m.kind} ${m.n}`)).toEqual(['ladder 1250000', 'share 0.45']);
    const chosen = MILESTONES.filter((m) => !namedByBrief(m)).map((m) => `${m.kind} ${m.n}`);
    expect(chosen).toEqual([
      'ladder 300000',
      'ladder 700000',
      'ladder 1250000',
      'ladder 1500000',
      'ladder 2500000',
      'share 0.125',
      'share 0.16',
      'share 0.25',
      'share 0.35',
      'share 0.45',
    ]);
  });

  it('lands one every 5 to 15 minutes until the countdown, on the planned curve', () => {
    const before = MILESTONES.map((m, i) => ({ m, t: minutes[i] })).filter((x) => x.m.kind !== 'countdown');
    expect(before[0].t).toBeLessThanOrEqual(15);
    for (let i = 1; i < before.length; i++) {
      const gap = before[i].t - before[i - 1].t;
      const label = `${before[i - 1].m.kind} ${before[i - 1].m.n} -> ${before[i].m.kind} ${before[i].m.n}: ${gap.toFixed(1)} min`;
      expect(gap, label).toBeLessThanOrEqual(15);
      // the brief names the first rungs, which come faster than that in the first quarter hour; a threshold
      // chosen from the measured runs (D199) is held to the floor there (tools/balance/bands.ts, milestone.floor)
      const named = before[i].m.kind === 'ladder' && NAMED_RUNGS.includes(before[i].m.n);
      const fromRuns = before[i].m.fromRuns === true || before[i - 1].m.fromRuns === true;
      if (!named && !fromRuns) expect(gap, label).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('ticket deck', () => {
  const deck = TICKETS.filter((t) => !t.tutorial);
  const minuteOf = (at: number): number => planMinuteAt(at / TOTAL_SPRINKLES);

  it('opens with the four tutorial tickets, one step of the loop each', () => {
    expect(TICKETS.slice(0, 4).map((t) => [t.kind, t.count, !!t.tutorial])).toEqual([
      ['pluck', 10, true],
      ['pour', 10, true],
      ['buy', 1, true],
      ['tiles', 1, true],
    ]);
    expect(TICKETS.filter((t) => t.tutorial).length).toBe(4);
    for (const t of TICKETS.slice(0, 4)) {
      expect(t.at).toBe(0);
      expect(t.table).toBe(0);
    }
  });

  it('holds about forty tickets, each paying a star (a party order more) and a tip of 30 to 60 seconds of income', () => {
    expect(TICKETS.length).toBeGreaterThanOrEqual(35);
    expect(TICKETS.length).toBeLessThanOrEqual(45);
    expectUnique(TICKETS.map((t) => t.id));
    for (const t of TICKETS) {
      expect(t.stars, t.id).toBe(t.party ? PARTY_STARS : 1);
      expect(t.tipSecs, t.id).toBeGreaterThanOrEqual(30);
      expect(t.tipSecs, t.id).toBeLessThanOrEqual(60);
      expect(Number.isInteger(t.count) && t.count >= 1, t.id).toBe(true);
      expect(t.note.length, t.id).toBeGreaterThan(0);
      // Table 7 orders the donut and nothing else; the management orders only the tutorial
      expect(t.table, t.id).not.toBe(7);
      expect(t.table, t.id).toBeGreaterThanOrEqual(0);
      expect(t.table, t.id).toBeLessThanOrEqual(12);
      expect(t.table === 0, t.id).toBe(!!t.tutorial);
      expectNeeds(t.needs, t.id);
    }
  });

  it('has one party order for each zone from the second, a colour from its topping, waiting for its certificate (D162)', () => {
    const parties = deck.filter((t) => t.party);
    expect(parties.map((t) => t.zone)).toEqual(ZONES.slice(1).map((z) => z.id));
    expect(PARTY_STARS).toBeGreaterThan(1);
    for (const t of parties) {
      expect(t.kind, t.id).toBe('colour');
      expect(t.needs, t.id).toBeUndefined();
      // its progress point comes a little before its zone's planned certificate: it is dealt as the zone opens
      const cert = planTime('paper.cert', t.zone! - 1);
      expect(minuteOf(t.at), t.id).toBeLessThanOrEqual(cert);
      expect(minuteOf(t.at), t.id).toBeGreaterThanOrEqual(cert - 10);
    }
    // the other colour order is in the first zone, the only one there is when it prints
    expect(deck.filter((t) => t.kind === 'colour' && !t.party).map((t) => t.zone)).toEqual([1]);
  });

  it('is dealt by progress, from the top, at a pace of one every 5 to 8 minutes for the reference player', () => {
    // the deck is dealt from the top and a ticket whose point has not come holds back the rest: the table is in `at` order
    const ats = TICKETS.map((t) => t.at);
    expect(ats).toEqual([...ats].sort((a, b) => a - b));
    expect(deck[0].at).toBeGreaterThan(0);
    // planned minute each is dealt: its point, or later the certificate or the item it waits for
    const dealtAt = (t: (typeof deck)[number]): number => {
      let m = minuteOf(t.at);
      if (t.party) m = Math.max(m, planTime('paper.cert', t.zone! - 1));
      if (t.needs) m = Math.max(m, planTime(t.needs[0], t.needs[1]));
      return m;
    };
    const ts = deck.map(dealtAt).sort((a, b) => a - b);
    const g = median(gaps(ts));
    expect(g).toBeGreaterThanOrEqual(5);
    expect(g).toBeLessThanOrEqual(8);
    expect(Math.max(...gaps(ts))).toBeLessThanOrEqual(10);
    // the deck runs into the last half hour, so the late game still gets orders
    expect(ts[ts.length - 1]).toBeGreaterThanOrEqual(planMinuteAt(1) - 30);
  });

  it('asks only for what exists in a certified zone by the time it is dealt', () => {
    for (const t of deck) {
      const when = minuteOf(t.at);
      const certAt = (zone: number): number => (zone <= 1 ? 0 : planTime('paper.cert', zone - 1));
      if (t.kind === 'colour') {
        expect(t.zone, t.id).toBeDefined();
        const z = ZONES[t.zone! - 1];
        expect(TOPPINGS[z.topping].variants.map((v) => v.key), t.id).toContain(t.variant);
        // a party order waits in the deck for its zone's certificate (the rules deal a colour only in a certified zone)
        if (!t.party) expect(when, t.id).toBeGreaterThanOrEqual(certAt(t.zone!));
      } else {
        expect(t.zone ?? t.variant, t.id).toBeUndefined();
      }
      if (t.kind === 'tool') {
        const tool = TOOLS.find((x) => x.id === t.tool);
        expect(tool, t.id).toBeDefined();
        const unlock = CATALOG.find((c) => c.kind === 'unlock' && c.stat === tool!.unlock);
        expect(t.needs, t.id).toEqual([unlock!.id, 1]);
        expect(when, t.id).toBeGreaterThanOrEqual(planTime(unlock!.id, 1));
      } else expect(t.tool, t.id).toBeUndefined();
      if (t.kind === 'find') {
        // a find order waits for the fork's needle: it lies wherever a player who dowses works (D162)
        expect(t.needs, t.id).toEqual(['fork.needle', 1]);
        expect(when, t.id).toBeGreaterThanOrEqual(planTime('fork.needle', 1));
      }
      if (t.kind === 'chain') {
        // popping candy starts in zone 3: a chain order waits for its certificate, and comes only once more has
        // been removed than the zones before it hold, so that the candy lies where the player works (D162)
        expect(t.needs?.[0], t.id).toBe('paper.cert');
        expect(t.needs![1], t.id).toBeGreaterThanOrEqual(WORLD_GEN.candyFirstZone - 1);
        expect(when, t.id).toBeGreaterThanOrEqual(certAt(WORLD_GEN.candyFirstZone));
        expect(when, t.id).toBeGreaterThanOrEqual(certAt(t.needs![1] + 1));
        const before = ZONES.slice(0, WORLD_GEN.candyFirstZone - 1).reduce((n, z) => n + z.share * TOTAL_SPRINKLES, 0);
        expect(t.at, t.id).toBeGreaterThan(before);
        // a vein runs 0.8 to 1.2 times its zone's length: ask for no more than most of the shortest one there is
        let longest = 0;
        for (let z = WORLD_GEN.candyFirstZone; z <= ZONES.length; z++) if (certAt(z) <= when) longest = Math.max(longest, WORLD_GEN.candyLen[z]);
        expect(t.count, t.id).toBeLessThanOrEqual(0.75 * longest);
      }
    }
  });

  it('shows one ticket early and up to three later, and lets one be swapped once a minute', () => {
    expect(TICKET_SLOTS[0]).toEqual({ at: 0, slots: 1 });
    expect(TICKET_SLOTS[TICKET_SLOTS.length - 1].slots).toBe(3);
    for (let i = 1; i < TICKET_SLOTS.length; i++) {
      expect(TICKET_SLOTS[i].at).toBeGreaterThan(TICKET_SLOTS[i - 1].at);
      expect(TICKET_SLOTS[i].slots).toBe(TICKET_SLOTS[i - 1].slots + 1);
    }
    expect(TICKET_SWAP_SECS).toBe(60);
  });
});

describe('perks', () => {
  it('has about 24 perks that change rules, the brief\'s examples among them', () => {
    expect(PERKS.length).toBeGreaterThanOrEqual(20);
    expect(PERKS.length).toBeLessThanOrEqual(28);
    expectUnique(PERKS.map((p) => p.id));
    for (const id of ['colourChain', 'earlySweep', 'candyJump', 'nightShift']) expect(PERKS.map((p) => p.id)).toContain(id);
    const setBy = new Map<string, string>();
    for (const p of PERKS) {
      expect(Number.isInteger(p.price) && p.price >= 1, p.id).toBe(true);
      expectNeeds(p.needs, p.id);
      if (p.planned) continue;
      // a built perk changes the rules through stats they read, and no two perks set the same one
      const keys = Object.keys(p.sets ?? {});
      expect(keys.length, p.id).toBeGreaterThan(0);
      for (const k of keys) {
        expect(STAT_KEYS as string[], p.id).toContain(k);
        expect(setBy.get(k), `${p.id} and ${setBy.get(k)} both set ${k}`).toBeUndefined();
        setBy.set(k, p.id);
        expect(p.sets![k as keyof typeof p.sets], p.id).not.toBe(STAT_DEFAULTS[k as keyof typeof STAT_DEFAULTS]);
      }
    }
    // "Clean Sweep triggers at 6% instead of 3%"; "crew keep working twice as long while the player is away"
    expect(STAT_DEFAULTS.sweepShare).toBe(0.03);
    expect(PERKS.find((p) => p.id === 'earlySweep')!.sets).toEqual({ sweepShare: 0.06 });
    expect(PERKS.find((p) => p.id === 'nightShift')!.sets).toEqual({ awayMinutes: 2 * 30 });
  });

  it('costs, all together, exactly what a complete run earns: every ticket, find, milestone and zone', () => {
    const sum = (xs: readonly { stars: number }[]): number => xs.reduce((a, x) => a + x.stars, 0);
    const complete = sum(TICKETS) + sum(FINDS) + sum(MILESTONES) + ZONE_STARS * ZONES.length;
    expect(PERKS.reduce((a, p) => a + p.price, 0)).toBe(complete);
  });
});

describe('small moments', () => {
  it('has the three moments of the brief, on a cadence of several minutes', () => {
    expect(MOMENTS.map((m) => m.id)).toEqual(['mugDrip', 'housefly', 'lunchRush']);
    for (const m of MOMENTS) {
      expect(m.every[0], m.id).toBeGreaterThanOrEqual(3);
      expect(m.every[1], m.id).toBeGreaterThanOrEqual(m.every[0]);
      expect(m.from, m.id).toBeGreaterThanOrEqual(0);
      expect(m.planned, m.id).toBeUndefined();
      // a clock's rate is a stat that is 1 until something raises it
      if (m.rate !== undefined) expect(STAT_DEFAULTS[m.rate], m.id).toBe(1);
    }
  });

  it('drips a cluster near the player, lands a fly a few steps off, and doubles one tip', () => {
    const [mug, fly, rush] = MOMENTS;
    expect(mug.params.tiles).toBeGreaterThanOrEqual(2);
    expect(mug.params.clusterMetres).toBeGreaterThan(0);
    expect(mug.params.nearMetres).toBeGreaterThan(mug.params.clusterMetres);
    // the fly lands out of reach of a shoo, within a few steps, and follows only a player who has left
    expect(fly.params.shooMetres).toBeGreaterThan(0);
    expect(fly.params.landMin).toBeGreaterThan(fly.params.shooMetres);
    expect(fly.params.landMetres).toBeGreaterThan(fly.params.landMin);
    expect(fly.params.followMetres).toBeGreaterThan(2 * fly.params.landMetres);
    expect(fly.params.tipSecs).toBeGreaterThan(0);
    expect(rush.params.tipMult).toBe(2);
  });
});

describe('achievements', () => {
  const plaques = ACHIEVEMENTS.filter((a) => !a.badge);
  const badges = ACHIEVEMENTS.filter((a) => a.badge);

  it('has about thirty plaques and separate Second Helping badges', () => {
    expect(plaques.length).toBeGreaterThanOrEqual(25);
    expect(plaques.length).toBeLessThanOrEqual(35);
    expect(badges.map((b) => b.when.kind).sort()).toEqual(['noCrew', 'secondHelping']);
    for (const p of plaques) expect(['secondHelping', 'noCrew'], p.id).not.toContain(p.when.kind);
    expectUnique(ACHIEVEMENTS.map((a) => a.id));
  });

  it('asks only for what one normal first playthrough reaches', () => {
    for (const a of ACHIEVEMENTS) {
      const w = a.when;
      expect(a.note.length, a.id).toBeGreaterThan(0);
      switch (w.kind) {
        case 'item':
          expect(findItem(w.item), a.id).toBeGreaterThanOrEqual(0);
          break;
        case 'zones':
          expect(w.n, a.id).toBeLessThanOrEqual(ZONES.length);
          break;
        case 'finds':
          expect(w.n, a.id).toBeLessThanOrEqual(HAIR_INDEX);
          break;
        case 'tickets':
          expect(w.n, a.id).toBeLessThanOrEqual(TICKETS.length);
          break;
        case 'bigChain':
          expect(w.n, a.id).toBeLessThanOrEqual(Math.max(...WORLD_GEN.candyLen));
          break;
        case 'share':
          expect(w.n, a.id).toBeLessThanOrEqual(1);
          break;
        default:
          break;
      }
    }
    // the "every" plaques track the tables they count
    const every = (id: string): number => (ACHIEVEMENTS.find((a) => a.id === id)!.when as { n: number }).n;
    expect(every('allFinds')).toBe(HAIR_INDEX);
    expect(every('allOrders')).toBe(TICKETS.length);
    expect(every('allZones')).toBe(ZONES.length);
  });
});

describe('planned beats', () => {
  it('lists about forty beats in order, a median of 8 minutes apart or less and never more than 15', () => {
    expect(BEATS.length).toBeGreaterThanOrEqual(35);
    expect(BEATS.length).toBeLessThanOrEqual(50);
    expectUnique(BEATS.map((b) => b.id));
    const ts = BEATS.map((b) => b.at);
    expect(ts).toEqual([...ts].sort((a, b) => a - b));
    const g = gaps([0, ...ts]);
    expect(median(g)).toBeLessThanOrEqual(8);
    expect(Math.max(...g)).toBeLessThanOrEqual(15);
  });

  it('times each beat from the plan: catalog beats from PLAN, progress beats from the planned curve', () => {
    for (const b of BEATS) {
      if (b.item) {
        expectNeeds([b.item, b.level ?? 1], b.id);
        expect(b.at, b.id).toBe(planTime(b.item, b.level ?? 1));
      }
      if (b.share !== undefined) expect(Math.abs(b.at - planMinuteAt(b.share)), b.id).toBeLessThanOrEqual(0.5);
      if (!b.item && b.share === undefined) expect(b.note, b.id).toBeTruthy();
    }
  });

  it('covers every tool, every crew type, every zone and every tenth of the donut', () => {
    const items = new Set(BEATS.filter((b) => b.item).map((b) => `${b.item} ${b.level ?? 1}`));
    for (const c of CATALOG) if (c.kind === 'unlock' && c.branch === 'hands') expect(items, c.id).toContain(`${c.id} 1`);
    expect(items).toContain('fork.unlock 1');
    for (const c of CREW) {
      expect(items, c.id).toContain(`${c.unlock} 1`);
      const beat = BEATS.find((b) => b.item === c.unlock)!;
      expect(beat.at, c.id).toBeGreaterThanOrEqual(c.arrives[0]);
      expect(beat.at, c.id).toBeLessThanOrEqual(c.arrives[1]);
    }
    for (let lv = 1; lv <= 9; lv++) expect(items).toContain(`paper.cert ${lv}`);
    for (let k = 1; k <= 9; k++) expect(BEATS.some((b) => b.kind === 'milestone' && b.share === k / 10), `${k}0%`).toBe(true);
    expect(BEATS[BEATS.length - 1].kind).toBe('ending');
  });

  it('counts a zone when it opens, not when it is finished, and only the tenths and the countdown among the milestones (D199)', () => {
    // a zone finished is a closed loop (docs/SPEC.md, "Cadence"), not something new
    for (const b of BEATS.filter((x) => x.kind === 'zone')) expect(b.item, b.id).toBe('paper.cert');
    const shares = BEATS.filter((b) => b.kind === 'milestone').map((b) => b.share!);
    expect(shares.slice(0, 9).map((x) => Math.round(x * 10))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(shares.slice(9)).toEqual([1 - 1_000_000 / TOTAL_SPRINKLES]);
  });
});


describe('time of day', () => {
  it('follows progress: morning to 1%, lunch to 10%, golden hour to 50%, closing time after', () => {
    expect(DAYLIGHT.map((d) => [d.id, d.until])).toEqual([
      ['morning', 0.01],
      ['lunch', 0.1],
      ['golden', 0.5],
      ['closing', 1],
    ]);
  });

  it('keeps every stage at least nine tenths as bright as the morning: there is no darkness to manage', () => {
    const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const lum = ([hex, k]: readonly [string, number]): number => {
      const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
      return k * (0.2126 * r + 0.7152 * g + 0.0722 * b);
    };
    const light = (d: (typeof DAYLIGHT)[number]): number => (lum(d.key) + lum(d.fill) + lum(d.sky)) * d.exposure;
    for (const d of DAYLIGHT) {
      for (const hex of [d.key[0], d.fill[0], d.sky[0], d.fog[0], d.window, d.room]) expect(hex, d.id).toMatch(/^#[0-9A-F]{6}$/);
      expect(light(d) / light(DAYLIGHT[0]), d.id).toBeGreaterThanOrEqual(0.9);
      // the room may take the evening's tint, never its gloom
      expect(lum([d.room, 1]), `${d.id} room`).toBeGreaterThanOrEqual(0.6);
    }
    // the neon comes up toward closing time
    for (let i = 1; i < DAYLIGHT.length; i++) expect(DAYLIGHT[i].neon).toBeGreaterThanOrEqual(DAYLIGHT[i - 1].neon);
    expect(DAYLIGHT[DAYLIGHT.length - 1].neon).toBe(1);
  });
});

describe('Staff Party Fund', () => {
  it('puts up decorations at rising totals, the first one sooner than the dearest catalog level', () => {
    expect(PARTY.length).toBeGreaterThanOrEqual(5);
    expectUnique(PARTY.map((p) => p.id));
    for (let i = 1; i < PARTY.length; i++) expect(PARTY[i].at).toBeGreaterThan(PARTY[i - 1].at);
    for (const p of PARTY) {
      expect(Number.isInteger(p.at) && p.at > 0, p.id).toBe(true);
      expect(p.note.length, p.id).toBeGreaterThan(0);
    }
    expect(PARTY[0].at).toBeLessThanOrEqual(Math.max(...CATALOG.flatMap((c) => c.price)));
    expect(partyMc(PARTY.length - 1)).toBe(PARTY[PARTY.length - 1].at * 100_000);
  });
});
