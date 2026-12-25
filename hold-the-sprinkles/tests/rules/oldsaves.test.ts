// Saves written by earlier builds themselves (tests/fixtures/saves: for format 1
// and every state schema from 2 to 11, the IndexedDB records and the export
// files the last build of each wrote, with its own code). Each opens in this
// build through the app layer as the title opens it (the single save of before
// the slots moved into slot 1, every slot's newest save, every exported file),
// and opens honestly: every check of restoreState passes, removed plus left is
// exactly the total, the tiles and the zones agree with the counter, the count
// is the one the old build reported, a save, load and save again gives the same
// bytes, and the reference player plays three minutes on it with nothing thrown
// and the counter never rising. What the content changes since asked of a save
// (levels paid back, perks put back, tickets found again in today's table) is
// checked against the old header itself.

import { describe, expect, it } from 'vitest';
import { RunLog } from '../../src/app/runlog.ts';
import { RecordMaker, fromFile, restore, type Restored } from '../../src/app/save.ts';
import { Slots, slotKey } from '../../src/app/slots.ts';
import { plainWhy } from '../../src/app/shift.ts';
import { CATALOG, findItem, levelCount } from '../../src/content/catalog.ts';
import { PERKS, perkIndex } from '../../src/content/perks.ts';
import { RETIRED_LEVELS, TICKETS_AT_4, TICKETS_REPLACED } from '../../src/content/retired.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { MemoryRecords } from '../../src/platform/storage.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { STATE_SCHEMA, TICKET_DONE, hashState, refreshDerived, step, type Sim } from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { SAVE_BUILDS, exportedFiles, savePoints, storedRecords, type SaveBuild } from '../fixtures/saves/index.ts';
import { assertConservation, assertHealthy, worldFor } from './helpers.ts';

const worlds = (seed: number) => worldFor(seed);

function slotsOf(b: SaveBuild): { slots: Slots; store: MemoryRecords } {
  const store = new MemoryRecords();
  for (const [k, v] of storedRecords(b.name)) store.data.set(k, v);
  return { slots: new Slots(store, new MemoryLocks(new Set())), store };
}

type Header = Record<string, unknown> & { levels?: Record<string, number>; perks?: string[]; starsBy?: number[]; money: number; fund?: number; bought?: number; schema: number };

/** The header as the old build wrote it. */
function oldHeader(r: Restored): Header {
  return (JSON.parse(r.record.header) as { sim: Header }).sim;
}

/** Every check a loaded save must pass in this build. */
async function opensHonestly(r: Restored, what: string): Promise<void> {
  const sim = r.sim;
  const s = sim.s;
  expect(s.schema, what).toBe(STATE_SCHEMA);
  assertConservation(sim);
  assertHealthy(sim);
  let removed = 0;
  for (const x of s.removedBy) removed += x;
  expect(removed + s.remaining, what).toBe(TOTAL_SPRINKLES);
  let tiles = 0;
  for (const n of s.tileRem) tiles += n;
  expect(tiles + s.lastAlive, `${what}: the tiles and the counter`).toBe(s.remaining);

  // a save, a load and a save again: the same bytes
  const log = RunLog.parse(r.log, s.tick).toJSON();
  const first = await new RecordMaker().make({ sim, extras: r.extras, log }, 1000);
  const back = await restore(first, worlds);
  expect(hashState(back.sim.s), what).toBe(hashState(s));
  const again = await new RecordMaker().make({ sim: back.sim, extras: back.extras, log }, 1000);
  expect(again.header, what).toBe(first.header);
  expect(again.sums, what).toEqual(first.sums);
  expect(again.sum, what).toBe(first.sum);
  for (let i = 0; i < first.regions.length; i++) expect(Buffer.compare(Buffer.from(again.regions[i]), Buffer.from(first.regions[i])), `${what}: region ${i}`).toBe(0);
  expect(Buffer.compare(Buffer.from(again.tileDone), Buffer.from(first.tileDone)), what).toBe(0);
}

/** The reference player plays on for `secs` of game time: nothing thrown, the counter never rising. */
function playsOn(sim: Sim, secs: number, what: string): void {
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, sim.s.seed);
  let prev = sim.s.remaining;
  for (let i = 0; i < secs * 60; i++) {
    step(sim, bot.tick());
    settleTick(sim, bot);
    if (sim.s.remaining > prev) throw new Error(`${what}: the counter rose from ${prev} to ${sim.s.remaining} at tick ${sim.s.tick}`);
    prev = sim.s.remaining;
  }
  assertConservation(sim);
  assertHealthy(sim);
}

/** What content changes since the save asked of it, checked against the old header. */
function broughtForward(r: Restored, b: SaveBuild, what: string): void {
  const h = oldHeader(r);
  const s = r.sim.s;
  if (h.format === 1) return;
  // catalog rows past their last level: kept at the last, the lost levels paid back at the schema's price
  let refund = 0;
  let lost = 0;
  for (const [id, n] of Object.entries(h.levels ?? {})) {
    const i = findItem(id);
    expect(i, `${what}: ${id}`).toBeGreaterThanOrEqual(0);
    const last = levelCount(CATALOG[i]);
    expect(s.levels[i], `${what}: ${id}`).toBe(Math.min(n, last));
    for (let k = last; k < n; k++) refund += RETIRED_LEVELS[b.schema][id][k - last] * 100_000;
    lost += Math.max(0, n - last);
  }
  // money and the fund together: what was in hand (or in the fund) plus what was paid back
  expect(s.money + s.fund, `${what}: money and fund`).toBe(h.money + (h.fund ?? 0) + refund);
  if (typeof h.bought === 'number') expect(s.bought, `${what}: purchases`).toBe(h.bought - lost);
  // perks: those kept were held; the stars held in them are no more than those earned; put back only if they had to be
  const held = h.perks ?? [];
  const now = PERKS.filter((_, i) => s.perks[i] === 1).map((p) => p.id);
  for (const id of now) expect(held, what).toContain(id);
  let earned = 0;
  for (const x of s.starsBy) earned += x;
  const cost = (ids: string[]): number => ids.reduce((a, id) => a + PERKS[perkIndex(id)].price, 0);
  expect(cost(now), what).toBeLessThanOrEqual(earned);
  if (now.length < held.length) expect(cost(held), `${what}: perks put back`).toBeGreaterThan(earned);
  // tickets of schema 4 found again by id: done stays done, open stays open
  if (b.schema === 4) {
    const state = h.ticketState as number[];
    TICKETS_AT_4.forEach((id, k) => {
      const j = TICKETS.findIndex((t) => t.id === (TICKETS_REPLACED[id] ?? id));
      expect(s.ticketState[j] === TICKET_DONE, `${what}: ticket ${id}`).toBe(state[k] === TICKET_DONE);
    });
  }
}

describe('saves written by earlier builds', () => {
  for (const b of SAVE_BUILDS) {
    it(`${b.name} (${b.commit}): every save it stored opens, honestly`, async () => {
      const { slots, store } = slotsOf(b);
      const points = savePoints(b.name);
      if (b.layout === 'legacy') {
        // the single save of before the slots moves into slot 1, its backup into the session backup
        const old = store.data.get('slot1') as { header: string };
        const backup = store.data.get('slot1.backup') as { header: string } | undefined;
        expect(await slots.migrateLegacy()).toBe(true);
        expect(store.data.has('slot1') || store.data.has('slot1.backup')).toBe(false);
        expect((store.data.get(slotKey(1, 'a')) as { header: string }).header).toBe(old.header);
        if (backup) expect((store.data.get(slotKey(1, 'session')) as { header: string }).header).toBe(backup.header);
        expect(await slots.migrateLegacy()).toBe(false);
      }
      const cards = await slots.cards();
      const used = cards.filter((c) => c.state.t !== 'empty');
      expect(used.length).toBe(b.layout === 'legacy' ? 1 : points.length);
      for (const c of used) {
        const what = `${b.name} slot ${c.slot}`;
        expect(c.state.t, what).toBe('ok');
        expect(await slots.claim(c.slot)).toBe(true);
        const res = await slots.load(c.slot, worlds);
        if (res.t !== 'ok') throw new Error(`${what}: ${res.t} ${'why' in res ? res.why : ''}`);
        // the counter is the one the old build reported at its newest save there
        const pt = b.layout === 'legacy' ? points[points.length - 1] : points.find((p) => p.slot === c.slot)!;
        expect(res.restored.sim.s.remaining, what).toBe(pt.remaining);
        expect(res.restored.sim.s.tick, what).toBe(pt.tick);
        if (c.state.t === 'ok') expect(c.state.info.remaining, what).toBe(pt.remaining);
        await opensHonestly(res.restored, what);
        broughtForward(res.restored, b, what);
        playsOn(res.restored.sim, 180, what);
        await slots.release(c.slot);
      }
    });

    if (b.layout === 'slots') {
      it(`${b.name} (${b.commit}): every save it exported opens, honestly`, async () => {
        const points = savePoints(b.name);
        const files = exportedFiles(b.name);
        expect(files.map((f) => f.point).sort()).toEqual(points.map((p) => p.name!).sort());
        for (const f of files) {
          const what = `${b.name} ${f.point}.file.json`;
          const r = await restore(fromFile(f.text), worlds);
          expect(r.sim.s.remaining, what).toBe(points.find((p) => p.name === f.point)!.remaining);
          await opensHonestly(r, what);
          broughtForward(r, b, what);
        }
      });
    }
  }

  it('one after the bell from every schema that had the bell (5 to 10) opens after the bell', async () => {
    for (const b of SAVE_BUILDS.filter((x) => x.schema >= 5)) {
      const f = exportedFiles(b.name).find((x) => x.point === 'bell')!;
      const r = await restore(fromFile(f.text), worlds);
      expect(r.sim.s.endTick, b.name).toBeGreaterThan(0);
      expect(r.sim.s.remaining, b.name).toBe(0);
      expect(r.sim.s.review, b.name).toBeGreaterThan(0);
    }
  });
});

describe('an older save this build cannot bring forward', () => {
  it('is refused in plain words, as older and not as damaged, and its backups and copies are kept', async () => {
    // a real schema 3 save whose newest save is turned into one past more busbot levels than any build sold
    // (a hand-made change, resealed: no build wrote this, and none could have)
    const b = SAVE_BUILDS.find((x) => x.name === 'schema3')!;
    const { slots, store } = slotsOf(b);
    const meta = store.data.get(slotKey(3, 'meta')) as { main: 'a' | 'b' };
    const key = slotKey(3, meta.main);
    const rec = store.data.get(key) as Parameters<typeof restore>[0];
    const env = JSON.parse(rec.header) as { sim: { levels: Record<string, number> } };
    env.sim.levels['crew.botSpeed'] = 9;
    const { seal } = await import('../../src/app/save.ts');
    store.data.set(key, seal({ ...rec, header: JSON.stringify(env) }));
    const before = new Map([...store.data].map(([k, v]) => [k, JSON.stringify(v, (_k, x: unknown) => (x instanceof Uint8Array ? Buffer.from(x).toString('base64') : x))]));
    expect(await slots.claim(3)).toBe(true);
    const res = await slots.load(3, worlds);
    expect(res.t).toBe('damaged');
    if (res.t !== 'damaged') return;
    expect(res.why).toMatch(/^older /);
    expect(plainWhy(res.why)).toBe('why.older');
    // the slot's backups are of the same build and open
    expect(res.backup).not.toBeNull();
    // nothing in storage changed by trying
    for (const [k, v] of store.data) expect(JSON.stringify(v, (_k, x: unknown) => (x instanceof Uint8Array ? Buffer.from(x).toString('base64') : x)), k).toBe(before.get(k));
  });
});
