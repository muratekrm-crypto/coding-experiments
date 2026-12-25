// A page closed in the middle of play (src/app/closing.ts, slots.ts, shift.ts; D562): what was done since the last save
// is left in a copy that is written at once, the slot goes by that copy while it is newer than its newest save, and the
// next save takes it away. The database is the in-memory one, the small store a Map; tests/e2e/saves.spec.ts closes real
// pages.

import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ClosingCopies, type ClosingStore } from '../../src/app/closing.ts';
import { RunLog } from '../../src/app/runlog.ts';
import { RecordMaker, damage, fromFile, restore, type SaveInput, type SaveRecord } from '../../src/app/save.ts';
import { ShiftManager, type ShiftParts } from '../../src/app/shift.ts';
import { Slots, orderOf, slotKey, type LoadResult, type SlotMeta, type SlotWriter } from '../../src/app/slots.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { deflateNow } from '../../src/platform/deflatenow.ts';
import { MemoryLocks } from '../../src/platform/locks.ts';
import { MemoryRecords, inflate } from '../../src/platform/storage.ts';
import { hashState, neutralInput, refreshDerived, step, type Sim } from '../../src/sim/index.ts';
import { REGIONS, encodeRegion } from '../../src/sim/serialize.ts';
import { aimAtNearest, newSim, own, worldFor } from './helpers.ts';

const worlds = (seed: number) => worldFor(seed);

/** Plucks what is nearest, a step on now and then: every stretch takes some sprinkles off. */
function play(sim: Sim, ticks: number): void {
  const before = sim.s.remaining;
  for (let i = 0; i < ticks; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    if (i % 200 < 30) inp.mf = 1;
    step(sim, inp);
    sim.ev.length = 0;
  }
  if (sim.s.remaining === before) throw new Error('nothing was plucked');
}

/** A new shift with a pouch that is not full after twenty. */
function shiftWithRoom(): Sim {
  const sim = newSim();
  own(sim, { 'carry.apron': 5 });
  return sim;
}

const input = (sim: Sim) => (): SaveInput => ({ sim, extras: { yaw: 1.25, pitch: -0.5 }, log: new RunLog().toJSON() });

/** The browser's small store. `full`: it takes nothing more. */
class Small implements ClosingStore {
  readonly data = new Map<string, string>();
  full = false;
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    if (this.full) throw new DOMException('no room', 'QuotaExceededError');
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

/** The database. `full`: it refuses every write. */
class Disk extends MemoryRecords {
  full = false;
  override commit(...args: Parameters<MemoryRecords['commit']>): Promise<void> {
    return this.full ? Promise.reject(new DOMException('the disk is full', 'QuotaExceededError')) : super.commit(...args);
  }
}

interface Browser {
  disk: Disk;
  small: Small;
  /** A page opened in it: its slots, slot 1 taken. */
  open(): Promise<Slots>;
}

function browser(): Browser {
  const disk = new Disk();
  const small = new Small();
  return {
    disk,
    small,
    open: async () => {
      const sl = new Slots(disk, new MemoryLocks(new Set()), new ClosingCopies(small));
      await sl.claim(1);
      return sl;
    },
  };
}

/** A shift in slot 1, saved once, and some play since: nothing of that is in the database. */
async function played(b: Browser): Promise<{ sim: Sim; w: SlotWriter; saved: string }> {
  const sim = shiftWithRoom();
  play(sim, 300);
  const w = (await b.open()).fresh(1);
  await w.save(input(sim));
  const saved = hashState(sim.s);
  play(sim, 300);
  expect(hashState(sim.s)).not.toBe(saved);
  return { sim, w, saved };
}

/** The hash of what a slot opens with; what came back instead, if it did not open. */
function hashOf(res: LoadResult): string {
  if (res.t !== 'ok') return JSON.stringify(res);
  refreshDerived(res.restored.sim);
  return hashState(res.restored.sim.s);
}

const hashOfRecord = async (rec: SaveRecord): Promise<string> => {
  const { sim } = await restore(rec, worlds);
  refreshDerived(sim);
  return hashState(sim.s);
};

describe('packed in one go', () => {
  it('reads back as it was, whatever the bytes and however long their runs, by the browser and by zlib', async () => {
    const cases: Uint8Array[] = [new Uint8Array(0)];
    for (let n = 1; n <= 1040; n++) for (const v of [0, 0xff]) cases.push(new Uint8Array(n + 2).fill(v, 0, n));
    cases.push(Uint8Array.from({ length: 256 * 9 }, (_, i) => Math.floor(i / 9)));
    let x = 9;
    cases.push(Uint8Array.from({ length: 70_000 }, () => (x = (x * 75 + 74) % 65_537) & 0xff));
    for (const c of cases) expect(Buffer.compare(inflateRawSync(deflateNow(c)), c), `${c.length} bytes`).toBe(0);
    for (const c of cases.slice(-2)) expect(Buffer.compare(await inflate(deflateNow(c), true), c)).toBe(0);
    // no byte takes more than nine bits
    expect(deflateNow(cases.at(-1)!).length).toBeLessThanOrEqual(Math.ceil((70_000 * 9 + 10) / 8));
  });

  it('makes a region nobody has touched a hundredth of its size, and one at work far smaller', () => {
    const sim = shiftWithRoom();
    play(sim, 600);
    const sizes = Array.from({ length: REGIONS }, (_, r) => deflateNow(encodeRegion(sim.world, sim.s, r)).length);
    const whole = encodeRegion(sim.world, sim.s, 0).length;
    expect(Math.min(...sizes)).toBeLessThan(whole / 100);
    expect(Math.max(...sizes)).toBeLessThan(whole / 50);
  });
});

describe('a record made in one go', () => {
  it('holds the same game, and leaves the next save everything it has to encode', async () => {
    const sim = shiftWithRoom();
    const maker = new RecordMaker();
    // nothing encoded yet, then a few regions changed since the last save, then nothing at all
    expect(await hashOfRecord(maker.makeNow(input(sim)(), 1, 1))).toBe(hashState(sim.s));
    play(sim, 300);
    const first = await maker.make(input(sim), 2, 2);
    expect(maker.lastEncoded).toBe(REGIONS);
    play(sim, 300);
    const now = maker.makeNow(input(sim)(), 3, 3);
    expect(damage(now)).toBeNull();
    expect(now).toMatchObject({ savedAt: 3, order: 3, tick: sim.s.tick });
    expect(await hashOfRecord(now)).toBe(hashState(sim.s));
    const reused = now.regions.filter((r, i) => r === first.regions[i]).length;
    expect(reused).toBeGreaterThan(REGIONS / 2);
    expect(reused).toBeLessThan(REGIONS);
    const next = await maker.make(input(sim), 4, 4);
    expect(maker.lastEncoded).toBe(REGIONS - reused);
    expect(await hashOfRecord(next)).toBe(hashState(sim.s));
    expect(maker.makeNow(input(sim)(), 5, 5).regions).toEqual(next.regions);
  });

  it('is right while a save is under way, and so are two records asked for one after the other without waiting', async () => {
    const sim = shiftWithRoom();
    play(sim, 300);
    const maker = new RecordMaker();
    await maker.make(input(sim), 1);
    play(sim, 300);
    const one = { rec: maker.make(input(sim), 2), hash: hashState(sim.s) };
    // the regions it is still packing are not in the cache as they are, and nothing marks them any more
    expect(await hashOfRecord(maker.makeNow(input(sim)(), 3, 3))).toBe(one.hash);
    const again = maker.make(input(sim), 4); // (an export and a save on the same break)
    play(sim, 300);
    const two = { rec: maker.make(input(sim), 5), hash: hashState(sim.s) };
    expect(two.hash).not.toBe(one.hash);
    expect(await hashOfRecord(await one.rec)).toBe(one.hash);
    expect(await hashOfRecord(await again)).toBe(one.hash);
    expect(await hashOfRecord(await two.rec)).toBe(two.hash);
    // and what each of them left in the cache is what the next one finds
    const last = await maker.make(input(sim), 6);
    expect(maker.lastEncoded).toBe(0);
    expect(await hashOfRecord(last)).toBe(two.hash);
  });

  it('two records under way at once keep apart, also when the older one is finished last', async () => {
    const sim = shiftWithRoom();
    play(sim, 300);
    const maker = new RecordMaker();
    await maker.make(input(sim), 1);
    // the browser's packing of the first is held up until the second is done
    const Real = globalThis.CompressionStream;
    let go = (): void => undefined;
    const held = new Promise<void>((r) => (go = r));
    class Slow {
      readonly writable: WritableStream;
      readonly readable: ReadableStream;
      constructor(format: CompressionFormat) {
        const real = new Real(format);
        this.writable = real.writable;
        this.readable = real.readable.pipeThrough(new TransformStream({ transform: (chunk, out) => held.then(() => out.enqueue(chunk)) }));
      }
    }
    play(sim, 300);
    const older = hashState(sim.s);
    let first: Promise<SaveRecord>;
    try {
      globalThis.CompressionStream = Slow as unknown as typeof CompressionStream;
      first = maker.make(input(sim), 2);
    } finally {
      globalThis.CompressionStream = Real;
    }
    play(sim, 300);
    expect(await hashOfRecord(await maker.make(input(sim), 3))).toBe(hashState(sim.s));
    go();
    expect(await hashOfRecord(await first)).toBe(older);
    // the cache has the newer of the two
    const last = await maker.make(input(sim), 4);
    expect(maker.lastEncoded).toBe(0);
    expect(await hashOfRecord(last)).toBe(hashState(sim.s));
  });
});

describe('a page closed in the middle of play', () => {
  it('loses nothing: the card, the shift that opens and the exported file are as it was closed, and the next save takes the copy away', async () => {
    const b = browser();
    const { sim, w, saved } = await played(b);
    const hash = hashState(sim.s);
    const before = Date.now();
    expect(w.leaveCopy(input(sim))).toBe(true);
    // the database is as it was
    expect((b.disk.data.get(slotKey(1, 'meta')) as SlotMeta).card.tick).toBe(300);

    const sl = await b.open();
    const card = await sl.card(1);
    expect(card.state).toMatchObject({ t: 'ok', info: { tick: 600, remaining: sim.s.remaining, money: sim.s.money } });
    const file = (await sl.exportFile(1))!;
    expect(file.tick).toBe(600);
    expect(await hashOfRecord(fromFile(file.text))).toBe(hash);
    const res = await sl.load(1, worlds);
    expect(hashOf(res)).toBe(hash);
    if (res.t !== 'ok') return;
    // the time away is measured from the closing (D125)
    expect(res.restored.record.savedAt).toBeGreaterThanOrEqual(before);
    expect(res.restored.extras).toMatchObject({ yaw: 1.25, pitch: -0.5 });
    expect(b.small.data.size).toBe(1); // (looked at and opened: still there, should this page go too)

    // the shift goes on; its first save is the slot's newest again, and the session's start is what it was opened with
    const { sim: on } = res.restored;
    play(on, 120);
    expect(await res.writer.save(input(on))).toBe(true);
    expect(b.small.data.size).toBe(0);
    expect(await hashOfRecord(b.disk.data.get(slotKey(1, 'session')) as SaveRecord)).toBe(hash);
    expect(hashOf(await (await b.open()).load(1, worlds))).toBe(hashState(on.s));
    // the save before it is the one the database had, so there is still something to go back to
    const meta = b.disk.data.get(slotKey(1, 'meta')) as SlotMeta;
    expect(await hashOfRecord(b.disk.data.get(slotKey(1, meta.main === 'a' ? 'b' : 'a')) as SaveRecord)).toBe(saved);
  });

  it('while a save was under way: that save, landing after all, is older and changes nothing', async () => {
    const b = browser();
    const { sim, w } = await played(b);
    const saving = w.save(input(sim));
    play(sim, 60);
    expect(w.leaveCopy(input(sim))).toBe(true);
    expect(await saving).toBe(true);
    expect(b.small.data.size).toBe(1);
    expect(hashOf(await (await b.open()).load(1, worlds))).toBe(hashState(sim.s));
    // the page lives after all (it was only put aside): its next save is newer
    play(sim, 60);
    expect(await w.save(input(sim))).toBe(true);
    expect(b.small.data.size).toBe(0);
    expect(hashOf(await (await b.open()).load(1, worlds))).toBe(hashState(sim.s));
  });

  it('a copy older than the newest save is not used, and one in a slot that was emptied, filled or put back is gone', async () => {
    const b = browser();
    const { sim, w } = await played(b);
    w.leaveCopy(input(sim));
    const old = new Map(b.small.data);
    const back = (): void => old.forEach((v, k) => b.small.data.set(k, v));
    play(sim, 60);
    await w.save(input(sim));
    back();
    const sl = await b.open();
    expect((await sl.card(1)).state).toMatchObject({ t: 'ok', info: { tick: 660 } });
    expect(hashOf(await sl.load(1, worlds))).toBe(hashState(sim.s));
    // the first save of whoever opens the slot clears it away
    const res = await sl.load(1, worlds);
    if (res.t !== 'ok') throw new Error(res.t);
    await res.writer.save(input(res.restored.sim));
    expect(b.small.data.size).toBe(0);

    back();
    await sl.importInto(1, fromFile((await sl.exportFile(1))!.text), worlds);
    expect(b.small.data.size).toBe(0);
    back();
    await sl.recover(1, 'a', worlds);
    expect(b.small.data.size).toBe(0);
    back();
    await sl.clear(1);
    expect(b.small.data.size).toBe(0);
    expect((await sl.card(1)).state.t).toBe('empty');
  });

  it('with the clock put back a year in between is still the newest', async () => {
    const b = browser();
    const { sim, w } = await played(b);
    const real = Date.now;
    try {
      Date.now = () => real() - 365 * 24 * 3600_000;
      w.leaveCopy(input(sim));
    } finally {
      Date.now = real;
    }
    const sl = await b.open();
    expect(hashOf(await sl.load(1, worlds))).toBe(hashState(sim.s));
    const { state } = await sl.card(1);
    expect(state.t === 'ok' && orderOf(state.info)).toBeGreaterThan((b.disk.data.get(slotKey(1, 'meta')) as SlotMeta).card.order!);
  });

  it('whose newest save has gone bad opens with the copy; with its index lost it is offered the copy, as the newest good save', async () => {
    const b = browser();
    const { sim, w } = await played(b);
    w.leaveCopy(input(sim));
    const meta = b.disk.data.get(slotKey(1, 'meta')) as SlotMeta;
    const main = b.disk.data.get(slotKey(1, meta.main)) as SaveRecord;
    main.regions[3] = main.regions[3].map((x) => x ^ 0x5a);
    const sl = await b.open();
    expect((await sl.card(1)).state.t).toBe('ok');
    expect(hashOf(await sl.load(1, worlds))).toBe(hashState(sim.s));

    b.disk.data.delete(slotKey(1, 'meta'));
    expect((await sl.card(1)).state).toMatchObject({ t: 'damaged', why: 'index', info: { tick: 600 } });
    const res = await sl.load(1, worlds);
    if (res.t !== 'damaged') throw new Error(res.t);
    expect(res.backup).toMatchObject({ part: 'closing', tick: 600 });
    const rec = await sl.recover(1, res.backup!.part, worlds);
    refreshDerived(rec.restored.sim);
    expect(hashState(rec.restored.sim.s)).toBe(hashState(sim.s));
    // it is the slot's newest save now, and the bad one is kept
    expect(b.small.data.size).toBe(0);
    expect(damage(b.disk.data.get(slotKey(1, 'damaged')))).toBe('checksum');
    expect((await sl.card(1)).state).toMatchObject({ t: 'ok', info: { tick: 600 } });
  });

  it('whose saves had failed is not lost either: not the work since the last that landed, nor a shift none of whose saves did', async () => {
    const b = browser();
    const { sim, w } = await played(b);
    b.disk.full = true;
    expect(await w.save(input(sim))).toBe(false);
    expect(w.leaveCopy(input(sim))).toBe(true);
    const sl = await b.open();
    expect((await sl.card(1)).state).toMatchObject({ t: 'ok', info: { tick: 600 } });
    expect(hashOf(await sl.load(1, worlds))).toBe(hashState(sim.s));

    // the disk was full from the start: the database knows nothing of the slot, and it is not taken for an empty one
    await sl.claim(2);
    const second = shiftWithRoom();
    const w2 = sl.fresh(2);
    play(second, 300);
    expect(w2.leaveCopy(input(second))).toBe(false); // (nothing has failed so far: it is a moment old)
    expect(await w2.save(input(second))).toBe(false);
    play(second, 60);
    expect(w2.leaveCopy(input(second))).toBe(true);
    const later = await b.open();
    expect((await later.card(2)).state).toMatchObject({ t: 'damaged', why: 'index', info: { tick: 360 } });
    const res = await later.load(2, worlds);
    if (res.t !== 'damaged') throw new Error(res.t);
    expect(res.backup).toMatchObject({ part: 'closing', tick: 360 });
    // carried on from while the disk is still full: refused, and still there
    await expect(later.recover(2, 'closing', worlds)).rejects.toThrow('the disk is full');
    expect(b.small.data.size).toBe(2);
    b.disk.full = false;
    const { restored } = await later.recover(2, 'closing', worlds);
    refreshDerived(restored.sim);
    expect(hashState(restored.sim.s)).toBe(hashState(second.s));
    expect([...b.small.data.keys()]).toEqual(['hts.closing.1']);
  });

  it('with a copy that is spoiled, or none because there was no room, opens with its newest save as before', async () => {
    const b = browser();
    const { sim, w, saved } = await played(b);
    w.leaveCopy(input(sim));
    const [key, text] = [...b.small.data][0];
    for (const bad of [text.slice(0, -40), text.replace('"tick":600', '"tick":601').replace('\\"tick\\":600', '\\"tick\\":601'), '', 'x', '{}', text.slice(text.indexOf(' '))]) {
      b.small.data.set(key, bad);
      const sl = await b.open();
      expect((await sl.card(1)).state, bad.slice(0, 40)).toMatchObject({ t: 'ok', info: { tick: 300 } });
      expect(hashOf(await sl.load(1, worlds)), bad.slice(0, 40)).toBe(saved);
    }
    b.small.data.clear();
    b.small.full = true;
    expect(w.leaveCopy(input(sim))).toBe(false);
    expect(hashOf(await (await b.open()).load(1, worlds))).toBe(saved);
    // where the browser has no small store, or there is no database, nothing is left either
    expect(new Slots(b.disk, new MemoryLocks(new Set())).fresh(1).leaveCopy(input(sim))).toBe(false);
    expect(new Slots(null, new MemoryLocks(new Set()), new ClosingCopies(new Small())).fresh(1).leaveCopy(input(sim))).toBe(false);
  });
});

describe('when the page says it is closing', () => {
  /** A shift just begun in slot 1, as src/main.ts puts it together, without a page. */
  async function desk(b: Browser): Promise<{ shift: ShiftManager; sim: () => Sim }> {
    let sim = shiftWithRoom();
    const parts = {
      slots: new Slots(b.disk, new MemoryLocks(new Set()), new ClosingCopies(b.small)),
      title: { render: () => undefined, show: () => undefined },
      worldFor,
      newSeed: () => HOUSE_SEED,
      newSim: shiftWithRoom,
      began: (x: { sim: Sim }) => (sim = x.sim),
      extras: () => ({ yaw: 0, pitch: 0 }),
      sim: () => sim,
      trouble: () => undefined,
    };
    const shift = new ShiftManager(parts as unknown as ShiftParts);
    await shift.startNow(1);
    return { shift, sim: () => sim };
  }

  it('the open shift leaves a copy; hidden before, only while the save made then is still under way, or when it failed', async () => {
    const b = browser();
    const d = await desk(b);
    d.shift.pageCloses(false);
    expect(b.small.data.size).toBe(0); // (its first save has not landed yet: there is nothing to lose)
    await d.shift.save();
    play(d.sim(), 60);
    const saving = d.shift.save(); // the page is hidden, and closed at once
    d.shift.pageCloses(true);
    expect(b.small.data.size).toBe(1);
    await saving;
    b.small.data.clear();
    d.shift.pageCloses(true); // closed after that save: it stands, with its time (D125)
    expect(b.small.data.size).toBe(0);
    b.disk.full = true;
    play(d.sim(), 60);
    await d.shift.save();
    d.shift.pageCloses(true);
    expect(b.small.data.size).toBe(1);
    b.small.data.clear();
    b.disk.full = false;
    play(d.sim(), 60);
    d.shift.pageCloses(false);
    expect(b.small.data.size).toBe(1);
    expect(hashOf(await (await b.open()).load(1, worlds))).toBe(hashState(d.sim().s));
  });

  it('a trial shift that is over leaves none: its last save is what the full game goes on from', async () => {
    const b = browser();
    const d = await desk(b);
    play(d.sim(), 60);
    await d.shift.finishTrial(false);
    d.shift.pageCloses(false);
    expect(b.small.data.size).toBe(0);
  });
});
