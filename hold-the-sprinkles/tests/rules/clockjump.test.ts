// A wall clock that jumped a year either way (docs/SPEC.md, "Time away": away
// progress "treats a clock that went backwards or jumped by days as zero or as
// the cap"; "Known ways this kind of build goes wrong": "Away progress that
// trusts a clock that has jumped backwards or forwards by a year"). Outside the
// rules the page reads the wall clock when the page is hidden and shown again,
// when a shift is continued, when a save is stamped (and an import), and for
// the run log's session line; here each of those meets a clock moved a year
// ahead and a year back. An absence over a clock set back is none, one over a
// clock set ahead is the cap, and the shift clock gains no more than the cap;
// Continue opens the shift played last even when a save made after the clock
// went back carries an older stamp than another slot's; a slot's copies keep
// their order; saves made before orders existed still load; the time card
// prints nothing absurd. The same through the real page and the browser's fake
// clock: tests/e2e/away.spec.ts.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { RunLog } from '../../src/app/runlog.ts';
import { fromFile, type SaveInput, type SaveRecord } from '../../src/app/save.ts';
import { awayFrom, continueSlotOf } from '../../src/app/shift.ts';
import { MAX_STAMP, SaveOrder, Slots, newerFirst, orderOf, slotKey, type Card, type CardInfo, type SlotMeta } from '../../src/app/slots.ts';
import { fmtWhen, setLocale } from '../../src/i18n/index.ts';
import { AwayWatch, MAX_ABSENCE_TICKS, absenceTicks } from '../../src/platform/away.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { MemoryRecords } from '../../src/platform/storage.ts';
import { applyCommand, awayCapTicks, hashState, refreshDerived, type Sim } from '../../src/sim/index.ts';
import { heldToADay } from '../../src/ui/away.ts';
import { eventsOf, goodSpot, newSim, own, run, worldFor } from './helpers.ts';

/** Ticks in a minute. */
const MIN = 3600;
const YEAR_MS = 365 * 24 * 3600 * 1000;
/** When the tests' first saves are made, the clock right: noon, so the date is the same in any time zone. */
const T = Date.UTC(2026, 11, 10, 12);

const worlds = (seed: number) => worldFor(seed);

/** The wall clock as Date.now() reads it, set by the test. */
function wallClock(start: number): { set(ms: number): void } {
  let now = start;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  return {
    set(ms: number) {
      now = ms;
    },
  };
}

function slots(store: MemoryRecords): Slots {
  return new Slots(store, new MemoryLocks(new Set()));
}

function input(sim: Sim, yaw = 1.25): () => SaveInput {
  return () => ({ sim, extras: { yaw, pitch: -0.5 }, log: '[]' });
}

/** A shift some ticks in (the player stands still: only the shift clock moves). */
function shift(ticks: number): Sim {
  const sim = newSim();
  run(sim, ticks);
  sim.ev.length = 0;
  return sim;
}

/** Save a new shift in an empty slot, through the slots as the title would. */
async function saveNew(sl: Slots, slot: number, sim: Sim): Promise<void> {
  expect(await sl.claim(slot)).toBe(true);
  expect(await sl.fresh(slot).save(input(sim))).toBe(true);
  await sl.release(slot);
}

/** Open a saved slot, play on a little and save it, as a later page would. */
async function playOn(sl: Slots, slot: number, ticks: number): Promise<Sim> {
  expect(await sl.claim(slot)).toBe(true);
  const res = await sl.load(slot, worlds);
  if (res.t !== 'ok') throw new Error(`slot ${slot} did not open: ${res.t}`);
  const sim = res.restored.sim;
  refreshDerived(sim);
  run(sim, ticks);
  sim.ev.length = 0;
  expect(await res.writer.save(input(sim))).toBe(true);
  await sl.release(slot);
  return sim;
}

function info(cards: Card[], slot: number): CardInfo {
  const st = cards[slot - 1].state;
  if (st.t !== 'ok') throw new Error(`slot ${slot} is ${st.t}`);
  return st.info;
}

/** A colony at work near the Pass (tests/rules/away.test.ts). */
function antGame(): Sim {
  const sim = newSim();
  own(sim, { 'crew.ants': 1 });
  expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
  sim.ev.length = 0;
  return sim;
}

afterEach(() => {
  vi.restoreAllMocks();
  setLocale('en');
});

describe('a wall clock that jumped a year either way', () => {
  it('an absence over a clock set back a year is none; over one set a year ahead it is the cap, and the shift clock gains no more', () => {
    // the page hidden and shown again, the clock moved meanwhile
    let now = T;
    const watch = new AwayWatch(() => now);
    watch.leave();
    now = T + YEAR_MS;
    expect(watch.back()).toBe(MAX_ABSENCE_TICKS);
    watch.leave();
    now = T;
    expect(watch.back()).toBe(0);
    // once the clock went back, the next absence is measured from its own readings
    watch.leave();
    now = T + 10 * 60_000;
    expect(watch.back()).toBe(10 * MIN);
    expect(watch.back()).toBe(0);

    // the rules credit an absence held to a day as the cap: the crew work 30 minutes, the shift clock gains 30
    // (zone 2 certified too, so that the colony has work for longer than that)
    const sim = antGame();
    own(sim, { 'crew.ants': 1, 'paper.cert': 1 });
    const tick0 = sim.s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: absenceTicks(T, T + YEAR_MS) })).toBe(true);
    const r = eventsOf(sim, 'away')[0];
    expect(r).toMatchObject({ asked: MAX_ABSENCE_TICKS, ticks: 30 * MIN, end: 'cap' });
    expect(awayCapTicks(sim)).toBe(30 * MIN);
    expect(heldToADay(r)).toBe(true);
    expect(sim.s.tick - tick0).toBe(30 * MIN);
    expect(sim.s.awayTicks).toBe(30 * MIN);
    // the night-shift perk's doubled cap holds a year as well
    sim.ev.length = 0;
    sim.d.awayMinutes = 60;
    const tick1 = sim.s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: absenceTicks(T - YEAR_MS, T) })).toBe(true);
    expect(sim.s.tick - tick1).toBeGreaterThan(0);
    expect(sim.s.tick - tick1).toBeLessThanOrEqual(60 * MIN);
    // over a clock set back the page sends nothing; a command of no time would be refused and change nothing
    sim.ev.length = 0;
    const h = hashState(sim.s);
    expect(absenceTicks(T, T - YEAR_MS)).toBe(0);
    expect(applyCommand(sim, { t: 'away', ticks: absenceTicks(T, T - YEAR_MS) })).toBe(false);
    expect(eventsOf(sim, 'away')).toEqual([]);
    expect(hashState(sim.s)).toBe(h);
  });

  it('hands out save orders that follow the clock forward and never go back with it', () => {
    const o = new SaveOrder();
    expect(o.next(T)).toBe(T);
    expect(o.next(T + 5_000)).toBe(T + 5_000);
    // the clock set back a year: the next saves still come after the last
    expect(o.next(T - YEAR_MS)).toBe(T + 5_001);
    expect(o.next(T - YEAR_MS + 60_000)).toBe(T + 5_002);
    // set right again: the clock leads once more
    expect(o.next(T + 60_000)).toBe(T + 60_000);
    // a year ahead, then right again: the orders stay ahead, one at a time
    expect(o.next(T + YEAR_MS)).toBe(T + YEAR_MS);
    expect(o.next(T + 120_000)).toBe(T + YEAR_MS + 1);
    // a reading that is no time still gives the next order
    expect(o.next(Number.NaN)).toBe(T + YEAR_MS + 2);
    expect(o.latest).toBe(T + YEAR_MS + 2);

    // orders read from storage: the next one goes above the highest; what is no order is ignored
    const p = new SaveOrder();
    for (const x of [Number.NaN, Number.POSITIVE_INFINITY, -5, MAX_STAMP * 2]) p.see(x);
    expect(p.latest).toBe(0);
    p.see(T + YEAR_MS);
    p.see(T);
    expect(p.next(T + 1_000)).toBe(T + YEAR_MS + 1);

    // a save made before orders existed is placed by its stamp; nonsense counts as the start of time
    expect(orderOf({ savedAt: T })).toBe(T);
    expect(orderOf({ savedAt: T, order: T + 7 })).toBe(T + 7);
    expect(orderOf({ savedAt: T, order: Number.NaN })).toBe(T);
    expect(orderOf({ savedAt: Number.NaN })).toBe(0);
    expect(orderOf({ savedAt: 1e300, order: 'x' })).toBe(0);
  });

  it("orders a slot's copies by time played, then by order, never by the stamp", () => {
    const copy = (tick: number, savedAt: number, order?: number): Pick<SaveRecord, 'tick' | 'savedAt' | 'order'> => ({ tick, savedAt, order });
    // the later of two copies at the same tick was stamped after the clock went back a year
    const first = copy(5000, T, T);
    const second = copy(5000, T - YEAR_MS, T + 1);
    expect([first, second].sort(newerFirst)[0]).toBe(second);
    expect([second, first].sort(newerFirst)[0]).toBe(second);
    // more time played comes first, whatever the stamps say
    const further = copy(6000, T - YEAR_MS, T - YEAR_MS);
    expect([first, further].sort(newerFirst)[0]).toBe(further);
    // copies made before orders existed are placed by their stamps, as they always were
    const old = [copy(5000, T), copy(5000, T + 1)];
    expect(old.sort(newerFirst)[0].savedAt).toBe(T + 1);
  });

  it("Continue opens the shift played last, though it was saved after the clock went back and its stamp is older than another slot's", async () => {
    const store = new MemoryRecords();
    const clock = wallClock(T);
    // one page: slot 1 saved, then slot 2 ten minutes later
    let sl = slots(store);
    await sl.cards();
    await saveNew(sl, 1, shift(200));
    clock.set(T + 10 * 60_000);
    await saveNew(sl, 2, shift(100));
    expect(continueSlotOf(await sl.cards())).toBe(2);

    // the clock is set back a year; the next page opens slot 1 from its card and plays on
    clock.set(T - YEAR_MS);
    sl = slots(store);
    expect(continueSlotOf(await sl.cards())).toBe(2);
    await playOn(sl, 1, 120);
    let cards = await sl.cards();
    expect(info(cards, 1).savedAt).toBe(T - YEAR_MS);
    expect(info(cards, 1).savedAt).toBeLessThan(info(cards, 2).savedAt);
    expect(continueSlotOf(cards)).toBe(1);
    // the order is stored: a page opened later, still a year back, knows it too
    sl = slots(store);
    expect(continueSlotOf(await sl.cards())).toBe(1);

    // set right again, a year ahead of slot 1's stamp: slot 2 played on is the one to continue
    clock.set(T + 20 * 60_000);
    await playOn(sl, 2, 60);
    expect(continueSlotOf(await sl.cards())).toBe(2);

    // a year ahead for a save in slot 1, then right again for one in slot 2: slot 2 is still the last
    clock.set(T + YEAR_MS);
    await playOn(sl, 1, 60);
    expect(continueSlotOf(await sl.cards())).toBe(1);
    clock.set(T + 30 * 60_000);
    sl = slots(store);
    await sl.cards();
    await playOn(sl, 2, 60);
    cards = await sl.cards();
    expect(info(cards, 2).savedAt).toBeLessThan(info(cards, 1).savedAt);
    expect(continueSlotOf(cards)).toBe(2);

    // an import is the shift Continue opens next, whatever the clock says
    clock.set(T - YEAR_MS);
    const file = await sl.exportFile(1);
    expect(file).not.toBeNull();
    await sl.claim(3);
    await sl.importInto(3, fromFile(file!.text), worlds);
    await sl.release(3);
    expect(continueSlotOf(await sl.cards())).toBe(3);
  });

  it("keeps a slot's copies in order when the clock went back between two saves at the same tick, even with its index lost", async () => {
    const store = new MemoryRecords();
    const clock = wallClock(T);
    const sl = slots(store);
    await sl.claim(1);
    const sim = shift(300);
    const w = sl.fresh(1);
    expect(await w.save(input(sim, 0.5))).toBe(true);
    // the world stood still (a break), the camera turned, and the clock was set back a year
    clock.set(T - YEAR_MS);
    expect(await w.save(input(sim, 2.5))).toBe(true);
    const meta = store.data.get(slotKey(1, 'meta')) as SlotMeta;
    const newest = store.data.get(slotKey(1, meta.main)) as SaveRecord;
    expect(newest.savedAt).toBe(T - YEAR_MS);
    expect(newest.header).toContain('"yaw":2.5');
    // the index is lost: the slot is read from its copies, newest first
    store.data.delete(slotKey(1, 'meta'));
    const card = await sl.card(1);
    expect(card.state.t).toBe('damaged');
    if (card.state.t !== 'damaged') return;
    expect(card.state.info?.savedAt).toBe(T - YEAR_MS);
    const res = await sl.load(1, worlds);
    expect(res.t).toBe('damaged');
    if (res.t !== 'damaged') return;
    // the copy offered is the one saved last, not the one with the latest stamp
    expect(res.backup?.part).toBe(meta.main);
    expect(res.backup?.savedAt).toBe(T - YEAR_MS);
  });

  it('saves made before orders existed still load, Continue places them by their stamps, and the next save comes after them', async () => {
    const store = new MemoryRecords();
    const clock = wallClock(T + 60_000);
    let sl = slots(store);
    const one = shift(100);
    await saveNew(sl, 1, one);
    clock.set(T);
    const two = shift(200);
    await saveNew(sl, 2, two);
    // as a version of the game without orders wrote them: none in the records, none on the cards
    for (const [key, v] of store.data) {
      if (key.endsWith('/meta')) delete (v as SlotMeta).card.order;
      else delete (v as SaveRecord).order;
    }
    expect([...store.data.values()].filter((v) => 'order' in (v as object) || 'order' in ((v as SlotMeta).card ?? {}))).toEqual([]);

    // a later page, the clock a year back by then: both slots whole, Continue by their stamps
    clock.set(T - YEAR_MS);
    sl = slots(store);
    const cards = await sl.cards();
    expect(cards.map((c) => c.state.t)).toEqual(['ok', 'ok', 'empty']);
    expect(orderOf(info(cards, 1))).toBe(T + 60_000);
    expect(continueSlotOf(cards)).toBe(1);
    // slot 2 opens as it was saved, and its next save comes after both, though the clock says a year earlier
    await sl.claim(2);
    const res = await sl.load(2, worlds);
    expect(res.t).toBe('ok');
    if (res.t !== 'ok') return;
    refreshDerived(res.restored.sim);
    expect(hashState(res.restored.sim.s)).toBe(hashState(two.s));
    expect(await res.writer.save(input(res.restored.sim))).toBe(true);
    await sl.release(2);
    const after = await sl.cards();
    expect(after[1].state.t === 'ok' && after[1].state.info.order).toBe(T + 60_001);
    expect(continueSlotOf(after)).toBe(2);
  });

  it('the time card prints a stamp as it was made, later than now or not, and nothing for one that is no time', () => {
    for (const loc of ['en', 'tr'] as const) {
      setLocale(loc);
      expect(fmtWhen(T)).toContain('2026');
      expect(fmtWhen(T + YEAR_MS)).toContain('2027');
      expect(fmtWhen(T - YEAR_MS)).toContain('2025');
      // a stamp past the last moment a date can hold used to throw here, and the title could not be drawn
      for (const x of [0, -YEAR_MS, Number.NaN, Number.POSITIVE_INFINITY, MAX_STAMP + 1, 1e300]) expect(fmtWhen(x), String(x)).toBe('');
    }
    // the stamp a Continue measures time away from: none for a backup or for a stamp that is no time
    expect(awayFrom(T, false)).toBe(T);
    expect(awayFrom(T - YEAR_MS, false)).toBe(T - YEAR_MS);
    expect(awayFrom(T, true)).toBeNull();
    for (const x of [0, -1, Number.NaN, 1e300]) expect(awayFrom(x, false), String(x)).toBeNull();
  });

  it("the run log's session lines carry the clock's date as read, and its times stay the shift clock's", () => {
    const sim = shift(600);
    const log = new RunLog();
    log.session(sim, new Date(T));
    run(sim, 3 * 3600 + 5);
    log.frame(sim);
    // a later session on a clock set back a year
    log.session(sim, new Date(T - YEAR_MS));
    expect(log.entries.map((e) => [e.k, e.t])).toEqual([
      ['session', 600],
      ['total', sim.s.tick],
      ['session', sim.s.tick],
    ]);
    expect(log.entries[2].d.startsWith('2025-12-10')).toBe(true);
    const csv = log.csv().trim().split('\n').slice(1);
    // seconds and shift time from the shift clock, in order; nothing negative
    const secs = csv.map((row) => Number(row.split(',')[0]));
    expect(secs).toEqual([10, Math.floor(sim.s.tick / 60), Math.floor(sim.s.tick / 60)]);
    expect(csv.join('\n')).not.toMatch(/,-|NaN|Infinity/);
  });
});
