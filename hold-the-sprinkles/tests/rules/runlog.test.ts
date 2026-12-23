// The run log (src/app/runlog.ts; docs/SPEC.md, "For the person with real
// hardware": "the time of every purchase, unlock, zone and milestone, and the
// rates once a minute"). The reference player's first minutes on the house
// seed, every event handed to the log as the game hands them (each tick, then a
// frame), and the log checked against what the rules did, tick by tick: every
// milestone and every handbook page issued has its line at its own tick; the
// minutes' rates add up to the totals; logs from earlier builds load, a line of
// a kind this build does not know is dropped, and the new lines survive a save
// and a load.

import { describe, expect, it } from 'vitest';
import { HANDBOOK } from '../../src/content/handbook.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { LOG_CAP, LOG_WHO, RunLog, TOTAL_EVERY, milestoneText, type LogEntry } from '../../src/app/runlog.ts';
import { RecordMaker, restore, toFile } from '../../src/app/save.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { G_COUNT, clearDirty, groupOf, type Sim } from '../../src/sim/state.ts';
import { applyCommand, hashState, neutralInput, refreshDerived, step } from '../../src/sim/index.ts';
import { WHO_GROUPS } from '../../src/ui/clockdata.ts';
import { pageIssued } from '../../src/ui/handbookdata.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { csvFromShiftFile } from '../../tools/runlog.ts';
import { newSim, worldFor } from './helpers.ts';

interface Played {
  sim: Sim;
  log: RunLog;
  /** What the rules did, seen from outside the log: each milestone's tick and index, each page's first tick. */
  milestones: { t: number; index: number }[];
  pages: { t: number; id: string }[];
  buys: { t: number; item: string }[];
}

/** The reference player for `secs` seconds; the log hears every event and a frame after every second tick. */
function play(secs: number): Played {
  const sim = newSim();
  const log = new RunLog();
  log.session(sim, new Date(Date.UTC(2026, 11, 21, 9, 30)));
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  const out: Played = { sim, log, milestones: [], pages: [], buys: [] };
  const had = HANDBOOK.map((p) => pageIssued(sim, p));
  for (let i = 0; i < secs * 60; i++) {
    step(sim, bot.tick());
    bot.observe(sim.ev);
    for (const ev of sim.ev) {
      log.event(ev, sim);
      if (ev.t === 'milestone') out.milestones.push({ t: sim.s.tick, index: ev.index });
      if (ev.t === 'buy') out.buys.push({ t: sim.s.tick, item: ev.item });
    }
    sim.ev.length = 0;
    sim.fx.n = 0;
    clearDirty(sim);
    for (let k = 0; k < HANDBOOK.length; k++) {
      if (had[k] || !pageIssued(sim, HANDBOOK[k])) continue;
      had[k] = true;
      out.pages.push({ t: sim.s.tick, id: HANDBOOK[k].id });
    }
    // two ticks to a display frame, as at 30 frames a second
    if (i % 2 === 1) log.frame(sim);
  }
  return out;
}

/**
 * The minutes and the absences up to the last total line add up to its counters, row by row (sprinkles and
 * money); returns everything removed by then.
 */
function addsUp(log: RunLog): number {
  const lastAt = log.entries.map((e) => e.k).lastIndexOf('total');
  expect(lastAt).toBeGreaterThanOrEqual(0);
  const last = log.entries[lastAt];
  const rows = log.minutes().filter((m) => m.i <= lastAt);
  let all = 0;
  for (let w = 0; w < LOG_WHO.length; w++) {
    let removed = 0;
    let mc = 0;
    for (const m of rows) {
      removed += m.removed[w];
      mc += m.mc[w];
    }
    let r = 0;
    let v = 0;
    for (const g of WHO_GROUPS[LOG_WHO[w]]) {
      r += last.n[3 + g];
      v += last.n[3 + G_COUNT + g];
    }
    expect(removed, LOG_WHO[w]).toBe(r);
    expect(mc, LOG_WHO[w]).toBe(v);
    all += removed;
  }
  return all;
}

// an hour of the reference player (about three seconds here): the first rungs of the ladder, pages issued by every
// kind of condition (purchases, the first star, the first find, a small moment, a certificate), the first crew
const SECS = 60 * 60;
const run = play(SECS);

describe('the run log', () => {
  it('writes every milestone and every unlock at the tick it happened, and each purchase before what it unlocked', () => {
    const { log, milestones, pages, buys } = run;
    expect(milestones.length, 'the reference player reaches milestones in an hour').toBeGreaterThan(3);
    // pages issued by each kind of condition: a purchase, the first star, the first find, a small moment, a zone certified
    for (const id of ['brush', 'ants', 'stars', 'finds', 'fly', 'candy']) expect(pages.map((p) => p.id), id).toContain(id);
    const mLines = log.entries.filter((e) => e.k === 'milestone');
    expect(mLines.map((e) => [e.t, e.d, e.n[0]])).toEqual(milestones.map((m) => [m.t, milestoneText(MILESTONES[m.index]), MILESTONES[m.index].stars]));
    expect(mLines[0].d).toBe('1000 removed');
    const uLines = log.entries.filter((e) => e.k === 'unlock');
    expect(uLines.map((e) => [e.t, e.d])).toEqual(pages.map((p) => [p.t, p.id]));
    // the brush: bought, then unlocked, at the same tick and in that order
    const brush = buys.find((b) => b.item === 'brush.unlock');
    expect(brush, 'the reference player buys the brush').toBeDefined();
    const at = log.entries.findIndex((e) => e.k === 'buy' && e.d === 'brush.unlock');
    expect(log.entries[at + 1]).toEqual({ t: brush!.t, k: 'unlock', d: 'brush', n: [] });
    // every purchase is there too, in order, and the pages issued from the start are not unlocks
    expect(log.entries.filter((e) => e.k === 'buy').map((e) => [e.t, e.d])).toEqual(buys.map((b) => [b.t, b.item]));
    for (const p of HANDBOOK.filter((x) => x.opens.some((o) => 'always' in o))) expect(uLines.map((e) => e.d)).not.toContain(p.id);
    // the lines are in the order of the shift clock
    for (let i = 1; i < log.entries.length; i++) expect(log.entries[i].t).toBeGreaterThanOrEqual(log.entries[i - 1].t);
  });

  it('gives each minute what the Time Clock\'s rows removed and earned, and the minutes add up to the totals', () => {
    const { sim, log } = run;
    const totals = log.entries.filter((e) => e.k === 'total');
    expect(totals.length).toBe(Math.floor((SECS * 60) / TOTAL_EVERY));
    const mins = log.minutes().filter((m) => m.k === 'total');
    expect(mins).toHaveLength(totals.length);
    // each span runs from the line before (from the start of the shift for the first), about a minute
    expect(mins[0].span).toBe(totals[0].t);
    for (const m of mins) expect(m.span).toBeGreaterThanOrEqual(TOTAL_EVERY - 2);
    const last = totals[totals.length - 1];
    const all = addsUp(log);
    expect(all).toBe(TOTAL_SPRINKLES - last.n[0]);
    // the ants arrive within the hour: their row has work in the last minutes, none in the first
    expect(mins[0].removed[LOG_WHO.indexOf('ants')]).toBe(0);
    expect(mins[mins.length - 1].removed[LOG_WHO.indexOf('ants')]).toBeGreaterThan(0);
    // the export says the same as rates: sprinkles a second times the span is what was removed
    const lines = log.csv().trim().split('\n');
    const head = lines[0].split(',');
    const col = (name: string): number => {
      const i = head.indexOf(name);
      expect(i, name).toBeGreaterThanOrEqual(0);
      return i;
    };
    const rows = lines.slice(1).map((l) => l.split(','));
    const mRows = rows.filter((r) => r[col('event')] === 'total');
    expect(mRows).toHaveLength(mins.length);
    let sum = 0;
    for (let i = 0; i < mRows.length; i++) {
      const span = Number(mRows[i][col('span_s')]);
      expect(span).toBeCloseTo(mins[i].span / 60, 1);
      const perS = Number(mRows[i][col('all_sprinkles_per_s')]);
      expect(Math.abs(perS * (mins[i].span / 60) - mins[i].removed.reduce((a, b) => a + b, 0))).toBeLessThan(mins[i].span / 60);
      // the rows' rates add up to all of them together
      let rows = 0;
      for (const w of LOG_WHO) rows += Number(mRows[i][col(`${w}_sprinkles_per_s`)]);
      expect(Math.abs(rows - perS)).toBeLessThanOrEqual(0.005 * LOG_WHO.length + 1e-9);
      const usd = Number(mRows[i][col('all_usd_per_min')]);
      expect(Math.abs(usd * (mins[i].span / 3600) - mins[i].mc.reduce((a, b) => a + b, 0) / 100_000)).toBeLessThan(0.01 * (mins[i].span / 3600) + 1e-9);
      sum += perS * (mins[i].span / 60);
    }
    expect(Math.abs(sum - all) / all).toBeLessThan(0.001);
    // a minute's rates are those of the Time Clock's rows, and the ants' row is nought with no ants
    expect(Number(mRows[0][col('ants_sprinkles_per_s')])).toBe(0);
    expect(sim.s.tick).toBe(SECS * 60);
  });

  it('never passes its cap: a full log joins its older minutes, and its sums, its purchases and the last hour stay as they were', () => {
    const { sim, log } = run;
    const s = sim.s;
    const was = { tick: s.tick, removedBy: [...s.removedBy], remaining: s.remaining };
    const long = RunLog.parse(log.toJSON(), s.tick);
    const others = (l: RunLog): LogEntry[] => l.entries.filter((e) => e.k !== 'total');
    const before = others(long);
    // on for sixty hours of play, a sprinkle a minute, a purchase every ten, saved on the way
    const MINUTES = 3600;
    const buys: number[] = [];
    for (let i = 1; i <= MINUTES; i++) {
      s.tick += TOTAL_EVERY;
      s.removedBy[0]++;
      s.remaining--;
      if (i % 10 === 0) {
        long.event({ t: 'buy', item: 'tweezers.speed', level: 1, mc: i }, sim);
        buys.push(i);
      }
      long.frame(sim);
      expect(long.entries.length).toBeLessThanOrEqual(LOG_CAP);
      if (i % 97 === 0) expect(JSON.parse(long.toJSON())).toHaveLength(long.entries.length);
    }
    expect(others(long).slice(before.length).filter((e) => e.k === 'buy').map((e) => e.n[1])).toEqual(buys);
    expect(others(long).slice(0, before.length)).toEqual(before);
    const mins = long.minutes().filter((m) => m.k === 'total');
    expect(mins.reduce((n, m) => n + m.span, 0)).toBe(s.tick);
    expect(addsUp(long)).toBe(TOTAL_SPRINKLES - s.remaining);
    for (const m of mins.slice(-60)) expect(m.span).toBe(TOTAL_EVERY);
    // the same log again out of a save, and one that an earlier build kept longer is brought under the cap, its end with it
    expect(RunLog.parse(long.toJSON(), s.tick).entries).toEqual(long.entries);
    const old = Array.from({ length: 20_000 }, (_, i) => [(i + 1) * TOTAL_EVERY, 'total', '', ...mins[0].removed.map(() => 0), i]);
    const short = RunLog.parse(JSON.stringify(old), 0);
    expect(short.entries.length).toBeLessThanOrEqual(LOG_CAP);
    expect(short.entries[short.entries.length - 1].t).toBe(20_000 * TOTAL_EVERY);
    s.tick = was.tick;
    s.remaining = was.remaining;
    was.removedBy.forEach((n, i) => (s.removedBy[i] = n));
  });

  it('exports a file a spreadsheet opens: a header naming each column, the same count of cells on every row, no wall-clock time but the session dates', () => {
    const lines = run.log.csv().trim().split('\n');
    const head = lines[0].split(',');
    expect(head.slice(0, 13)).toEqual(['seconds', 'shift_time', 'event', 'what', 'level', 'price_usd', 'on_credit', 'bonus_usd', 'stars', 'remaining', 'money_usd', 'earned_usd', 'span_s']);
    expect(head).toContain('flies_usd_per_min');
    for (const l of lines) expect(l.split(',')).toHaveLength(head.length);
    const kinds = new Set(lines.slice(1).map((l) => l.split(',')[2]));
    for (const k of ['session', 'buy', 'unlock', 'milestone', 'total']) expect(kinds, k).toContain(k);
    const dates = lines.join('\n').match(/\d{4}-\d\d-\d\dT[\d:.]+Z/g) ?? [];
    expect(dates).toEqual(['2026-12-21T09:30:00.000Z']);
    expect(lines.find((l) => l.includes(',milestone,'))).toMatch(/^\d+,0:0\d:\d\d,milestone,1000 removed,,,,,1,/);
    expect(lines.join('\n')).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('loads logs from earlier builds, drops lines of kinds it does not know, and keeps the new lines through a save and a load', async () => {
    // a log as the build before this one wrote it: sessions, purchases and totals (the same layout), nothing else
    const old = JSON.stringify([
      [0, 'session', '2026-12-10T08:00:00.000Z'],
      [600, 'buy', 'tweezers.speed', 1, 2000],
      [3601, 'total', '', TOTAL_SPRINKLES - 150, 1000, 3000, 140, 0, 0, 0, 0, 0, 10, 2800, 0, 0, 0, 0, 0, 200],
      [3700, 'bogus', 'from a later build', 1, 2],
      [3800, 'milestone'],
    ]);
    const back = RunLog.parse(old, 3800);
    expect(back.entries.map((e) => e.k)).toEqual(['session', 'buy', 'total']);
    const mins = back.minutes();
    expect(mins).toEqual([{ k: 'total', i: 2, t: 3601, span: 3601, removed: [140, 0, 0, 0, 0, 10], mc: [2800, 0, 0, 0, 0, 200] }]);
    expect(back.csv()).not.toMatch(/NaN|undefined/);
    // a session on it: what the shift had unlocked already is not written now, with the wrong time
    back.session(run.sim, new Date(0));
    back.frame(run.sim);
    expect(back.entries.filter((e) => e.k === 'unlock')).toEqual([]);

    // the reference player's log, through a save record and back: every line, the new ones among them
    const text = run.log.toJSON();
    const rec = await new RecordMaker().make({ sim: run.sim, extras: { yaw: 0, pitch: 0 }, log: text }, 1000);
    const restored = await restore(rec, () => worldFor(HOUSE_SEED));
    refreshDerived(restored.sim);
    expect(hashState(restored.sim.s)).toBe(hashState(run.sim.s));
    const again = RunLog.parse(restored.log, restored.sim.s.tick);
    expect(again.entries).toEqual(run.log.entries);
    expect(again.csv()).toBe(run.log.csv());
    // and the log carries on where it was: no unlock written twice, the next total a minute on
    again.session(restored.sim, new Date(0));
    const s = restored.sim;
    for (let i = 0; i < TOTAL_EVERY + 2; i++) {
      // standing still: only the clock runs on
      step(s, neutralInput(s.s.p.yaw));
      for (const ev of s.ev) again.event(ev, s);
      s.ev.length = 0;
      again.frame(s);
    }
    const ids = again.entries.filter((e) => e.k === 'unlock').map((e) => e.d);
    expect(new Set(ids).size).toBe(ids.length);
    expect(again.entries.filter((e) => e.k === 'total')).toHaveLength(run.log.entries.filter((e) => e.k === 'total').length + 1);
  });

  it('puts each unlock after its own purchase when several land in one tick', () => {
    const sim = newSim();
    const log = new RunLog();
    log.session(sim, new Date(0));
    sim.s.money = 50_000_000;
    // the brush is bought last, but its page is issued by the state the tick ends with
    for (const item of ['tweezers.speed', 'carry.apron', 'brush.unlock', 'paper.cert', 'crew.ants']) expect(applyCommand(sim, { t: 'buy', item }), item).toBe(true);
    step(sim, neutralInput(sim.s.p.yaw));
    for (const ev of sim.ev) log.event(ev, sim);
    sim.ev.length = 0;
    const lines = log.entries.slice(1).filter((e) => e.k === 'buy' || e.k === 'unlock').map((e) => `${e.k} ${e.d}`);
    expect(lines).toEqual(['buy tweezers.speed', 'buy carry.apron', 'buy brush.unlock', 'unlock brush', 'buy paper.cert', 'buy crew.ants', 'unlock ants', 'unlock away']);
    expect(new Set(log.entries.slice(1).map((e) => e.t))).toEqual(new Set([sim.s.tick]));
  });

  it('comes out of a whole shift file the same as out of the Time Clock (tools/runlog.ts), and a damaged one is refused', async () => {
    const rec = await new RecordMaker().make({ sim: run.sim, extras: { yaw: 0, pitch: 0 }, log: run.log.toJSON() }, 1000);
    const file = toFile(rec);
    expect(csvFromShiftFile(file)).toBe(run.log.csv());
    const spoilt = JSON.parse(file) as { log: string };
    spoilt.log = spoilt.log.replace('"unlock"', '"unlocK"');
    expect(() => csvFromShiftFile(JSON.stringify(spoilt))).toThrow();
    expect(() => csvFromShiftFile('{}')).toThrow();
  });

  it('keeps time away out of the minute after it: the away row holds the credit at its own rates, and the sums still match', async () => {
    // the reference player's shift an hour in (the ants at work), copied through a save, its log with it
    const rec = await new RecordMaker().make({ sim: run.sim, extras: { yaw: 0, pitch: 0 }, log: run.log.toJSON() }, 1000);
    const sim = (await restore(rec, () => worldFor(HOUSE_SEED))).sim;
    refreshDerived(sim);
    const log = RunLog.parse(rec.log, sim.s.tick);
    log.session(sim, new Date(0));
    const ants = LOG_WHO.indexOf('ants');
    const stand = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        step(sim, neutralInput(sim.s.p.yaw));
        for (const ev of sim.ev) log.event(ev, sim);
        sim.ev.length = 0;
        log.frame(sim);
      }
    };
    // a minute standing still: the ants' own rate
    stand(TOTAL_EVERY + 1);
    const before = log.minutes().findLast((m) => m.k === 'total')!;
    const perTick = before.removed[ants] / before.span;
    expect(perTick).toBeGreaterThan(0);
    // half a minute on, ten minutes away (credited through the rules' own command), then on to the next total line
    stand(1800);
    expect(applyCommand(sim, { t: 'away', ticks: 10 * 3600 })).toBe(true);
    const away = sim.ev.find((e) => e.t === 'away');
    expect(away && away.t === 'away' && away.ticks).toBeGreaterThan(3600);
    if (!away || away.t !== 'away') return;
    for (const ev of sim.ev) log.event(ev, sim);
    sim.ev.length = 0;
    stand(TOTAL_EVERY + 1);
    const rows = log.minutes();
    const at = rows.findIndex((m) => m.k === 'away');
    const a = rows[at];
    const after = rows[at + 1];
    expect(after.k).toBe('total');
    // the away row: exactly the credit, by the rows its sources belong to, over the time credited
    expect(a.span).toBe(away.ticks);
    expect(a.removed[ants]).toBe(away.removed[0]);
    expect(a.mc[ants]).toBe(away.mc[0]);
    expect(a.removed.reduce((x, y) => x + y, 0)).toBe(away.removed.reduce((x, y) => x + y, 0));
    // the minute after it: only the play around it (about a minute), at about the ants' rate before
    expect(after.span).toBeGreaterThan(TOTAL_EVERY / 2);
    expect(after.span).toBeLessThanOrEqual(TOTAL_EVERY + 2);
    expect(after.removed[ants] / after.span).toBeLessThan(perTick * 3);
    expect(after.removed[ants]).toBeGreaterThanOrEqual(0);
    addsUp(log);
    // and in the file: the away row's rate times its span is the credit, the minute's far under it
    const lines = log.csv().trim().split('\n');
    const head = lines[0].split(',');
    const awayRow = lines.find((l) => l.split(',')[2] === 'away')!.split(',');
    const span = Number(awayRow[head.indexOf('span_s')]);
    expect(span).toBeCloseTo(away.ticks / 60, 1);
    const perS = Number(awayRow[head.indexOf('ants_sprinkles_per_s')]);
    expect(Math.abs(perS * span - away.removed[0])).toBeLessThan(span * 0.01);
  });

  it('takes an absence before the first total line out of it, and maps each crew source to its own row, in logs old and new', () => {
    const N = (rem: number[], val: number[]): number[] => [TOTAL_SPRINKLES - rem.reduce((a, b) => a + b, 0), 0, 0, ...rem, ...val];
    // groups: hand, tools, ants, bots, posts, flies, other
    const log = RunLog.parse(
      JSON.stringify([
        [0, 'session', '2026-12-10T08:00:00.000Z'],
        // an older build's away line: three crew sources (ants, bots, posts), 1,200 ticks credited
        [600, 'away', 'back', 1200, 1200, 300, 0, 50, 3000, 0, 500, 0, 0],
        [4800, 'total', '', ...N([100, 0, 340, 0, 50, 0, 0], [1000, 0, 3400, 0, 500, 0, 0])],
        // this build's: four (the flies on the flag last)
        [5000, 'away', 'cap', 9000, 600, 10, 20, 30, 40, 100, 200, 300, 400, 0, 0],
        [8460, 'total', '', ...N([200, 0, 400, 20, 80, 40, 0], [2000, 0, 4000, 200, 800, 400, 0])],
      ]),
      8460,
    );
    const rows = log.minutes();
    expect(rows.map((r) => [r.k, r.span])).toEqual([
      ['away', 1200],
      ['total', 4800 - 1200],
      ['away', 600],
      ['total', 8460 - 4800 - 600],
    ]);
    // you, ants, bots, posts, flies, other
    expect(rows[0].removed).toEqual([0, 300, 0, 50, 0, 0]);
    expect(rows[1].removed).toEqual([100, 40, 0, 0, 0, 0]);
    expect(rows[2].removed).toEqual([0, 10, 20, 30, 40, 0]);
    expect(rows[2].mc).toEqual([0, 100, 200, 300, 400, 0]);
    expect(rows[3].removed).toEqual([100, 50, 0, 0, 0, 0]);
    addsUp(log);
    const csv = log.csv().trim().split('\n');
    const head = csv[0].split(',');
    const first = csv[2].split(',');
    expect(first[2]).toBe('away');
    expect(first[head.indexOf('span_s')]).toBe('20.0');
    expect(first[head.indexOf('ants_sprinkles_per_s')]).toBe('15.00');
    expect(first[head.indexOf('posts_sprinkles_per_s')]).toBe('2.50');
    expect(csv[3].split(',')[head.indexOf('ants_sprinkles_per_s')]).toBe((40 / 60).toFixed(2));
  });

  it('notes the Staff Party Fund opening and the shift\'s end, and their lines load', () => {
    const sim = newSim();
    const log = new RunLog();
    log.session(sim, new Date(0));
    log.event({ t: 'fundOpen' }, sim);
    log.event({ t: 'fundOpen' }, sim);
    log.event({ t: 'lastCall', left: 150_000 }, sim);
    log.event({ t: 'cleared' }, sim);
    log.event({ t: 'ending', review: 4 }, sim);
    expect(log.entries.slice(1).map((e) => [e.k, e.d, ...e.n])).toEqual([
      ['unlock', 'fund'],
      ['end', 'lastCall', 150_000],
      ['end', 'cleared'],
      ['end', 'ending', 4],
    ]);
    expect(RunLog.parse(log.toJSON(), 0).entries).toEqual(log.entries);
    const csv = log.csv().trim().split('\n');
    expect(csv[3].split(',').slice(2, 4)).toEqual(['end', 'lastCall']);
    expect(csv[3].split(',')[9]).toBe('150000');
  });

  it('keeps the groups of the totals in the Time Clock\'s rows, each group in exactly one', () => {
    const seen = new Array<number>(G_COUNT).fill(0);
    for (const w of LOG_WHO) for (const g of WHO_GROUPS[w]) seen[g]++;
    expect(seen).toEqual(new Array<number>(G_COUNT).fill(1));
    // every source belongs to a group the rows hold
    for (let src = 0; src < run.sim.s.removedBy.length; src++) expect(groupOf(src)).toBeLessThan(G_COUNT);
  });
});
