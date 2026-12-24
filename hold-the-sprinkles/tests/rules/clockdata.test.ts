// The numbers behind the Time Clock (ui/clockdata.ts) and the values the
// catalog prints (ui/values.ts), checked against the simulation's own record
// and its own derived stats: neither may promise what the game does not do.

import { afterEach, describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex, levelCount, worthOf } from '../../src/content/catalog.ts';
import { CREW } from '../../src/content/crew.ts';
import { passProp } from '../../src/content/pass.ts';
import { STAT_UNITS } from '../../src/content/stats.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, TILES, aimAngles, ringAt } from '../../src/sim/geom.ts';
import { recentFrom } from '../../src/sim/history.ts';
import { MODE_SECONDS } from '../../src/sim/modes.ts';
import {
  BTN_USE,
  G_ANTS,
  G_BOTS,
  G_COUNT,
  G_FLIES,
  G_HAND,
  G_OTHER,
  G_POSTS,
  G_TOOLS,
  H_ACT,
  H_REM,
  H_VAL,
  H_W,
  HIST_LEN,
  HIST_TICKS,
  REGIONS,
  SRC_MOMENT,
  SRC_POSTS,
  attachSim,
  buy,
  clearDirty,
  deriveStats,
  encodeRegion,
  fillCounters,
  lastSprinkleAt,
  makeHeader,
  neutralInput,
  recent,
  refreshDerived,
  restoreState,
  savedPerMinute,
  secondHelping,
  step,
  sweepTile,
  type InputFrame,
  type SaveHeader,
  type Sim,
  applyCommand,
} from '../../src/sim/index.ts';
import {
  CREW_GROUPS,
  RATE_EVERY,
  RATE_MIN_SECS,
  REPORT_MIN_SECS,
  WHO_GROUPS,
  activityShares,
  earnRate,
  rateFrom,
  rateRows,
  rateSnapshot,
  removalSeries,
  suggestion,
  type ActivityShares,
  type RateRow,
} from '../../src/ui/clockdata.ts';
import { fmtAbout, fmtNum, fmtStat, itemValues, paybackText } from '../../src/ui/values.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { aimAtNearest, goodSpot, newSim, own, run, worldFor } from './helpers.ts';

const idx = (id: string): number => catalogIndex(id);

/** The reference player at work for `secs` seconds (a fresh bot on the given sim). */
function work(sim: Sim, secs: number): void {
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  for (let i = 0; i < secs * 60; i++) {
    step(sim, bot.tick());
    bot.observe(sim.ev);
    sim.ev.length = 0;
    sim.fx.n = 0;
    clearDirty(sim);
  }
}

function session(secs: number): Sim {
  const sim = newSim();
  work(sim, secs);
  return sim;
}

/** Plucking at the nearest sprinkles and never pouring: the pouch fills and stays full. */
function hoard(sim: Sim, secs: number): void {
  for (let i = 0; i < secs * 60; i++) {
    step(sim, aimAtNearest(sim, i * 0.05) ?? neutralInput(sim.s.p.yaw));
    sim.ev.length = 0;
  }
}

const shareSum = (a: ActivityShares): number => a.work + a.walk + a.pour + a.full + a.idle;

/** Every zone certified and suction posts hired: a crew with a row of its own. */
function certifiedWithPosts(): Sim {
  const sim = newSim();
  own(sim, { [CERT_ITEM]: CATALOG[idx(CERT_ITEM)].zones!.length, 'crew.posts': 1 });
  return sim;
}

/**
 * The end begins: everything but the protected sprinkle goes at once, by the
 * posts (their last and biggest work), and the next tick finds the protected
 * sprinkle the only one left. Returns the tick the rates count from.
 */
function endBegins(sim: Sim): number {
  for (let t = 0; t < TILES && sim.s.remaining > 1; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_POSTS);
  expect(sim.s.remaining).toBe(1);
  const tick = sim.s.tick;
  run(sim, 1);
  expect(sim.s.lastOne).toBe(tick);
  return rateFrom(sim);
}

/** Every row at nothing removed and nothing earned, with no arrow. */
function expectStill(rows: readonly RateRow[], why: string): void {
  for (const r of rows) expect([r.perSec, r.mcPerMin, r.trend], `${why}: ${r.who}`).toEqual([0, 0, 0]);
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

/** The shift saved and loaded again, as Continue loads it. */
function reloaded(sim: Sim): Sim {
  const regions: Uint8Array[] = [];
  for (let k = 0; k < REGIONS; k++) regions.push(encodeRegion(sim.world, sim.s, k));
  const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader;
  const back = attachSim(sim.world, restoreState(sim.world, header, regions, sim.s.tileDone.slice()));
  refreshDerived(back);
  return back;
}

afterEach(() => setLocale('en'));

describe('the Time Clock numbers', () => {
  it('splits the last minutes into shares that add up to one, taken from the record', () => {
    const fresh = newSim();
    const none = activityShares(fresh);
    expect(none.secs).toBe(0);
    expect(shareSum(none)).toBe(0);

    const idle = newSim();
    run(idle, 5 * 60);
    expect(activityShares(idle).idle).toBe(1);

    const sim = session(7 * 60);
    const a = activityShares(sim, 300);
    expect(shareSum(a)).toBeCloseTo(1, 12);
    // the window is the last five minutes (snapshot steps plus the time since the newest)
    expect(a.secs).toBeCloseTo(recent(sim, 300).secs, 9);
    expect(a.secs).toBeGreaterThanOrEqual(295);
    expect(a.secs).toBeLessThanOrEqual(310);
    // the reference player works most of the time and does every other thing a little
    expect(a.work).toBeGreaterThan(0.3);
    expect(a.walk).toBeGreaterThan(0);
    expect(a.pour).toBeGreaterThan(0);
  });

  it('rates the player over the last minute, and the ants once there are ants', () => {
    const sim = session(150);
    const rows = rateRows(sim);
    expect(rows.map((r) => r.who)).toEqual(['you']);
    const w = recent(sim, 60);
    const rem = w.c[H_REM + G_HAND] + w.c[H_REM + G_TOOLS];
    const val = w.c[H_VAL + G_HAND] + w.c[H_VAL + G_TOOLS];
    expect(rows[0].perSec).toBeCloseTo(rem / w.secs, 9);
    expect(rows[0].mcPerMin).toBeCloseTo((val / w.secs) * 60, 6);
    expect(rows[0].perSec).toBeGreaterThan(0.5);

    const crew = newSim();
    crew.s.money += 1_000_000_000;
    expect(buy(crew, idx(CERT_ITEM))).toBe(true);
    expect(rateRows(crew).map((r) => r.who)).toEqual(['you']);
    expect(buy(crew, idx('crew.ants'))).toBe(true);
    const after = rateRows(crew);
    expect(after.map((r) => r.who)).toEqual(['you', 'ants']);
    expect(after[1].perSec).toBe(0);
    expect(after[1].trend).toBe(0);
    expect(G_ANTS).not.toBe(G_HAND);
  });

  it('adds a row for each crew type as it is hired, each read from its own work only', () => {
    const sim = newSim();
    own(sim, { 'crew.bots': 1 });
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you', 'bots']);
    own(sim, { 'crew.ants': 1 });
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you', 'ants', 'bots']);
    own(sim, { 'crew.posts': 1 });
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you', 'ants', 'bots', 'posts']);
    // every group is someone's, once: the player's two, then one each
    expect(WHO_GROUPS.bots).toEqual([G_BOTS]);
    expect(WHO_GROUPS.posts).toEqual([G_POSTS]);
    // a post at work for a minute and a bit: its row is its own removal, nobody else's
    const spot = goodSpot(sim, 'post', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'post', u: spot.u, v: spot.v })).toBe(true);
    run(sim, 75 * 60);
    const rows = rateRows(sim);
    const w = recent(sim, 60);
    const posts = rows.find((r) => r.who === 'posts')!;
    expect(posts.perSec).toBeGreaterThan(0);
    expect(posts.perSec).toBeCloseTo(w.c[H_REM + G_POSTS] / w.secs, 9);
    expect(rows.find((r) => r.who === 'bots')!.perSec).toBe(0); // no block yet
    expect(rows.find((r) => r.who === 'you')!.perSec).toBe(0);
    // and the graph's second line holds every crew
    expect(CREW_GROUPS).toEqual(expect.arrayContaining([G_ANTS, G_BOTS, G_POSTS]));
    const { you, crew } = removalSeries(sim);
    expect(you.every((y) => y === 0)).toBe(true);
    expect(crew.some((c) => c > 0)).toBe(true);
  });

  it('gives the HUD one rate for the whole shift, from the saved record, so a loaded shift shows the same', () => {
    expect(earnRate(newSim())).toEqual({ mcPerMin: 0, secs: 0 });
    const sim = session(150);
    const r = earnRate(sim);
    expect(r.secs).toBeGreaterThanOrEqual(60);
    expect(r.mcPerMin).toBeGreaterThan(0);
    expect(r.mcPerMin).toBeCloseTo(
      rateRows(sim).reduce((a, x) => a + x.mcPerMin, 0),
      6,
    );
    // what Continue shows: the same shift, loaded from its save, has exactly the same rate
    const regions: Uint8Array[] = [];
    for (let k = 0; k < REGIONS; k++) regions.push(encodeRegion(sim.world, sim.s, k));
    const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader;
    const back = attachSim(sim.world, restoreState(sim.world, header, regions, sim.s.tileDone.slice()));
    refreshDerived(back);
    expect(earnRate(back)).toEqual(r);
    // and its first reading of the rates is its own, at once
    expect(rateSnapshot(back).mcPerMin).toBeCloseTo(r.mcPerMin, 6);
  });

  it('puts every group of the record in exactly one row, so the rows add up to the whole shift', () => {
    const groups = Object.values(WHO_GROUPS)
      .flat()
      .sort((a, b) => a - b);
    expect(groups).toEqual(Array.from({ length: G_COUNT }, (_, g) => g));
    expect(WHO_GROUPS.flies).toEqual([G_FLIES]);
    expect(WHO_GROUPS.other).toEqual([G_OTHER]);
  });

  it('gives the swarm parked on a flag a row of its own once flag training is bought; the swarm that follows is yours', () => {
    const sim = session(30);
    own(sim, { 'crew.flies': 1 });
    for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
    // following, the swarm is the player's own work: no row of its own
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you']);
    own(sim, { 'crew.swarm': 2, 'crew.flag': 1 });
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you', 'flies']);
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 26) })).toBe(true);
    run(sim, 20 * 60);
    const rows = rateRows(sim);
    const flies = rows.find((r) => r.who === 'flies')!;
    const w = recent(sim, 60);
    expect(flies.perSec).toBeGreaterThan(0);
    expect(flies.perSec).toBeCloseTo(w.c[H_REM + G_FLIES] / w.secs, 9);
    expect(rows.map((r) => r.who)).not.toContain('other');
    expect(rows.reduce((a, x) => a + x.mcPerMin, 0)).toBeCloseTo(earnRate(sim).mcPerMin, 6);
  });

  it('lists what no row of its own covers as Other, only while it earns, so the rows still add up', () => {
    const sim = session(150);
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you']);
    // a small moment pays at its zone's rate (not built yet: its counters are set by hand)
    sim.s.removedBy[SRC_MOMENT] += 120;
    sim.s.valueBy[SRC_MOMENT] += 60_000;
    const rows = rateRows(sim);
    expect(rows.map((r) => r.who)).toEqual(['you', 'other']);
    const all = earnRate(sim);
    expect(rows.reduce((a, x) => a + x.mcPerMin, 0)).toBeCloseTo(all.mcPerMin, 6);
    const w = recent(sim, 60);
    expect(rows[1].perSec).toBeCloseTo(120 / w.secs, 9);
    // a minute and more later it has left the window, and the row with it
    run(sim, 75 * 60);
    expect(rateRows(sim).map((r) => r.who)).toEqual(['you']);
  });

  it('gives the wages, the heads-up panel and the Time Clock one reading, taken at one tick, renewed each second of play', () => {
    const sim = session(150);
    const a = rateSnapshot(sim);
    // its totals are its rows added up, and match the whole shift's rate
    expect(a.mcPerMin).toBe(a.rows.reduce((x, r) => x + r.mcPerMin, 0));
    expect(a.perSec).toBe(a.rows.reduce((x, r) => x + r.perSec, 0));
    expect(a.mcPerMin).toBeCloseTo(earnRate(sim).mcPerMin, 6);
    expect(a.secs).toBe(earnRate(sim).secs);
    expect(a.tick).toBe(sim.s.tick);
    // every display asking within the second gets the same reading, so they cannot disagree
    expect(rateSnapshot(sim)).toBe(a);
    run(sim, RATE_EVERY - 1);
    expect(rateSnapshot(sim)).toBe(a);
    // then a new one, taken at that tick
    run(sim, 1);
    const b = rateSnapshot(sim);
    expect(b).not.toBe(a);
    expect(b.tick).toBe(a.tick + RATE_EVERY);
    expect(b.mcPerMin).toBeCloseTo(earnRate(sim).mcPerMin, 6);
    // another shift gets its own reading at once
    const fresh = newSim();
    expect(rateSnapshot(fresh)).toEqual({ tick: 0, secs: 0, rows: [{ who: 'you', perSec: 0, mcPerMin: 0, trend: 0 }], perSec: 0, mcPerMin: 0 });
    expect(rateSnapshot(sim)).toBe(b);
    // and a crew hired within the second gets its row at once, in a new reading taken at that tick
    run(sim, 10);
    expect(rateSnapshot(sim)).toBe(b);
    const hired = sim.d.antsUnlocked >= 1 ? 'crew.bots' : 'crew.ants';
    own(sim, { [hired]: 1 });
    const c = rateSnapshot(sim);
    expect(c).not.toBe(b);
    expect(c.tick).toBe(sim.s.tick);
    expect(c.rows.map((r) => r.who)).toContain(hired === 'crew.ants' ? 'ants' : 'bots');
    expect(rateSnapshot(sim)).toBe(c);
  });

  it('calls a trend only against a whole minute before, and only outside the dead band', () => {
    const sim = newSim();
    run(sim, 65 * 60);
    expect(rateRows(sim)[0].trend).toBe(0); // the first minute: nothing to compare with
    run(sim, 65 * 60);
    expect(rateRows(sim)[0].trend).toBe(0); // two quiet minutes: about the same
    work(sim, 65);
    expect(rateRows(sim)[0].trend).toBe(1); // from nothing to work
    run(sim, 65 * 60);
    expect(rateRows(sim)[0].trend).toBe(-1); // and back to nothing
  });

  it('says nothing for the first minute, then names the biggest friction it can help with', () => {
    const early = session(REPORT_MIN_SECS - 5);
    expect(suggestion(early).key).toBeNull();

    const idle = newSim();
    run(idle, 120 * 60);
    const si = suggestion(idle);
    expect(si.key).toBe('hint.idle');
    expect(si.share).toBe(1);

    const full = newSim();
    hoard(full, 120);
    const shares = activityShares(full);
    expect(shares.full).toBeGreaterThan(0.5);
    const sf = suggestion(full, shares);
    expect(sf.key).toBe('hint.full.pouch');
    expect(sf.share).toBe(shares.full);

    // the order: the largest friction first, whatever its row
    const sim = newSim();
    const base = { secs: 300, work: 0, walk: 0, pour: 0, full: 0, idle: 0 };
    expect(suggestion(sim, { ...base, work: 0.5, walk: 0.2, pour: 0.1, full: 0.05, idle: 0.15 }).key).toBe('hint.none');
    expect(suggestion(sim, { ...base, walk: 0.35, pour: 0.2, full: 0.12, work: 0.33 }).key).toBe('hint.walk.permit');
    const pour = suggestion(sim, { ...base, walk: 0.31, pour: 0.4, work: 0.29 });
    expect(pour.act).toBe('pour');
    expect(pour.key?.startsWith('hint.pour.')).toBe(true);
    expect(suggestion(sim, { ...base, work: 0.65, idle: 0.35 }).key).toBe('hint.work.tool');
    // shares under a minute of record are too early, whatever they say
    expect(suggestion(sim, { ...base, secs: REPORT_MIN_SECS - 1, idle: 1 }).key).toBeNull();
  });

  it('graphs ten-second steps that add up to the removal between the oldest and newest snapshots', () => {
    for (const secs of [95, 12 * 60]) {
      const sim = session(secs);
      const s = sim.s;
      const { you, crew } = removalSeries(sim);
      const n = Math.min(s.histN, HIST_LEN);
      expect(you.length).toBe(n - 1);
      expect(crew.length).toBe(n - 1);
      const at = (k: number): number => ((k % HIST_LEN) + HIST_LEN) % HIST_LEN;
      const newest = at(s.histN - 1) * H_W;
      const oldest = at(s.histN - n) * H_W;
      let want = 0;
      for (const g of [G_HAND, G_TOOLS]) want += s.hist[newest + H_REM + g] - s.hist[oldest + H_REM + g];
      const step = HIST_TICKS / 60;
      expect(you.reduce((a, b) => a + b, 0) * step).toBeCloseTo(want, 6);
      expect(crew.every((c) => c === 0)).toBe(true);
      expect(you.every((y) => y >= 0)).toBe(true);
    }
    expect(H_ACT).toBe(0);
  });
});

describe('the rates at the end of the shift', () => {
  it('reads a window from a given tick: from its first snapshot on, empty before there is one, recent() from tick 0', () => {
    const young = session(95);
    const old = newSim();
    run(old, 11 * 60 * 60); // the ring has gone round
    for (const sim of [young, old]) {
      for (const secs of [10, 60, 120, 3600]) expect(recentFrom(sim, secs, 0)).toEqual(recent(sim, secs));
    }
    const s = young.s;
    const now = new Float64Array(H_W);
    fillCounters(young, now, 0);
    const at = (k: number, i: number): number => s.hist[(k % HIST_LEN) * H_W + i];
    const minuteSteps = (60 * 60) / HIST_TICKS;
    for (const from of [1, HIST_TICKS, 3 * HIST_TICKS + 7, (s.histN - 1) * HIST_TICKS]) {
      // snapshot k holds the counters as the clock reached k * HIST_TICKS: the first one at `from` or later
      const k = Math.ceil(from / HIST_TICKS);
      const w = recentFrom(young, 3600, from);
      expect(w.secs, `from ${from}`).toBeCloseTo((s.tick - k * HIST_TICKS) / 60, 9);
      for (let i = 0; i < H_W; i++) expect(w.c[i], `from ${from}, counter ${i}`).toBe(now[i] - at(k, i));
      // and never longer than asked: the last minute, or less of it when `from` falls inside it
      expect(recentFrom(young, 60, from)).toEqual(k <= s.histN - 1 - minuteSteps ? recent(young, 60) : w);
    }
    // a tick after the newest snapshot: nothing in the ring yet, so nothing at all
    const none = recentFrom(young, 60, (s.histN - 1) * HIST_TICKS + 1);
    expect(none.secs).toBe(0);
    expect(none.c.every((v) => v === 0)).toBe(true);
  });

  it('counts from the end on only since it began: the crew that stopped show nothing, and no arrow', () => {
    const sim = certifiedWithPosts();
    // a post put to work a minute in: its row rises against the quiet minute before
    run(sim, 65 * 60);
    expect(applyCommand(sim, { t: 'place', kind: 'post', ...goodSpot(sim, 'post', 8) })).toBe(true);
    run(sim, 65 * 60);
    // before the end nothing changes: the last minute, and the minute before it for the trend
    expect(rateFrom(sim)).toBe(0);
    for (const secs of [60, 120]) expect(recentFrom(sim, secs, rateFrom(sim))).toEqual(recent(sim, secs));
    const before = rateSnapshot(sim);
    expect(before.secs).toBe(recent(sim, 60).secs);
    const post = before.rows.find((r) => r.who === 'posts')!;
    expect(post.perSec).toBeGreaterThan(1);
    expect(post.trend).toBe(1);

    const from = endBegins(sim);
    // from the end of the tick it began in: that tick's own work, which left one, is before it
    expect(from).toBe(sim.s.lastOne + 1);
    expect(from).toBe(sim.s.tick);
    // a new reading at once, as the banner says everything else has stopped: no time since, nothing counted
    const at = rateSnapshot(sim);
    expect(at).not.toBe(before);
    expect(at.tick).toBe(sim.s.tick);
    expect(at.rows.map((r) => r.who)).toEqual(['you', 'posts']);
    expectStill(at.rows, 'as the end begins');
    expect([at.secs, at.perSec, at.mcPerMin]).toEqual([0, 0, 0]);
    expect(at.secs).toBeLessThan(RATE_MIN_SECS); // the wages show no rate for a moment
    expect(earnRate(sim)).toEqual({ mcPerMin: 0, secs: 0 });
    expect(rateSnapshot(sim)).toBe(at);

    // a reading each second for three minutes: nothing, never an arrow, and never a window that reaches
    // back past the end; once the end is a whole window behind, the window is the last minute again
    for (let k = 1; k <= 180; k++) {
      run(sim, RATE_EVERY);
      const r = rateSnapshot(sim);
      expect(r.tick).toBe(sim.s.tick);
      expectStill(r.rows, `${k} s after the end`);
      expect([r.perSec, r.mcPerMin]).toEqual([0, 0]);
      expect(r.secs).toBeLessThanOrEqual((sim.s.tick - from) / 60 + 1e-9);
      expect(r.secs).toBe(earnRate(sim).secs);
      if (sim.s.tick - from >= 70 * 60) expect(r.secs).toBe(recent(sim, 60).secs);
    }
    // by then the wages show a rate again: what the shift earns now, which is nothing
    const late = rateSnapshot(sim);
    expect(late.secs).toBeGreaterThanOrEqual(RATE_MIN_SECS);
    expect(late.mcPerMin).toBe(0);
  });

  it('starts after the tick the end began in, wherever that falls in the ring’s ten-second steps', () => {
    // the snapshot written at the end of that very tick, the one written just before it (which holds the
    // crew's last work), and one between two snapshots
    for (const end of [3 * HIST_TICKS - 1, 3 * HIST_TICKS, 3 * HIST_TICKS + HIST_TICKS / 2]) {
      const sim = certifiedWithPosts();
      run(sim, end);
      const from = endBegins(sim);
      expect(sim.s.lastOne).toBe(end);
      for (let i = 0; i <= 80 * 60; i++) {
        const why = `the end at tick ${end}, ${i} ticks on`;
        expectStill(rateRows(sim), why);
        expect(earnRate(sim).mcPerMin, why).toBe(0);
        // never further back than the end, never longer than the last minute, and as long as the ring's
        // ten-second steps allow
        const w = recentFrom(sim, 60, from).secs;
        const since = (sim.s.tick - from) / 60;
        const minute = recent(sim, 60).secs;
        expect(w, why).toBeLessThanOrEqual(Math.min(since, minute) + 1e-9);
        expect(w, why).toBeGreaterThanOrEqual(Math.min(since - HIST_TICKS / 60, minute) - 1e-9);
        run(sim, 1);
      }
    }
  });

  it('shows the hand that plucks the last one, nothing after the bell, the same once loaded, and none of it in a Second Helping', () => {
    const sim = certifiedWithPosts();
    run(sim, 30 * 60);
    const from = endBegins(sim);
    // twenty seconds on, the player plucks the last one: the hand's work, in the window since the end
    run(sim, 20 * 60);
    const mc = sim.valHand[1];
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    expect(sim.s.remaining).toBe(0);
    run(sim, RATE_EVERY);
    const r = rateSnapshot(sim);
    expect(r.tick).toBe(sim.s.tick);
    expect(r.secs).toBeLessThanOrEqual((sim.s.tick - from) / 60);
    const [you, ...crew] = r.rows;
    expect(you.who).toBe('you');
    expect(you.perSec * r.secs).toBeCloseTo(1, 9);
    expect((you.mcPerMin * r.secs) / 60).toBeCloseTo(mc, 6);
    expect(you.trend).toBe(0);
    expectStill(crew, 'after the pluck');
    // a save made now loads with the same reading: the window since the end is read from the saved record
    expect(rateSnapshot(reloaded(sim))).toEqual(r);

    // the bell, and the shift goes on on the clean donut: no arrow while the pluck leaves the window, then nothing
    const bell = passProp('bell');
    sim.s.p.u = bell.x / R_MAJOR;
    sim.s.p.v = bell.y / R_TUBE;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.s.endTick).toBeGreaterThanOrEqual(0);
    for (let k = 0; k < 120; k++) {
      run(sim, RATE_EVERY);
      for (const row of rateSnapshot(sim).rows) expect(row.trend, `${k} s after the bell: ${row.who}`).toBe(0);
    }
    const after = rateSnapshot(sim);
    expect(after.tick).toBe(sim.s.tick);
    expectStill(after.rows, 'after the bell');
    expect(after.secs).toBe(recent(sim, 60).secs);
    expect([after.perSec, after.mcPerMin]).toEqual([0, 0]);
    // the continued save shows the same
    const cont = reloaded(sim);
    expect(cont.s.lastOne).toBe(sim.s.lastOne);
    expect(rateSnapshot(cont)).toEqual(after);

    // a Second Helping is a new shift: the end not begun, the rates from its own start
    const w = worldFor(0x5eed_0002);
    const next = attachSim(w, secondHelping(sim.s, w, MODE_SECONDS));
    refreshDerived(next);
    expect(next.s.lastOne).toBe(-1);
    expect(rateFrom(next)).toBe(0);
    expect(rateSnapshot(next)).toEqual({ tick: 0, secs: 0, rows: [{ who: 'you', perSec: 0, mcPerMin: 0, trend: 0 }], perSec: 0, mcPerMin: 0 });
    work(next, 75);
    for (const secs of [60, 120]) expect(recentFrom(next, secs, rateFrom(next))).toEqual(recent(next, secs));
    expect(rateSnapshot(next).secs).toBe(recent(next, 60).secs);
  });
});

describe('the values the catalog prints', () => {
  it('prints a number with as few decimals as show it, and rounds down past the last one', () => {
    expect(fmtNum(4, 2)).toBe('4');
    expect(fmtNum(3.2, 2)).toBe('3.2');
    expect(fmtNum(2.86, 2)).toBe('2.86');
    // exact decimals survive binary rounding (0.245 is 0.24499999... as a double)
    expect(fmtNum(0.245, 3)).toBe('0.245');
    expect(fmtNum(0.35, 2)).toBe('0.35');
    // past the last decimal it rounds down: a card never promises more than the stat gives
    expect(fmtNum(1 / 3, 2)).toBe('0.33');
    expect(fmtNum(2 / 3, 2)).toBe('0.66');
    setLocale('tr');
    expect(fmtNum(6.5, 1)).toBe('6,5');
  });

  it('prints a stat with its unit: centimetres under a metre, metres from there', () => {
    expect(fmtStat('snapRadius', 0.05)).toBe('5 cm');
    expect(fmtStat('snapRadius', 0.065)).toBe('6.5 cm');
    expect(fmtStat('bladeWidth', 0.9)).toBe('90 cm');
    expect(fmtStat('bladeWidth', 1.2)).toBe('1.2 m');
    expect(fmtStat('pluckRate', 2.86)).toBe('2.86/s');
    expect(fmtStat('pushSpeed', 1.25)).toBe('1.25 m/s');
    expect(fmtStat('vacCone', 16)).toBe('16°');
    expect(fmtStat('multiPluck', 2)).toBe('2');
    expect(fmtStat('tileBonus', 0.25)).toBe('25%');
    // colonies are counted from one: the first comes with the ants
    expect(fmtStat('antColonies', 0)).toBe('1');
    setLocale('tr');
    expect(fmtStat('snapRadius', 0.065)).toBe('6,5 cm');
  });

  it('promises for the next level exactly what the card shows once it is bought', () => {
    const sim = newSim();
    let checked = 0;
    for (let i = 0; i < CATALOG.length; i++) {
      const item = CATALOG[i];
      if (item.planned || !item.stat || item.zones || item.id === CERT_ITEM) continue;
      if (STAT_UNITS[item.stat] === 'flag') {
        // a switch prints no numbers, only a chip: a new tool or crew type, or just "New" (the flag
        // is an unlock on the crew branch that teaches the flies a trick, not a crew type)
        const crewType = CREW.some((c) => c.unlock === item.id);
        const want = item.kind === 'unlock' ? (item.branch !== 'crew' ? 'New tool' : crewType ? 'New crew' : 'New') : 'New';
        expect(itemValues(sim, i), item.id).toEqual({ cur: null, next: null, chip: want });
        continue;
      }
      for (let lv = 0; lv < levelCount(item); lv++) {
        sim.s.levels[i] = lv;
        deriveStats(sim.s.levels, sim.d);
        const promised = itemValues(sim, i).next;
        sim.s.levels[i] = lv + 1;
        deriveStats(sim.s.levels, sim.d);
        const shown = itemValues(sim, i);
        expect(shown.cur, `${item.id} level ${lv + 1}`).toBe(promised);
        checked++;
      }
      expect(itemValues(sim, i).next, `${item.id} maxed`).toBeNull();
      sim.s.levels[i] = 0;
      deriveStats(sim.s.levels, sim.d);
    }
    expect(checked).toBeGreaterThan(30);
    const cert = itemValues(sim, idx(CERT_ITEM));
    expect(cert.chip).toMatch(/^Opens /);
  });

  it('states every level\'s mechanic exactly: a number before and a different one after, in both languages (LOC-010)', () => {
    // the brief: "Mechanics are stated exactly ("Brush radius 0.35 m -> 0.45 m")". The card's words
    // say what changes; its values print the before and after from the derived stats, so a level
    // whose two numbers print the same would state nothing.
    const sim = newSim();
    let checked = 0;
    for (const loc of ['en', 'tr'] as const) {
      setLocale(loc);
      for (let i = 0; i < CATALOG.length; i++) {
        const item = CATALOG[i];
        if (item.planned || !item.stat || item.zones || item.id === CERT_ITEM || STAT_UNITS[item.stat] === 'flag') continue;
        for (let lv = 0; lv < levelCount(item); lv++) {
          sim.s.levels[i] = lv;
          deriveStats(sim.s.levels, sim.d);
          const v = itemValues(sim, i);
          expect(v.cur, `${loc} ${item.id} level ${lv}`).not.toBeNull();
          expect(v.next, `${loc} ${item.id} level ${lv}`).not.toBeNull();
          expect(v.next, `${loc} ${item.id} level ${lv}: ${v.cur} -> ${v.next}`).not.toBe(v.cur);
          checked++;
        }
        sim.s.levels[i] = 0;
        deriveStats(sim.s.levels, sim.d);
      }
    }
    setLocale('en');
    expect(checked).toBeGreaterThan(60);
  });

  it('estimates payback coarsely, and not at all for certificates or conveniences', () => {
    expect(fmtAbout(3)).toBe('5 s');
    expect(fmtAbout(42)).toBe('40 s');
    expect(fmtAbout(98)).toBe('1 min 40 s');
    expect(fmtAbout(1234)).toBe('21 min');
    expect(fmtAbout(58)).toBe('1 min');
    const sim = session(150);
    expect(paybackText(sim, idx(CERT_ITEM))).toBeNull();
    expect(CATALOG[idx('tweezers.snap')].kind).toBe('convenience');
    expect(paybackText(sim, idx('tweezers.snap'))).toBeNull();
    expect(paybackText(sim, idx('paper.raise'))).toMatch(/^Pays for itself in /);
  });

  it('shows the seconds a minute, not a payback, for a level whose worth is the player\'s own time (D198)', () => {
    const sim = session(8 * 60);
    let saves = 0;
    for (let i = 0; i < CATALOG.length; i++) {
      const item = CATALOG[i];
      const text = paybackText(sim, i);
      if (worthOf(item) !== 'time') {
        if (worthOf(item) === 'none') expect(text, item.id).toBeNull();
        continue;
      }
      // friction and the hookup: never a payback; the seconds a minute, whole, or "under a second"
      const secs = savedPerMinute(sim, i);
      if (secs === null || secs === 0) {
        expect(text, item.id).toBeNull();
        continue;
      }
      expect(text, item.id).toBe(secs < 0.5 ? 'Saves under a second a minute' : `Saves about ${Math.round(secs)} s a minute`);
      saves++;
    }
    expect(saves).toBeGreaterThanOrEqual(3);
    expect(worthOf(CATALOG[idx('carry.hookup')])).toBe('time');
    expect(paybackText(sim, idx('carry.hookup'))).toMatch(/^Saves (about \d+ s|under a second) a minute$/);
    setLocale('tr');
    expect(paybackText(sim, idx('carry.hookup'))).toMatch(/^Dakikada (yaklaşık \d+ sn|bir saniyeden az) kazandırır$/);
  });
});
