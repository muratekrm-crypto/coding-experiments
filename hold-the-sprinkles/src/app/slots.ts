// Three slots, each with its newest save and three backups of different ages.
//
// Keys per slot n:
//   n/a, n/b     the newest save and the one before it. A save goes to whichever
//                of the two is older and the index flips to it, in one
//                transaction, so the previous save is the first backup.
//   n/stage      a save waiting to become the ten-minute backup.
//   n/ten        a save at least ten minutes of play older than the newest
//                (between ten and twenty: the stage is promoted every ten minutes).
//   n/session    the save this session started from.
//   n/damaged    a save that failed its checks, moved aside when a backup took
//                its place, kept for export: a save is never silently discarded.
//   n/meta       the index: which of a and b is newest, the backups' ages, and
//                what the time card shows.
//
// A damaged save is detected when it is read (sums, then every count against
// the mask); the newest backup that passes the same checks is offered, and the
// player is told plainly what happened.

import { SaveError, unreadable } from '../sim/serialize.ts';
import type { World } from '../sim/worldgen.ts';
import { toBase64 } from '../platform/base64.ts';
import type { LockProvider, SlotLock } from '../platform/locks.ts';
import { troubleOf, type Keyed, type RecordStore, type StorageTrouble } from '../platform/storage.ts';
import { RecordMaker, damage, envelopeOf, restore, seal, toFile, type PristineParts, type Restored, type SaveInput, type SaveRecord } from './save.ts';

export const SLOTS = 3;
/** Ten minutes of play, in ticks. */
export const TEN_MINUTES = 10 * 60 * 60;

export type Part = 'a' | 'b' | 'stage' | 'ten' | 'session' | 'damaged';
export const PARTS: readonly Part[] = ['a', 'b', 'stage', 'ten', 'session', 'damaged'];
export const slotKey = (slot: number, part: Part | 'meta'): string => `${slot}/${part}`;
export const lockName = (slot: number): string => `hold-the-sprinkles/slot-${slot}`;

/** What a time card shows, read from the slot's index without opening the save. */
export interface CardInfo {
  seed: number;
  mode: number;
  tick: number;
  remaining: number;
  money: number;
  earned: number;
  /** Zones certified, the first included. */
  zones: number;
  /** Wall-clock milliseconds of the save. */
  savedAt: number;
  /** The tick the bell ended the shift on (-1: not yet); a finished shift can be followed by a Second Helping. */
  endTick: number;
}

export interface SlotMeta extends Keyed {
  v: 1;
  main: 'a' | 'b';
  stageTick: number | null;
  tenTick: number | null;
  sessionTick: number | null;
  card: CardInfo;
}

export type CardState =
  | { t: 'empty' }
  | { t: 'ok'; info: CardInfo }
  /** Failed its checks; `why` is a short reason for the record. */
  | { t: 'damaged'; info: CardInfo | null; why: string }
  /** Written by a version of the game this build cannot read. */
  | { t: 'foreign'; info: CardInfo | null; why: string };

export interface Card {
  slot: number;
  state: CardState;
  /** Open in another tab right now. */
  busy: boolean;
  /** A damaged save was moved aside in this slot and can be exported. */
  hasDamaged: boolean;
}

export interface BackupOffer {
  part: Part;
  tick: number;
  savedAt: number;
}

export type LoadResult =
  | { t: 'empty' }
  | { t: 'ok'; restored: Restored; writer: SlotWriter }
  | { t: 'damaged'; why: string; mainTick: number | null; backup: BackupOffer | null }
  | { t: 'foreign'; why: string };

function isMeta(v: unknown): v is SlotMeta {
  if (!v || typeof v !== 'object') return false;
  const m = v as Partial<SlotMeta>;
  const tickOrNull = (x: unknown): boolean => x === null || (typeof x === 'number' && Number.isFinite(x));
  return (
    m.v === 1 &&
    (m.main === 'a' || m.main === 'b') &&
    tickOrNull(m.stageTick) &&
    tickOrNull(m.tenTick) &&
    tickOrNull(m.sessionTick) &&
    !!m.card &&
    typeof m.card === 'object' &&
    typeof m.card.tick === 'number' &&
    typeof m.card.remaining === 'number'
  );
}

/** Card details from an intact record's header. */
function infoOf(rec: SaveRecord): CardInfo | null {
  try {
    const h = envelopeOf(rec).sim as unknown as Record<string, unknown>;
    const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
    const certs = Array.isArray(h.zoneCert) ? (h.zoneCert as unknown[]).slice(1).filter((x) => x === 1).length : 0;
    const endTick = typeof h.endTick === 'number' && Number.isFinite(h.endTick) ? h.endTick : -1;
    return { seed: n(h.seed), mode: n(h.mode), tick: n(h.tick), remaining: n(h.remaining), money: n(h.money), earned: n(h.earned), zones: certs, savedAt: rec.savedAt, endTick };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// When backups move

export interface BackupClock {
  stageTick: number | null;
  /** The session backup has been written in this session. */
  sessionDone: boolean;
}

export interface BackupMoves {
  /** Write the session backup: from the save being replaced, or (a new slot) from the new save itself. */
  session: 'main' | 'new' | null;
  /** The save being replaced becomes the stage. */
  stage: boolean;
  /** The stage becomes the ten-minute backup (before it is replaced). */
  ten: boolean;
}

/**
 * What to copy when a new save replaces the newest one (at `mainTick`, null in
 * a new slot). The stage is replaced every ten minutes of play, and the old
 * stage becomes the ten-minute backup, which is therefore between ten and
 * twenty minutes older than the newest save. A stage newer than the save being
 * replaced (after going back to a backup) is replaced at once.
 */
export function planBackups(c: BackupClock, mainTick: number | null): BackupMoves {
  const session = c.sessionDone ? null : mainTick === null ? 'new' : 'main';
  if (mainTick === null) return { session, stage: false, ten: false };
  if (c.stageTick === null || c.stageTick > mainTick) return { session, stage: true, ten: false };
  if (mainTick - c.stageTick >= TEN_MINUTES) return { session, stage: true, ten: true };
  return { session, stage: false, ten: false };
}

// ---------------------------------------------------------------------------
// Writing one open slot

export class SlotWriter {
  readonly slot: number;
  private readonly store: RecordStore | null;
  readonly maker = new RecordMaker();
  private main: SaveRecord | null;
  private mainPart: 'a' | 'b' | null;
  private stageRec: SaveRecord | null = null;
  private stageTick: number | null;
  private tenTick: number | null;
  private sessionTick: number | null;
  private sessionDone = false;
  private writing: Promise<boolean> | null = null;
  private queued: (() => SaveInput) | null = null;
  private queuedRun: Promise<boolean> | null = null;
  /** The newest record made, stored or not (export works without storage). */
  latest: SaveRecord | null = null;
  lastSavedAt = 0;
  saves = 0;
  /** Why the last write failed, until one succeeds. */
  trouble: StorageTrouble | null = null;
  /** The longest stretch the last save kept the main thread, in ms (capture, encoding, sums, the copy for the database). */
  lastBlockMs = 0;
  /** The same over every save this writer made (the budget is 8 ms). */
  longestBlockMs = 0;

  constructor(slot: number, store: RecordStore | null, from: { rec: SaveRecord; part: 'a' | 'b'; meta: SlotMeta | null } | null) {
    this.slot = slot;
    this.store = store;
    this.main = from ? from.rec : null;
    this.mainPart = from ? from.part : null;
    this.stageTick = from?.meta?.stageTick ?? null;
    this.tenTick = from?.meta?.tenTick ?? null;
    this.sessionTick = from?.meta?.sessionTick ?? null;
    if (from) this.maker.adopt(from.rec);
  }

  get stored(): boolean {
    return this.store !== null;
  }

  /** Ticks of the newest save and the backups as they stand (for tests). */
  ticks(): { main: number | null; stage: number | null; ten: number | null; session: number | null } {
    return { main: this.main ? this.main.tick : null, stage: this.stageTick, ten: this.tenTick, session: this.sessionTick };
  }

  /**
   * Save the game. `capture` is called when the save actually starts, so a save
   * asked for while another is being written captures the newer state.
   * Resolves false when storage is unavailable or the write failed.
   */
  save(capture: () => SaveInput): Promise<boolean> {
    if (!this.writing) {
      this.writing = this.write(capture).finally(() => {
        this.writing = null;
      });
      return this.writing;
    }
    this.queued = capture;
    this.queuedRun ??= this.writing.then(() => {
      const next = this.queued!;
      this.queued = null;
      this.queuedRun = null;
      return this.save(next);
    });
    return this.queuedRun;
  }

  /** A sealed record of the game as it is now, for a file; waits for a save in progress. */
  async snapshot(capture: () => SaveInput): Promise<SaveRecord> {
    while (this.writing) await this.writing.catch(() => false);
    const rec = await this.maker.make(capture, Date.now());
    this.latest = rec;
    return rec;
  }

  private async write(capture: () => SaveInput): Promise<boolean> {
    let rec: SaveRecord;
    try {
      rec = await this.maker.make(capture, Date.now());
    } catch {
      this.lastBlockMs = this.maker.lastBlockMs;
      this.trouble = 'failed';
      return false;
    }
    this.lastBlockMs = this.maker.lastBlockMs;
    this.longestBlockMs = Math.max(this.longestBlockMs, this.lastBlockMs);
    this.latest = rec;
    if (!this.store) return false;
    const slot = this.slot;
    const part: 'a' | 'b' = this.mainPart === 'a' ? 'b' : 'a';
    const stored: SaveRecord = { ...rec, key: slotKey(slot, part) };
    const moves = planBackups({ stageTick: this.stageTick, sessionDone: this.sessionDone }, this.main ? this.main.tick : null);
    const puts: Keyed[] = [stored];
    let sessionTick = this.sessionTick;
    let stageTick = this.stageTick;
    let tenTick = this.tenTick;
    let stageRec = this.stageRec;
    if (moves.session) {
      const src = moves.session === 'main' ? this.main! : stored;
      puts.push({ ...src, key: slotKey(slot, 'session') });
      sessionTick = src.tick;
    }
    if (moves.ten) {
      const st = stageRec ?? (await this.readPart('stage'));
      if (st && st.tick === this.stageTick) {
        puts.push({ ...st, key: slotKey(slot, 'ten') });
        tenTick = st.tick;
      }
    }
    if (moves.stage) {
      puts.push({ ...this.main!, key: slotKey(slot, 'stage') });
      stageRec = this.main;
      stageTick = this.main!.tick;
    }
    const meta: SlotMeta = { key: slotKey(slot, 'meta'), v: 1, main: part, stageTick, tenTick, sessionTick, card: cardOfRecord(rec) };
    puts.push(meta);
    try {
      // the records are copied for the database before commit() returns: that is main-thread time too
      const t0 = performance.now();
      const committed = this.store.commit(puts);
      this.lastBlockMs = Math.max(this.lastBlockMs, performance.now() - t0);
      this.longestBlockMs = Math.max(this.longestBlockMs, this.lastBlockMs);
      await committed;
    } catch (e) {
      this.trouble = troubleOf(e);
      return false;
    }
    this.main = stored;
    this.mainPart = part;
    this.stageRec = stageRec;
    this.stageTick = stageTick;
    this.tenTick = tenTick;
    this.sessionTick = sessionTick;
    if (moves.session) this.sessionDone = true;
    this.trouble = null;
    this.lastSavedAt = rec.savedAt;
    this.saves++;
    return true;
  }

  private async readPart(p: Part): Promise<SaveRecord | null> {
    if (!this.store) return null;
    try {
      const v = await this.store.get(slotKey(this.slot, p));
      return damage(v) === null ? (v as SaveRecord) : null;
    } catch {
      return null;
    }
  }
}

// ---------------------------------------------------------------------------
// The slots

export class Slots {
  readonly store: RecordStore | null;
  private readonly locks: LockProvider;
  private readonly held = new Map<number, SlotLock>();
  /** The untouched world's parts once made (main.ts makes them while the title is up); new shifts start from them. */
  pristine: PristineParts | null = null;

  constructor(store: RecordStore | null, locks: LockProvider) {
    this.store = store;
    this.locks = locks;
  }

  get available(): boolean {
    return this.store !== null;
  }

  private async read(key: string): Promise<unknown> {
    if (!this.store) return null;
    try {
      return await this.store.get(key);
    } catch {
      return null;
    }
  }

  private async meta(slot: number): Promise<SlotMeta | null> {
    const v = await this.read(slotKey(slot, 'meta'));
    return isMeta(v) ? v : null;
  }

  /** The time card of one slot. */
  async card(slot: number): Promise<Card> {
    // read side by side: each read can wait behind a busy frame
    const [busy, damagedCopy, meta] = await Promise.all([this.busyElsewhere(slot), this.read(slotKey(slot, 'damaged')), this.meta(slot)]);
    const hasDamaged = damagedCopy !== null;
    if (!meta) {
      // no index: a slot with no parts is empty; otherwise its newest part stands in
      const parts = await this.parts(slot);
      if (parts.length === 0) return { slot, state: { t: 'empty' }, busy, hasDamaged };
      return { slot, state: { t: 'damaged', info: infoOf(parts[0].rec), why: 'index' }, busy, hasDamaged };
    }
    const main = await this.read(slotKey(slot, meta.main));
    const why = damage(main);
    if (why) return { slot, state: { t: 'damaged', info: meta.card, why }, busy, hasDamaged };
    let env;
    try {
      env = envelopeOf(main as SaveRecord);
    } catch {
      return { slot, state: { t: 'damaged', info: meta.card, why: 'header' }, busy, hasDamaged };
    }
    const no = unreadable(env.sim);
    if (no) return { slot, state: { t: 'foreign', info: meta.card, why: no }, busy, hasDamaged };
    return { slot, state: { t: 'ok', info: meta.card }, busy, hasDamaged };
  }

  async cards(): Promise<Card[]> {
    return Promise.all(Array.from({ length: SLOTS }, (_, i) => this.card(i + 1)));
  }

  /** Intact saves of a slot other than the damaged copy, newest first. */
  private async parts(slot: number, except: Part | null = null): Promise<{ part: Part; rec: SaveRecord }[]> {
    const which = PARTS.filter((p) => p !== 'damaged' && p !== except);
    const values = await Promise.all(which.map((p) => this.read(slotKey(slot, p))));
    const out: { part: Part; rec: SaveRecord }[] = [];
    values.forEach((v, i) => {
      if (v && damage(v) === null) out.push({ part: which[i], rec: v as SaveRecord });
    });
    out.sort((x, y) => y.rec.tick - x.rec.tick || y.rec.savedAt - x.rec.savedAt);
    return out;
  }

  private async busyElsewhere(slot: number): Promise<boolean> {
    if (this.held.has(slot)) return false;
    const names = await this.locks.held();
    return names ? names.includes(lockName(slot)) : false;
  }

  /** Take a slot for this tab. False when another tab has it open. */
  async claim(slot: number): Promise<boolean> {
    if (this.held.has(slot)) return true;
    const lock = await this.locks.take(lockName(slot));
    if (!lock) return false;
    this.held.set(slot, lock);
    return true;
  }

  /** Give a slot back (back to the title, or another slot chosen); resolves once another tab could take it. */
  async release(slot: number): Promise<void> {
    const lock = this.held.get(slot);
    this.held.delete(slot);
    if (lock) await lock.release();
  }

  /**
   * Open a slot's newest save. The slot must be claimed. A save that fails a
   * check comes back as 'damaged' with the newest backup that passes them all.
   */
  async load(slot: number, worldFor: (seed: number) => World | Promise<World>): Promise<LoadResult> {
    const meta = await this.meta(slot);
    if (!meta) {
      const parts = await this.parts(slot);
      if (parts.length === 0) return { t: 'empty' };
      return { t: 'damaged', why: 'index', mainTick: null, backup: await this.goodBackup(slot, null, worldFor) };
    }
    const main = await this.read(slotKey(slot, meta.main));
    const why = damage(main);
    if (why) return { t: 'damaged', why, mainTick: meta.card.tick, backup: await this.goodBackup(slot, meta.main, worldFor) };
    const rec = main as SaveRecord;
    try {
      const no = unreadable(envelopeOf(rec).sim);
      if (no) return { t: 'foreign', why: no };
      const restored = await restore(rec, worldFor);
      return { t: 'ok', restored, writer: new SlotWriter(slot, this.store, { rec, part: meta.main, meta }) };
    } catch (e) {
      const reason = e instanceof SaveError ? e.message : 'restore';
      return { t: 'damaged', why: reason, mainTick: meta.card.tick, backup: await this.goodBackup(slot, meta.main, worldFor) };
    }
  }

  /** The newest backup that passes every check, or null. */
  private async goodBackup(slot: number, except: Part | null, worldFor: (seed: number) => World | Promise<World>): Promise<BackupOffer | null> {
    for (const { part, rec } of await this.parts(slot, except)) {
      try {
        if (unreadable(envelopeOf(rec).sim)) continue;
        await restore(rec, worldFor);
        return { part, tick: rec.tick, savedAt: rec.savedAt };
      } catch {
        // not this one
      }
    }
    return null;
  }

  /**
   * Carry on from a backup: the damaged save is moved aside (kept, and
   * exportable), the backup becomes the newest save, and the game is opened.
   */
  async recover(slot: number, part: Part, worldFor: (seed: number) => World | Promise<World>): Promise<{ restored: Restored; writer: SlotWriter }> {
    if (!this.store) throw new SaveError('storage');
    const v = await this.read(slotKey(slot, part));
    if (damage(v) !== null) throw new SaveError('damaged', part);
    const rec = v as SaveRecord;
    const restored = await restore(rec, worldFor);
    const meta = await this.meta(slot);
    const puts: Keyed[] = [];
    if (meta) {
      const bad = await this.read(slotKey(slot, meta.main));
      if (bad && typeof bad === 'object') puts.push({ ...(bad as object), key: slotKey(slot, 'damaged') } as Keyed);
    }
    const stored: SaveRecord = { ...rec, key: slotKey(slot, 'a') };
    puts.push(stored);
    const tickOf = async (p: Part): Promise<number | null> => {
      const x = await this.read(slotKey(slot, p));
      return damage(x) === null ? (x as SaveRecord).tick : null;
    };
    const [stageTick, tenTick, sessionTick] = await Promise.all([tickOf('stage'), tickOf('ten'), tickOf('session')]);
    const newMeta: SlotMeta = { key: slotKey(slot, 'meta'), v: 1, main: 'a', stageTick, tenTick, sessionTick, card: cardOfRecord(rec) };
    puts.push(newMeta);
    await this.store.commit(puts);
    return { restored, writer: new SlotWriter(slot, this.store, { rec: stored, part: 'a', meta: newMeta }) };
  }

  /** Empty a slot: its save, every backup and any damaged copy. */
  async clear(slot: number): Promise<void> {
    if (!this.store) return;
    await this.store.commit([], [...PARTS.map((p) => slotKey(slot, p)), slotKey(slot, 'meta')]);
  }

  /** A writer for a new shift in an empty slot. */
  fresh(slot: number): SlotWriter {
    const w = new SlotWriter(slot, this.store, null);
    w.maker.pristine = this.pristine;
    return w;
  }

  /** Put an imported save (already checked) into a slot, replacing whatever was there. */
  async importInto(slot: number, rec: SaveRecord, worldFor: (seed: number) => World | Promise<World>): Promise<void> {
    if (!this.store) throw new SaveError('storage');
    const no = unreadable(envelopeOf(rec).sim);
    if (no) throw new SaveError('foreign', no);
    await restore(rec, worldFor);
    // Stamped with the time of the import: a shift that sat in a file was not
    // away, so its first Continue credits no crew time for those days.
    const stored: SaveRecord = { ...rec, key: slotKey(slot, 'a'), savedAt: Date.now() };
    const meta: SlotMeta = { key: slotKey(slot, 'meta'), v: 1, main: 'a', stageTick: null, tenTick: null, sessionTick: null, card: cardOfRecord(stored) };
    await this.store.commit([stored, meta], PARTS.map((p) => slotKey(slot, p)));
  }

  /** The slot's newest save as a file, when it is intact. */
  async exportFile(slot: number): Promise<string | null> {
    const meta = await this.meta(slot);
    const v = meta ? await this.read(slotKey(slot, meta.main)) : (await this.parts(slot))[0]?.rec;
    return v && damage(v) === null ? toFile(v as SaveRecord) : null;
  }

  /**
   * A damaged save as a file, whatever is left of it: binary parts in base64,
   * everything else as stored. It cannot be imported; it can be looked at.
   */
  async exportDamaged(slot: number): Promise<string | null> {
    const meta = await this.meta(slot);
    let v = await this.read(slotKey(slot, 'damaged'));
    if (!v && meta) v = await this.read(slotKey(slot, meta.main));
    if (!v) return null;
    return JSON.stringify({ game: 'hold-the-sprinkles', kind: 'damaged-save', value: v }, (_k, x: unknown) => (x instanceof Uint8Array ? { base64: toBase64(x) } : x));
  }

  /**
   * Older saves written before slots existed ('slot1' and its backup) become
   * slot 1's newest save and session backup. Runs once; does nothing after.
   */
  async migrateLegacy(): Promise<boolean> {
    if (!this.store) return false;
    const old = await this.read('slot1');
    if (!old || (await this.meta(1))) return false;
    const puts: Keyed[] = [];
    const asRecord = (v: unknown, key: string): SaveRecord | null => {
      if (!v || typeof v !== 'object') return null;
      const o = v as Partial<SaveRecord>;
      if (typeof o.header !== 'string' || !Array.isArray(o.regions) || !(o.tileDone instanceof Uint8Array) || typeof o.deflated !== 'boolean') return null;
      let tick = 0;
      try {
        tick = Number((JSON.parse(o.header) as { sim?: { tick?: unknown } }).sim?.tick) || 0;
      } catch {
        return null;
      }
      return seal({ key, savedAt: Number(o.savedAt) || 0, tick, header: o.header, regions: o.regions, tileDone: o.tileDone, deflated: o.deflated, log: '' });
    };
    const main = asRecord(old, slotKey(1, 'a'));
    if (!main) return false;
    puts.push(main);
    const backup = asRecord(await this.read('slot1.backup'), slotKey(1, 'session'));
    if (backup) puts.push(backup);
    puts.push({ key: slotKey(1, 'meta'), v: 1, main: 'a', stageTick: null, tenTick: null, sessionTick: backup ? backup.tick : null, card: cardOfRecord(main) } as SlotMeta);
    await this.store.commit(puts, ['slot1', 'slot1.backup']);
    return true;
  }
}

function cardOfRecord(rec: SaveRecord): CardInfo {
  return infoOf(rec) ?? { seed: 0, mode: 0, tick: rec.tick, remaining: 0, money: 0, earned: 0, zones: 1, savedAt: rec.savedAt, endTick: -1 };
}
