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
// A page closed in the middle of play leaves a copy of its shift outside the
// database, which has no time to answer (closing.ts). While that copy is newer
// than the slot's newest save it is what the time card shows, what is opened
// and what is exported.
//
// A damaged save is detected when it is read (sums, then every count against
// the mask); the newest backup that passes the same checks is offered, and the
// player is told plainly what happened. A slot is empty only when no save is
// stored in it at all: with its index lost, one that fails its checks is still
// there, still said to be damaged, and still kept (D533).
//
// Saves are ordered by their tick within a slot and by `order` (SaveOrder)
// across slots and between copies at the same tick, never by the wall-clock
// stamp: the clock can be set back or forward by a year between two saves
// (docs/SPEC.md, "Time away"), and a newer save must never lose to an older one.

import { SaveError, olderSave, unreadable } from '../sim/serialize.ts';
import type { World } from '../sim/worldgen.ts';
import { toBase64 } from '../platform/base64.ts';
import type { LockProvider, SlotLock } from '../platform/locks.ts';
import { troubleOf, type Keyed, type RecordStore, type StorageTrouble } from '../platform/storage.ts';
import { ClosingCopies } from './closing.ts';
import { RecordMaker, damage, envelopeOf, restore, seal, toFile, type PristineParts, type Restored, type SaveInput, type SaveRecord } from './save.ts';

export const SLOTS = 3;
/** Ten minutes of play, in ticks. */
export const TEN_MINUTES = 10 * 60 * 60;

export type Part = 'a' | 'b' | 'stage' | 'ten' | 'session' | 'damaged' | 'closing';
/** What the database holds of a slot besides its index (the closing copy lies elsewhere). */
export const PARTS: readonly Part[] = ['a', 'b', 'stage', 'ten', 'session', 'damaged'];
export const slotKey = (slot: number, part: Part | 'meta'): string => `${slot}/${part}`;
export const lockName = (slot: number): string => `hold-the-sprinkles/slot-${slot}`;

/** The latest moment a Date can hold (ECMAScript's limit): a stamp or an order past it is no time at all. */
export const MAX_STAMP = 8.64e15;

const usable = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= MAX_STAMP;

/**
 * A save's place among all saves: its `order`, or for a save made before
 * orders existed its wall-clock stamp (the order a save of this version would
 * have been given with the clock right); 0 when neither is a usable number.
 */
export function orderOf(x: { order?: unknown; savedAt?: unknown }): number {
  if (usable(x.order)) return x.order;
  return usable(x.savedAt) ? x.savedAt : 0;
}

/**
 * Hands out the order of each save made in this browser. A save's order is its
 * wall-clock stamp, unless a save already seen (stored in any slot, or made
 * here) has that order or a later one: then it is one more than the latest.
 * So it follows the clock forward and never goes back with it: a save made
 * after the clock was set back a year still comes after every save before it,
 * and Continue opens the shift played last. It only orders: time away is
 * measured from the stamp. The slots share one, and see every order they read.
 */
export class SaveOrder {
  private last = 0;

  /** The highest order seen or handed out so far. */
  get latest(): number {
    return this.last;
  }

  /** An order read from storage: the next one goes above it. A value that is no order is ignored. */
  see(order: number): void {
    if (usable(order) && order > this.last) this.last = Math.floor(order);
  }

  /** The order of a save stamped `now` (wall-clock ms). */
  next(now: number): number {
    const at = usable(now) ? Math.floor(now) : 0;
    this.last = Math.max(at, this.last + 1);
    return this.last;
  }
}

/**
 * Sorts two saves of one slot newest first: by time played (the tick), then,
 * for copies at the same tick, by order. Never by the stamp: a save made after
 * the clock was set back carries an older stamp than the one before it.
 */
export function newerFirst(a: Pick<SaveRecord, 'tick' | 'order' | 'savedAt'>, b: Pick<SaveRecord, 'tick' | 'order' | 'savedAt'>): number {
  return b.tick - a.tick || orderOf(b) - orderOf(a);
}

/** What a time card shows, read from the slot's index without opening the save. */
export interface CardInfo {
  seed: number;
  mode: number;
  /** What was ordered (content/plates.ts); missing on cards written before there was a choice: the donut. */
  plate?: number;
  tick: number;
  remaining: number;
  money: number;
  earned: number;
  /** Zones certified, the first included. */
  zones: number;
  /** Wall-clock milliseconds of the save (the card's last punch). */
  savedAt: number;
  /** The save's place among all saves (Continue opens the highest); missing on cards written before it existed: see orderOf. */
  order?: number;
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
  /**
   * The newest save cannot be used: it failed its checks, or it, or the slot's index, is lost or could not be read
   * (`why`, a short reason for the record). `kept`: a save that failed is there to be exported.
   */
  | { t: 'damaged'; info: CardInfo | null; why: string; kept: boolean }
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

/** A save as the slot's store holds it: it may be anything. */
interface Stored {
  part: Part;
  v: unknown;
}

/** What a read gives when the browser would not hand the value over: it may be there, and it may be good (D535). */
const UNREAD = Symbol('unread');

const asObject = (v: unknown): object | null => (v && typeof v === 'object' ? v : null);

export type LoadResult =
  | { t: 'empty' }
  | { t: 'ok'; restored: Restored; writer: SlotWriter }
  /** As on the card. `kept`: a save that failed is there to be set aside and exported (none is when only the index, or the record itself, is gone or unread). */
  | { t: 'damaged'; why: string; mainTick: number | null; backup: BackupOffer | null; kept: boolean }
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

/**
 * With no index to name the newest save, the one to set aside, as it is stored: of those that fail their checks the
 * one with the most play behind it, as far as that can still be read, a and b before the others (the newest is one of
 * the two). Null when none has failed.
 */
function failedOf(stored: readonly Stored[]): object | null {
  const bad = stored.filter((x) => asObject(x.v) !== null && damage(x.v) !== null);
  const newest = bad.filter((x) => x.part === 'a' || x.part === 'b');
  const played = (x: Stored): number => {
    const tick = (x.v as Partial<SaveRecord>).tick;
    return typeof tick === 'number' && Number.isFinite(tick) ? tick : -1;
  };
  return asObject((newest.length > 0 ? newest : bad).sort((x, y) => played(y) - played(x))[0]?.v);
}

/** Card details from an intact record's header. */
function infoOf(rec: SaveRecord): CardInfo | null {
  try {
    const h = envelopeOf(rec).sim as unknown as Record<string, unknown>;
    const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
    const certs = Array.isArray(h.zoneCert) ? (h.zoneCert as unknown[]).slice(1).filter((x) => x === 1).length : 0;
    const endTick = typeof h.endTick === 'number' && Number.isFinite(h.endTick) ? h.endTick : -1;
    return { seed: n(h.seed), mode: n(h.mode), plate: n(h.plate), tick: n(h.tick), remaining: n(h.remaining), money: n(h.money), earned: n(h.earned), zones: certs, savedAt: rec.savedAt, order: orderOf(rec), endTick };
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
  /** Where each save made here stands among all saves (shared by the slots of a page). */
  private readonly orders: SaveOrder;
  private readonly closing: ClosingCopies;
  /** The order of the closing copy left here, 0 for one that was there before, null once a newer save has taken it away. */
  private left: number | null = 0;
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

  constructor(slot: number, store: RecordStore | null, from: { rec: SaveRecord; part: 'a' | 'b'; meta: SlotMeta | null } | null, orders: SaveOrder = new SaveOrder(), closing: ClosingCopies = new ClosingCopies(null)) {
    this.slot = slot;
    this.store = store;
    this.orders = orders;
    this.closing = closing;
    this.main = from ? from.rec : null;
    this.mainPart = from ? from.part : null;
    this.stageTick = from?.meta?.stageTick ?? null;
    this.tenTick = from?.meta?.tenTick ?? null;
    this.sessionTick = from?.meta?.sessionTick ?? null;
    if (from) {
      this.maker.adopt(from.rec);
      // the next save comes after the one it continues, whatever the clock says now
      orders.see(orderOf(from.rec));
      if (from.meta) orders.see(orderOf(from.meta.card));
    }
  }

  get stored(): boolean {
    return this.store !== null;
  }

  /** A save is being made or written, or another waits behind it. */
  get busy(): boolean {
    return this.writing !== null || this.queuedRun !== null;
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

  /**
   * The page is being closed: a copy of the game as it is now is left where a page can still write. The slot's saves and
   * their backups stay as they are. A shift whose first save is not there yet gets none: it is a moment old, unless that
   * is because its saves fail. False when no copy was left.
   */
  leaveCopy(capture: () => SaveInput): boolean {
    if (!this.store || (!this.main && !this.trouble)) return false;
    const now = Date.now();
    const rec = this.maker.makeNow(capture(), now, this.orders.next(now));
    if (!this.closing.put(this.slot, rec)) return false;
    this.left = rec.order!;
    return true;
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
    // the stamp is the wall clock as it is (the card shows it; time away is measured from it); the
    // order comes after every save seen, so a clock set back never puts this save behind an older one
    const at = Date.now();
    try {
      rec = await this.maker.make(capture, at, this.orders.next(at));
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
    // (a save begun before the page was closed is older than the copy left then)
    if (this.left !== null && orderOf(rec) > this.left) {
      this.closing.drop(slot);
      this.left = null;
    }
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
  /** The order of every save made through these slots: above every order read from them so far. */
  readonly orders = new SaveOrder();
  private readonly closing: ClosingCopies;

  constructor(store: RecordStore | null, locks: LockProvider, closing: ClosingCopies = new ClosingCopies(null)) {
    this.store = store;
    this.locks = locks;
    this.closing = closing;
  }

  get available(): boolean {
    return this.store !== null;
  }

  /** A value as stored, null when there is none, and UNREAD when the browser would not hand it over (it is asked twice). */
  private async read(key: string): Promise<unknown> {
    if (!this.store) return null;
    for (let i = 0; i < 2; i++) {
      try {
        return await this.store.get(key);
      } catch {
        // once more: what stood in the way may be gone
      }
    }
    return UNREAD;
  }

  private async meta(slot: number): Promise<SlotMeta | null> {
    const v = await this.read(slotKey(slot, 'meta'));
    return isMeta(v) ? v : null;
  }

  /** The copy left when the slot's page was closed, while it is newer than the slot's newest save and this build can read it. */
  private newerCopy(slot: number, meta: SlotMeta): SaveRecord | null {
    const rec = this.closing.get(slot);
    if (!rec || orderOf(rec) <= orderOf(meta.card)) return null;
    this.orders.see(orderOf(rec));
    try {
      return unreadable(envelopeOf(rec).sim) ? null : rec;
    } catch {
      return null;
    }
  }

  /** The time card of one slot. */
  async card(slot: number): Promise<Card> {
    // read side by side: each read can wait behind a busy frame
    const [busy, aside, index] = await Promise.all([this.busyElsewhere(slot), this.read(slotKey(slot, 'damaged')), this.read(slotKey(slot, 'meta'))]);
    const hasDamaged = asObject(aside) !== null;
    if (!isMeta(index)) {
      const left = await this.withoutIndex(slot, index, aside);
      if (!left) return { slot, state: { t: 'empty' }, busy, hasDamaged };
      // its newest good save stands in
      const good = this.intact(left.stored);
      const info = good.length > 0 ? infoOf(good[0].rec) : null;
      return { slot, state: { t: 'damaged', info, why: left.why, kept: failedOf(left.stored) !== null }, busy, hasDamaged };
    }
    // every save made from now on comes after this slot's newest, whatever the clock says
    this.orders.see(orderOf(index.card));
    const copy = this.newerCopy(slot, index);
    const left = copy && infoOf(copy);
    if (left) return { slot, state: { t: 'ok', info: left }, busy, hasDamaged };
    const main = await this.read(slotKey(slot, index.main));
    const why = main === UNREAD ? 'unread' : damage(main);
    if (why) return { slot, state: { t: 'damaged', info: index.card, why, kept: asObject(main) !== null }, busy, hasDamaged };
    let env;
    try {
      env = envelopeOf(main as SaveRecord);
    } catch {
      return { slot, state: { t: 'damaged', info: index.card, why: 'header', kept: true }, busy, hasDamaged };
    }
    const no = unreadable(env.sim);
    if (no) return { slot, state: { t: 'foreign', info: index.card, why: no }, busy, hasDamaged };
    return { slot, state: { t: 'ok', info: index.card }, busy, hasDamaged };
  }

  async cards(): Promise<Card[]> {
    return Promise.all(Array.from({ length: SLOTS }, (_, i) => this.card(i + 1)));
  }

  /**
   * A slot whose index is of no use (`index`, as read; `aside`, the save set aside in it): the saves in it, and whether
   * something of it could not be read or the index alone is lost. Null when it is empty: all of it was read, and no
   * save is there, good or bad.
   */
  private async withoutIndex(slot: number, index: unknown, aside: unknown): Promise<{ stored: Stored[]; why: 'unread' | 'index' } | null> {
    const stored = await this.stored(slot);
    if ([index, aside, ...stored.map((x) => x.v)].includes(UNREAD)) return { stored, why: 'unread' };
    return stored.length > 0 ? { stored, why: 'index' } : null;
  }

  /** Every save stored in a slot other than the damaged copy, whatever its state. */
  private async stored(slot: number, except: Part | null = null): Promise<Stored[]> {
    const which = PARTS.filter((p) => p !== 'damaged' && p !== except);
    const values = await Promise.all(which.map((p) => this.read(slotKey(slot, p))));
    const all: Stored[] = which.map((part, i) => ({ part, v: values[i] }));
    all.push({ part: 'closing', v: this.closing.get(slot) });
    return all.filter((x) => x.v !== null);
  }

  /**
   * Those that pass their checks, newest first: by time played, then (copies at
   * the same tick) by order, never by the wall-clock stamp, which a clock set
   * back would turn around.
   */
  private intact(stored: readonly Stored[]): { part: Part; rec: SaveRecord }[] {
    const out: { part: Part; rec: SaveRecord }[] = [];
    for (const { part, v } of stored) if (damage(v) === null) out.push({ part, rec: v as SaveRecord });
    out.sort((x, y) => newerFirst(x.rec, y.rec));
    for (const p of out) this.orders.see(orderOf(p.rec));
    return out;
  }

  /** The save to set aside, as it is stored: the newest, which the index names, or (without one) see `failedOf`. Null when there is none. */
  private async failed(slot: number, meta: SlotMeta | null): Promise<object | null> {
    return meta ? asObject(await this.read(slotKey(slot, meta.main))) : failedOf(await this.stored(slot));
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
    const meta = await this.read(slotKey(slot, 'meta'));
    if (!isMeta(meta)) {
      const left = await this.withoutIndex(slot, meta, await this.read(slotKey(slot, 'damaged')));
      if (!left) return { t: 'empty' };
      return { t: 'damaged', why: left.why, mainTick: null, backup: await this.goodBackup(left.stored, worldFor), kept: failedOf(left.stored) !== null };
    }
    const copy = this.newerCopy(slot, meta);
    if (copy) {
      const restored = await restore(copy, worldFor).catch(() => null);
      if (restored) return { t: 'ok', restored, writer: new SlotWriter(slot, this.store, { rec: copy, part: meta.main, meta }, this.orders, this.closing) };
    }
    const main = await this.read(slotKey(slot, meta.main));
    const why = main === UNREAD ? 'unread' : damage(main);
    if (why) return { t: 'damaged', why, mainTick: meta.card.tick, backup: await this.goodBackup(await this.stored(slot, meta.main), worldFor), kept: asObject(main) !== null };
    const rec = main as SaveRecord;
    try {
      const no = unreadable(envelopeOf(rec).sim);
      if (no) return { t: 'foreign', why: no };
      const restored = await restore(rec, worldFor);
      return { t: 'ok', restored, writer: new SlotWriter(slot, this.store, { rec, part: meta.main, meta }, this.orders, this.closing) };
    } catch (e) {
      return { t: 'damaged', why: refusal(e, rec), mainTick: meta.card.tick, backup: await this.goodBackup(await this.stored(slot, meta.main), worldFor), kept: true };
    }
  }

  /** The newest backup that passes every check, or null. */
  private async goodBackup(stored: readonly Stored[], worldFor: (seed: number) => World | Promise<World>): Promise<BackupOffer | null> {
    for (const { part, rec } of this.intact(stored)) {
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
    const v = part === 'closing' ? this.closing.get(slot) : await this.read(slotKey(slot, part));
    if (damage(v) !== null) throw new SaveError('damaged', part);
    const rec = v as SaveRecord;
    const restored = await restore(rec, worldFor);
    const puts: Keyed[] = [];
    const meta = await this.meta(slot);
    // (an index that could not be read before may be read now, and name the very save this carries on from)
    const bad = meta?.main === part ? null : await this.failed(slot, meta);
    if (bad) puts.push({ ...bad, key: slotKey(slot, 'damaged') });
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
    this.closing.drop(slot);
    return { restored, writer: new SlotWriter(slot, this.store, { rec: stored, part: 'a', meta: newMeta }, this.orders, this.closing) };
  }

  /** Empty a slot: its save, every backup and any damaged copy. */
  async clear(slot: number): Promise<void> {
    if (!this.store) return;
    await this.store.commit([], [...PARTS.map((p) => slotKey(slot, p)), slotKey(slot, 'meta')]);
    this.closing.drop(slot);
  }

  /** A writer for a new shift in an empty slot. */
  fresh(slot: number): SlotWriter {
    const w = new SlotWriter(slot, this.store, null, this.orders, this.closing);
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
    // away, so its first Continue credits no crew time for those days. Its
    // order comes after every save here: it is the shift Continue opens next.
    const now = Date.now();
    const stored: SaveRecord = { ...rec, key: slotKey(slot, 'a'), savedAt: now, order: this.orders.next(now) };
    const meta: SlotMeta = { key: slotKey(slot, 'meta'), v: 1, main: 'a', stageTick: null, tenTick: null, sessionTick: null, card: cardOfRecord(stored) };
    await this.store.commit([stored, meta], PARTS.map((p) => slotKey(slot, p)));
    this.closing.drop(slot);
  }

  /** The slot's newest save that is intact, as a file, with the time played in it. */
  async exportFile(slot: number): Promise<{ text: string; tick: number } | null> {
    const meta = await this.meta(slot);
    const main = meta ? (this.newerCopy(slot, meta) ?? (await this.read(slotKey(slot, meta.main)))) : null;
    const rec = damage(main) === null ? (main as SaveRecord) : this.intact(await this.stored(slot))[0]?.rec;
    return rec ? { text: toFile(rec), tick: rec.tick } : null;
  }

  /**
   * A damaged save as a file, whatever is left of it: binary parts in base64,
   * everything else as stored. It cannot be imported; it can be looked at.
   */
  async exportDamaged(slot: number): Promise<string | null> {
    const aside = await this.read(slotKey(slot, 'damaged'));
    const v = aside === null ? await this.failed(slot, await this.meta(slot)) : asObject(aside);
    if (!v) return null;
    return JSON.stringify({ game: 'hold-the-sprinkles', kind: 'damaged-save', value: v }, (_k, x: unknown) => (x instanceof Uint8Array ? { base64: toBase64(x) } : x));
  }

  /**
   * Older saves written before slots existed ('slot1' and its backup) become
   * slot 1's newest save and session backup. Runs once; does nothing after.
   */
  async migrateLegacy(): Promise<boolean> {
    if (!this.store) return false;
    const old = asObject(await this.read('slot1'));
    if (!old || (await this.read(slotKey(1, 'meta'))) !== null) return false;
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

/**
 * Why an intact record (its sums all match) was refused when rebuilt. One
 * written by an earlier format or schema was not damaged: what it holds no
 * longer exists in this build (a level, a perk, a ticket) and could not be
 * brought forward, and the reason says so ('older ...').
 */
export function refusal(e: unknown, rec: SaveRecord): string {
  const reason = e instanceof SaveError ? e.message : 'restore';
  if (!(e instanceof SaveError) || e.reason === 'damaged') return reason;
  try {
    return olderSave(envelopeOf(rec).sim) ? `older ${reason}` : reason;
  } catch {
    return reason;
  }
}

function cardOfRecord(rec: SaveRecord): CardInfo {
  return infoOf(rec) ?? { seed: 0, mode: 0, tick: rec.tick, remaining: 0, money: 0, earned: 0, zones: 1, savedAt: rec.savedAt, order: orderOf(rec), endTick: -1 };
}
