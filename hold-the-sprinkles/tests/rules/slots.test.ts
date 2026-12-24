// Save slots: checksums, the three backups and their ages, damage detected and
// a good backup offered, the damaged save kept, one slot per tab, a full disk,
// save files, and the move from the single-slot layout. Storage is the
// in-memory record store with the same interface as IndexedDB.

import { describe, expect, it } from 'vitest';
import { RunLog } from '../../src/app/runlog.ts';
import { RecordMaker, damage, envelopeOf, fromFile, pristineParts, restore, seal, toFile, type SaveInput, type SaveRecord } from '../../src/app/save.ts';
import { SLOTS, Slots, TEN_MINUTES, planBackups, slotKey, type SlotMeta } from '../../src/app/slots.ts';
import { fromBase64, toBase64 } from '../../src/platform/base64.ts';
import { crc32, crc32Text } from '../../src/platform/crc32.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { DEFAULT_SETTINGS } from '../../src/platform/settings.ts';
import { MemoryRecords } from '../../src/platform/storage.ts';
import { SaveError, hashState, neutralInput, refreshDerived, step, type Sim } from '../../src/sim/index.ts';
import { REGIONS } from '../../src/sim/serialize.ts';
import { aimAtNearest, newSim, worldFor } from './helpers.ts';

const worlds = (seed: number) => worldFor(seed);

function play(sim: Sim, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    if (i % 200 < 30) inp.mf = 1;
    step(sim, inp);
    sim.ev.length = 0;
  }
}

function input(sim: Sim, log = new RunLog()): () => SaveInput {
  return () => ({ sim, extras: { yaw: 1.25, pitch: -0.5, ui: { seenLocker: true, visited: ['tweezers'] } }, log: log.toJSON() });
}

/** Flip one byte of a stored region blob (what a bad sector or a bug might do). */
function spoil(store: MemoryRecords, key: string): void {
  const rec = store.data.get(key) as SaveRecord;
  const blob = rec.regions[3].slice();
  blob[Math.floor(blob.length / 2)] ^= 0x5a;
  rec.regions[3] = blob;
}

function slots(store = new MemoryRecords(), tabs = new Set<string>()): Slots {
  return new Slots(store, new MemoryLocks(tabs));
}

describe('checksums and files', () => {
  it('computes the standard CRC-32 and base64', () => {
    expect(crc32Text('123456789')).toBe(0xcbf43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
    for (const n of [0, 1, 2, 3, 4, 5, 255, 256, 1000]) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
      const text = toBase64(b);
      expect(text).toBe(Buffer.from(b).toString('base64'));
      expect(Array.from(fromBase64(text))).toEqual(Array.from(b));
    }
    expect(() => fromBase64('abc')).toThrow();
    expect(() => fromBase64('ab!d')).toThrow();
  });

  it('seals a record so that any changed part is caught', async () => {
    const sim = newSim();
    play(sim, 300);
    const rec = await new RecordMaker().make(input(sim)(), 1000);
    expect(damage(rec)).toBeNull();
    const parts: [string, (r: SaveRecord) => void][] = [
      ['a region', (r) => (r.regions[5] = Uint8Array.from([...r.regions[5], 0]))],
      ['the tile flags', (r) => (r.tileDone = r.tileDone.slice(1))],
      ['the header', (r) => (r.header = r.header.replace('"money":', '"money": '))],
      ['the log', (r) => (r.log = '[]x')],
      ['a part sum', (r) => (r.sums = [...r.sums.slice(0, -1), r.sums[r.sums.length - 1] ^ 1])],
      ['the flag', (r) => (r.deflated = !r.deflated)],
    ];
    for (const [what, change] of parts) {
      const copy: SaveRecord = { ...rec, regions: rec.regions.slice(), sums: rec.sums.slice() };
      change(copy);
      expect(damage(copy), what).not.toBeNull();
    }
    expect(damage(null)).toBe('missing');
    expect(damage({ ...rec, regions: rec.regions.slice(1) })).toBe('parts');
  });

  it('encodes again only the regions whose cells changed since the last save', async () => {
    const sim = newSim();
    play(sim, 300);
    const maker = new RecordMaker();
    const first = await maker.make(input(sim)(), 1000);
    expect(maker.lastEncoded).toBe(REGIONS);
    const same = await maker.make(input(sim)(), 2000);
    expect(maker.lastEncoded).toBe(0);
    for (let r = 0; r < REGIONS; r++) expect(same.regions[r]).toBe(first.regions[r]);
    play(sim, 240);
    const dirty = new Set<number>();
    for (let r = 0; r < REGIONS; r++) if (sim.saveDirty[r]) dirty.add(r);
    expect(dirty.size).toBeGreaterThan(0);
    expect(dirty.size).toBeLessThan(REGIONS / 4);
    const later = await maker.make(input(sim)(), 3000);
    expect(maker.lastEncoded).toBe(dirty.size);
    for (let r = 0; r < REGIONS; r++) {
      if (dirty.has(r)) expect(later.regions[r]).not.toBe(first.regions[r]);
      else expect(later.regions[r]).toBe(first.regions[r]);
    }
    const back = await restore(later, worlds);
    refreshDerived(back.sim);
    expect(hashState(back.sim.s)).toBe(hashState(sim.s));
  });

  it("starts a new shift's first save from the untouched world's parts, made beforehand", async () => {
    const sim = newSim();
    const pristine = await pristineParts(sim.world);
    expect(pristine.regions).toHaveLength(REGIONS);
    const plain = await new RecordMaker().make(input(newSim()), 1000);
    const maker = new RecordMaker();
    maker.pristine = pristine;
    const first = await maker.make(input(sim), 1000);
    expect(maker.lastEncoded).toBe(0);
    expect(first.sums).toEqual(plain.sums);
    expect(first.sum).toBe(plain.sum);
    // play on: only what changed is encoded, and the parts are not used once anything is gone
    play(sim, 300);
    const later = await maker.make(input(sim), 2000);
    expect(maker.lastEncoded).toBeGreaterThan(0);
    expect(maker.lastEncoded).toBeLessThan(REGIONS);
    const back = await restore(later, worlds);
    refreshDerived(back.sim);
    expect(hashState(back.sim.s)).toBe(hashState(sim.s));
    // another seed's parts are never used
    const other = new RecordMaker();
    other.pristine = { ...pristine, seed: pristine.seed + 1 };
    await other.make(input(newSim()), 1000);
    expect(other.lastEncoded).toBe(REGIONS);
  });

  it('captures the game at once and finishes the record while play goes on', async () => {
    const sim = newSim();
    play(sim, 300);
    const atCapture = hashState(sim.s);
    const maker = new RecordMaker();
    const making = maker.make(input(sim), 1000);
    play(sim, 240);
    const rec = await making;
    expect(maker.lastEncoded).toBe(REGIONS);
    expect(maker.lastBlockMs).toBeGreaterThan(0);
    const back = await restore(rec, worlds);
    refreshDerived(back.sim);
    expect(hashState(back.sim.s)).toBe(atCapture);
    // what changed meanwhile goes into the next save
    const next = await maker.make(input(sim), 2000);
    expect(maker.lastEncoded).toBeGreaterThan(0);
    const again = await restore(next, worlds);
    refreshDerived(again.sim);
    expect(hashState(again.sim.s)).toBe(hashState(sim.s));
  });

  it('writes a save file and reads it back to the same game; refuses a changed or foreign file', async () => {
    const sim = newSim();
    play(sim, 60 * 8);
    const rec = await new RecordMaker().make(input(sim)(), 1234);
    const text = toFile(rec);
    // settings stay on the machine: a save carries no graphics, controls or language
    for (const key of Object.keys(DEFAULT_SETTINGS)) expect(text, key).not.toContain(`"${key}"`);
    const back = fromFile(text);
    expect(damage(back)).toBeNull();
    const restored = await restore(back, worlds);
    refreshDerived(restored.sim);
    expect(hashState(restored.sim.s)).toBe(hashState(sim.s));
    expect(restored.extras.yaw).toBe(1.25);
    expect(restored.extras.ui).toEqual({ seenLocker: true, visited: ['tweezers'] });

    const f = JSON.parse(text) as { regions: string[]; game: string };
    const i = f.regions.findIndex((r) => r.length > 8);
    const r = f.regions[i];
    f.regions[i] = (r[0] === 'A' ? 'B' : 'A') + r.slice(1);
    const refused = (t: string, reason: string): void => {
      let err: unknown = null;
      try {
        fromFile(t);
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(SaveError);
      expect((err as SaveError).reason).toBe(reason);
    };
    refused(JSON.stringify(f), 'damaged');
    refused('not json at all', 'file');
    refused(JSON.stringify({ ...JSON.parse(text), game: 'another-game' }), 'file');
    refused(JSON.stringify({ ...JSON.parse(text), file: 99 }), 'file');
  });
});

describe('backups', () => {
  it('plans the session, stage and ten-minute copies', () => {
    expect(planBackups({ stageTick: null, sessionDone: false }, null)).toEqual({ session: 'new', stage: false, ten: false });
    expect(planBackups({ stageTick: null, sessionDone: true }, 1800)).toEqual({ session: null, stage: true, ten: false });
    expect(planBackups({ stageTick: 1800, sessionDone: true }, 1800 + TEN_MINUTES - 1)).toEqual({ session: null, stage: false, ten: false });
    expect(planBackups({ stageTick: 1800, sessionDone: true }, 1800 + TEN_MINUTES)).toEqual({ session: null, stage: true, ten: true });
    expect(planBackups({ stageTick: 9000, sessionDone: false }, 5000)).toEqual({ session: 'main', stage: true, ten: false });
  });

  it('keeps the previous save, one ten to twenty minutes older, and the session start, over 50 minutes of autosaves', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    expect(await sl.claim(1)).toBe(true);
    const sim = newSim();
    const w = sl.fresh(1);
    const every = 30 * 60;
    let firstTick = -1;
    for (let n = 0; n < 100; n++) {
      sim.s.tick += every;
      expect(await w.save(input(sim))).toBe(true);
      if (firstTick < 0) firstTick = sim.s.tick;
      const meta = store.data.get(slotKey(1, 'meta')) as SlotMeta;
      const main = store.data.get(slotKey(1, meta.main)) as SaveRecord;
      expect(main.tick).toBe(sim.s.tick);
      expect(meta.card.tick).toBe(sim.s.tick);
      if (n > 0) {
        const prev = store.data.get(slotKey(1, meta.main === 'a' ? 'b' : 'a')) as SaveRecord;
        expect(prev.tick).toBe(sim.s.tick - every);
      }
      // the session backup is the shift as this session found it: here, its first save
      expect((store.data.get(slotKey(1, 'session')) as SaveRecord).tick).toBe(firstTick);
      const ten = store.data.get(slotKey(1, 'ten')) as SaveRecord | undefined;
      if (sim.s.tick - firstTick >= 2 * TEN_MINUTES + every) {
        expect(ten, `a ten-minute backup by ${sim.s.tick / 3600} min`).toBeDefined();
      }
      if (ten) {
        const age = sim.s.tick - ten.tick;
        expect(age).toBeGreaterThanOrEqual(TEN_MINUTES);
        expect(age).toBeLessThanOrEqual(2 * TEN_MINUTES + every);
        expect(meta.tenTick).toBe(ten.tick);
        expect(damage(ten)).toBeNull();
      }
    }
  });

  it('copies the save a later session started from into the session backup', async () => {
    const store = new MemoryRecords();
    const a = slots(store);
    await a.claim(1);
    const sim = newSim();
    play(sim, 120);
    const w = a.fresh(1);
    for (let k = 0; k < 3; k++) {
      sim.s.tick += 1800;
      await w.save(input(sim));
    }
    const startTick = sim.s.tick;
    await a.release(1);
    // a new page load opens the slot again
    const b = slots(store);
    await b.claim(1);
    const res = await b.load(1, worlds);
    expect(res.t).toBe('ok');
    if (res.t !== 'ok') return;
    const s2 = res.restored.sim;
    refreshDerived(s2);
    expect(hashState(s2.s)).toBe(hashState(sim.s));
    s2.s.tick += 1800;
    await res.writer.save(input(s2));
    expect((store.data.get(slotKey(1, 'session')) as SaveRecord).tick).toBe(startTick);
    // and only once per session
    s2.s.tick += 1800;
    await res.writer.save(input(s2));
    expect((store.data.get(slotKey(1, 'session')) as SaveRecord).tick).toBe(startTick);
  });
});

describe('slots', () => {
  it('shows three time cards, empty until a shift is saved', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    const cards = await sl.cards();
    expect(cards).toHaveLength(SLOTS);
    expect(cards.every((c) => c.state.t === 'empty' && !c.busy)).toBe(true);
    await sl.claim(2);
    const sim = newSim();
    play(sim, 400);
    await sl.fresh(2).save(input(sim));
    const c2 = await sl.card(2);
    expect(c2.state.t).toBe('ok');
    if (c2.state.t !== 'ok') return;
    expect(c2.state.info.tick).toBe(sim.s.tick);
    expect(c2.state.info.remaining).toBe(sim.s.remaining);
    expect(c2.state.info.money).toBe(sim.s.money);
    expect(c2.state.info.zones).toBe(1);
    await sl.clear(2);
    expect((await sl.card(2)).state.t).toBe('empty');
    expect(store.data.size).toBe(0);
  });

  it('detects a damaged save, offers the newest good backup, keeps the damaged one, and carries on', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 300);
    const w = sl.fresh(1);
    await w.save(input(sim));
    play(sim, 300);
    const prevHash = hashState(sim.s);
    const prevTick = sim.s.tick;
    await w.save(input(sim));
    play(sim, 300);
    await w.save(input(sim));
    const meta = store.data.get(slotKey(1, 'meta')) as SlotMeta;
    spoil(store, slotKey(1, meta.main));

    const card = await sl.card(1);
    expect(card.state).toMatchObject({ t: 'damaged', why: 'checksum' });
    const res = await sl.load(1, worlds);
    expect(res.t).toBe('damaged');
    if (res.t !== 'damaged') return;
    expect(res.backup?.tick).toBe(prevTick);
    const rec = await sl.recover(1, res.backup!.part, worlds);
    refreshDerived(rec.restored.sim);
    expect(hashState(rec.restored.sim.s)).toBe(prevHash);
    // the damaged save is kept aside, and can be exported as it is
    expect(damage(store.data.get(slotKey(1, 'damaged')))).toBe('checksum');
    expect((await sl.card(1)).hasDamaged).toBe(true);
    const dump = await sl.exportDamaged(1);
    expect(dump).toContain('damaged-save');
    // the slot is whole again and keeps saving
    expect((await sl.card(1)).state.t).toBe('ok');
    play(rec.restored.sim, 120);
    expect(await rec.writer.save(input(rec.restored.sim))).toBe(true);
    const again = await sl.load(1, worlds);
    expect(again.t).toBe('ok');
  });

  it('treats a save whose sums match but whose numbers do not add up as damaged too', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 300);
    const w = sl.fresh(1);
    await w.save(input(sim));
    play(sim, 200);
    await w.save(input(sim));
    const meta = store.data.get(slotKey(1, 'meta')) as SlotMeta;
    const key = slotKey(1, meta.main);
    const good = store.data.get(key) as SaveRecord;
    const env = envelopeOf(good);
    env.sim.remaining += 1; // one sprinkle quietly put back: the mask disagrees
    store.data.set(key, seal({ ...good, header: JSON.stringify(env) }));
    expect((await sl.card(1)).state.t).toBe('ok'); // the card only checks the sums
    const res = await sl.load(1, worlds);
    expect(res).toMatchObject({ t: 'damaged', why: expect.stringContaining('counter') });
    if (res.t === 'damaged') expect(res.backup).not.toBeNull();
  });

  it('says so plainly when no backup is good either, and never deletes anything on its own', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 200);
    const w = sl.fresh(1);
    await w.save(input(sim));
    await w.save(input(sim));
    for (const k of store.data.keys()) if (!k.endsWith('meta')) spoil(store, k);
    const before = [...store.data.keys()].sort();
    const res = await sl.load(1, worlds);
    expect(res).toMatchObject({ t: 'damaged', backup: null });
    expect([...store.data.keys()].sort()).toEqual(before);
  });

  it('with the slot’s index lost says so, whichever saves are spoiled: never empty while one is there, the newest good one offered, the newest spoiled one set aside', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 200);
    const w = sl.fresh(1);
    const ticks: number[] = [];
    for (let i = 0; i < 3; i++) {
      await w.save(input(sim));
      ticks.push(sim.s.tick);
      play(sim, 200);
    }
    // the first save is the session's, the second is b, the third a
    const at = { a: ticks[2], b: ticks[1], session: ticks[0] };
    store.data.delete(slotKey(1, 'meta'));
    const whole = structuredClone([...store.data]);
    expect(whole.map(([k]) => k).sort()).toEqual([slotKey(1, 'a'), slotKey(1, 'b'), slotKey(1, 'session'), slotKey(1, 'stage')]);
    store.data.delete(slotKey(1, 'stage')); // (another copy of the first)
    const parts = ['a', 'b', 'session'] as const;
    for (let which = 0; which < 8; which++) {
      store.data.clear();
      for (const [k, v] of structuredClone(whole)) if (k !== slotKey(1, 'stage')) store.data.set(k, v);
      const spoiled = parts.filter((_, i) => which & (1 << i));
      const good = parts.filter((p) => !spoiled.includes(p));
      for (const p of spoiled) spoil(store, slotKey(1, p));
      const what = `spoiled: ${spoiled.join(', ') || 'none'}`;
      const card = await sl.card(1);
      expect(card.state, what).toMatchObject({ t: 'damaged', why: 'index', info: good.length > 0 ? { tick: at[good[0]] } : null });
      const res = await sl.load(1, worlds);
      expect(res, what).toMatchObject({ t: 'damaged', why: 'index', kept: spoiled.length > 0 });
      if (res.t !== 'damaged') return;
      expect(res.backup?.part ?? null, what).toBe(good[0] ?? null);
      // (nothing is written before the player says what to do)
      expect([...store.data.keys()].sort(), what).toEqual(parts.map((p) => slotKey(1, p)));
      const out = await sl.exportDamaged(1);
      expect(out !== null, what).toBe(spoiled.length > 0);
      if (out !== null) expect((JSON.parse(out) as { value: SaveRecord }).value.tick, what).toBe(at[spoiled[0]]);
      if (!res.backup) continue;
      const rec = await sl.recover(1, res.backup.part, worlds);
      expect(rec.restored.sim.s.tick, what).toBe(at[good[0]]);
      const aside = store.data.get(slotKey(1, 'damaged')) as SaveRecord | undefined;
      expect(aside ? [aside.tick, damage(aside)] : null, what).toEqual(spoiled.length > 0 ? [at[spoiled[0]], 'checksum'] : null);
      expect((await sl.card(1)).state, what).toMatchObject({ t: 'ok', info: { tick: at[good[0]] } });
    }
    // with nothing in it but an index that says nothing, a slot is empty
    store.data.clear();
    store.data.set(slotKey(1, 'meta'), { key: slotKey(1, 'meta'), v: 0 } as never);
    expect((await sl.card(1)).state.t).toBe('empty');
    expect((await sl.load(1, worlds)).t).toBe('empty');
  });

  it('what the browser will not hand over is said to be unread, and never taken for nothing', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 200);
    const w = sl.fresh(1);
    const ticks: number[] = [];
    for (let i = 0; i < 3; i++) {
      await w.save(input(sim));
      ticks.push(sim.s.tick);
      play(sim, 200);
    }
    const whole = structuredClone([...store.data]);
    const as = (unreadable: MemoryRecords['unreadable']): void => {
      store.data.clear();
      for (const [k, v] of structuredClone(whole)) store.data.set(k, v);
      store.unreadable = unreadable;
    };
    const states = async () => (await sl.cards()).map((c) => c.state);

    // a passing fault: asked again, the browser hands everything over
    const asked = new Set<string>();
    as((k) => !asked.has(k) && !!asked.add(k));
    expect((await states()).map((s) => s.t)).toEqual(['ok', 'empty', 'empty']);
    asked.clear();
    expect((await sl.load(1, worlds)).t).toBe('ok');

    // nothing of slot 1 can be read: not empty, nothing to carry on from, nothing to export, and nothing is written
    as((k) => k.startsWith('1/'));
    expect(await states()).toEqual([{ t: 'damaged', why: 'unread', info: null, kept: false }, { t: 'empty' }, { t: 'empty' }]);
    expect(await sl.load(1, worlds)).toEqual({ t: 'damaged', why: 'unread', mainTick: null, backup: null, kept: false });
    expect([await sl.exportFile(1), await sl.exportDamaged(1)]).toEqual([null, null]);
    expect([...store.data]).toEqual(whole);
    // nor is a slot empty of which only the save set aside earlier cannot be read
    as((k) => k === slotKey(2, 'damaged'));
    expect(await sl.card(2)).toMatchObject({ state: { t: 'damaged', why: 'unread', info: null, kept: false }, hasDamaged: false });
    expect((await sl.load(2, worlds)).t).toBe('damaged');

    // only the newest save: the one before it is offered, and is what Export gives; none has failed, so none is set aside
    as((k) => k === slotKey(1, 'a'));
    expect((await sl.card(1)).state).toMatchObject({ t: 'damaged', why: 'unread', info: { tick: ticks[2] }, kept: false });
    expect(await sl.load(1, worlds)).toMatchObject({ t: 'damaged', why: 'unread', mainTick: ticks[2], backup: { part: 'b', tick: ticks[1] }, kept: false });
    expect(await sl.exportDamaged(1)).toBeNull();
    const file = await sl.exportFile(1);
    expect([file!.tick, fromFile(file!.text).tick]).toEqual([ticks[1], ticks[1]]);
    expect((await sl.recover(1, 'b', worlds)).restored.sim.s.tick).toBe(ticks[1]);
    expect(store.data.has(slotKey(1, 'damaged'))).toBe(false);

    // only the index: the newest good save stands in; the index read after all, that save is not set aside as a failed one
    as((k) => k === slotKey(1, 'meta'));
    expect((await sl.card(1)).state).toMatchObject({ t: 'damaged', why: 'unread', info: { tick: ticks[2] }, kept: false });
    expect(await sl.load(1, worlds)).toMatchObject({ t: 'damaged', why: 'unread', mainTick: null, backup: { part: 'a', tick: ticks[2] }, kept: false });
    store.unreadable = null;
    expect((await sl.recover(1, 'a', worlds)).restored.sim.s.tick).toBe(ticks[2]);
    expect(store.data.has(slotKey(1, 'damaged'))).toBe(false);
    expect((await sl.card(1)).state).toMatchObject({ t: 'ok', info: { tick: ticks[2] } });
  });

  it('keeps a save from another version and does not call it damage', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    await sl.fresh(1).save(input(sim));
    const meta = store.data.get(slotKey(1, 'meta')) as SlotMeta;
    const key = slotKey(1, meta.main);
    const good = store.data.get(key) as SaveRecord;
    const env = envelopeOf(good);
    (env.sim as { format: number }).format = 99;
    store.data.set(key, seal({ ...good, header: JSON.stringify(env) }));
    expect((await sl.card(1)).state.t).toBe('foreign');
    expect((await sl.load(1, worlds)).t).toBe('foreign');
    expect(store.data.has(key)).toBe(true);
  });

  it('refuses a slot that is open in another tab', async () => {
    const store = new MemoryRecords();
    const tabs = new Set<string>();
    const tab1 = slots(store, tabs);
    const tab2 = slots(store, tabs);
    expect(await tab1.claim(1)).toBe(true);
    expect(await tab2.claim(1)).toBe(false);
    expect((await tab2.card(1)).busy).toBe(true);
    expect((await tab1.card(1)).busy).toBe(false);
    expect(await tab2.claim(2)).toBe(true);
    await tab1.release(1);
    expect(await tab2.claim(1)).toBe(true);
  });

  it('reports a full disk, changes nothing, and saves again once there is room', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 200);
    const w = sl.fresh(1);
    expect(await w.save(input(sim))).toBe(true);
    const snapshot = new Map([...store.data].map(([k, v]) => [k, (v as { tick?: number }).tick]));
    store.failNext = 'full';
    play(sim, 200);
    expect(await w.save(input(sim))).toBe(false);
    expect(w.trouble).toBe('full');
    expect(new Map([...store.data].map(([k, v]) => [k, (v as { tick?: number }).tick]))).toEqual(snapshot);
    // export still works from memory
    expect(w.latest?.tick).toBe(sim.s.tick);
    expect(await w.save(input(sim))).toBe(true);
    expect(w.trouble).toBeNull();
  });

  it('imports a save file into another slot, replacing what was there', async () => {
    const store = new MemoryRecords();
    const sl = slots(store);
    await sl.claim(1);
    const sim = newSim();
    play(sim, 500);
    const log = new RunLog();
    log.session(sim, new Date(0));
    await sl.fresh(1).save(input(sim, log));
    const file = await sl.exportFile(1);
    expect(file).not.toBeNull();
    await sl.claim(3);
    const other = newSim();
    await sl.fresh(3).save(input(other));
    await sl.importInto(3, fromFile(file!.text), worlds);
    const res = await sl.load(3, worlds);
    expect(res.t).toBe('ok');
    if (res.t !== 'ok') return;
    refreshDerived(res.restored.sim);
    expect(hashState(res.restored.sim.s)).toBe(hashState(sim.s));
    expect(RunLog.parse(res.restored.log, res.restored.sim.s.tick).entries).toHaveLength(1);
    // an unreadable record is refused before anything is written
    const before = [...store.data.keys()].sort();
    await expect(sl.importInto(2, { ...fromFile(file!.text), header: '{}' }, worlds)).rejects.toBeInstanceOf(SaveError);
    expect([...store.data.keys()].sort()).toEqual(before);
  });

  it('moves a save from the single-slot layout into slot 1', async () => {
    const store = new MemoryRecords();
    const sim = newSim();
    play(sim, 300);
    const rec = await new RecordMaker().make(input(sim)(), 99);
    const { sums: _s, sum: _t, log: _l, tick: _k, ...legacy } = { ...rec, key: 'slot1' };
    store.data.set('slot1', legacy);
    store.data.set('slot1.backup', { ...legacy, key: 'slot1.backup' });
    const sl = slots(store);
    expect(await sl.migrateLegacy()).toBe(true);
    expect(store.data.has('slot1')).toBe(false);
    expect(await sl.migrateLegacy()).toBe(false);
    await sl.claim(1);
    const res = await sl.load(1, worlds);
    expect(res.t).toBe('ok');
    if (res.t !== 'ok') return;
    refreshDerived(res.restored.sim);
    expect(hashState(res.restored.sim.s)).toBe(hashState(sim.s));
  });
});

describe('the run log', () => {
  it('records purchases, certificates, zones, sessions and a total each minute, and survives a round trip', () => {
    const sim = newSim();
    const log = new RunLog();
    log.session(sim, new Date(Date.UTC(2026, 11, 9, 14, 2)));
    log.event({ t: 'buy', item: 'tweezers.snap', level: 1, mc: 25_000 }, sim);
    log.event({ t: 'cert', zone: 2, credit: false, mc: 1_000_000 }, sim);
    log.event({ t: 'zoneDone', zone: 1, bonus: 50_000 }, sim);
    log.event({ t: 'hop' }, sim);
    play(sim, 3 * 3600 + 5);
    for (let k = 0; k < 3; k++) log.frame(sim); // a frame ends past three minutes: one total line, not three
    // the log heard none of those three minutes' events: the first star's page, issued meanwhile, is seen at the
    // frame (tests/rules/runlog.test.ts holds the log to each unlock's own tick when it hears them)
    expect(log.entries.map((e) => e.k)).toEqual(['session', 'buy', 'cert', 'zone', 'unlock', 'total']);
    expect(log.entries[4]).toMatchObject({ t: sim.s.tick, d: 'stars' });
    const total = log.entries[5];
    expect(total.t).toBe(sim.s.tick);
    expect(total.n[0]).toBe(sim.s.remaining);
    const back = RunLog.parse(log.toJSON(), sim.s.tick);
    expect(back.entries).toEqual(log.entries);
    expect(RunLog.parse('{not json', 0).entries).toEqual([]);
    expect(RunLog.parse('[[1,"buy","x",1],[2,"bogus","y"],["3","buy","z"]]', 0).entries).toHaveLength(1);
    const csv = log.csv().trim().split('\n');
    expect(csv[0]).toMatch(/^seconds,shift_time,event,what,level,price_usd/);
    expect(csv).toHaveLength(7);
    expect(csv[2]).toBe(`0,0:00:00,buy,tweezers.snap,1,0.25${','.repeat(csv[0].split(',').length - 6)}`);
  });
});
