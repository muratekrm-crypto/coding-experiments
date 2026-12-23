/**
 * Saved games: three slots, and one more that the game writes by itself.
 *
 *     const saves = new Saves({
 *       take: () => game?.save() ?? null,              // null: nobody is playing yet, so nothing is saved
 *       give: (state) => { game = loadGame(cars, state); },
 *       glance: () => ({ day, minute, money }),        // for the list of slots
 *       picture: () => lastPicture,                    // a small webp, png or jpeg as a data address, 40 kB at most
 *     });
 *     saves.registerView('hand', () => hand.view(), (kept) => hand.become(kept));
 *     saves.watch(document, window);                   // saves when the page is hidden or closed
 *     saves.begin();                                   // a new game has begun: nothing kept belongs to it
 *     saves.autosave();                                // after every finished action; it looks after the pace itself
 *
 *     await saves.list()                               // one `Entry` per slot, 'auto' first
 *     await saves.save('1')                            // the moment of the call, however long the writing takes
 *     await saves.load('1')                            // or load('1', { spare: true }) for the one before it
 *     await saves.remove('1')                          // with its spare
 *     await saves.export('1')                          // or 'now'. Text for the clipboard
 *     await saves.import(text, '2')                    // puts it into the slot, doesn't load it
 *     saves.on('notice', ({ text, level }) => …)       // something the player has to know
 *     saves.trouble                                    // the notice to keep showing: this game exists only in memory
 *
 * **Nothing here throws or rejects.** Whatever goes wrong comes back as `{ ok: false, notice }`, and
 * everything the player should hear about also arrives through `on('notice')`.
 *
 * `give` has to build the whole new game before it replaces the old one. If it throws, the old game
 * goes on and the spare is tried. Views get theirs after it, or `undefined` if the save knows nothing
 * of them. A view that registers after loading gets its share at once.
 *
 * **How a save can't get lost.** A slot has several cells. Writing never touches the last whole save:
 * it goes into an empty or broken cell, or over the oldest, and the one before stays as the spare. Every cell
 * carries a checksum, so half a save is recognised and passed over. Cells this game can't open (from
 * a newer version, for example) are never written over; two more cells are there for that case. All
 * places are always read together, so it doesn't matter which one worked last time.
 *
 * **What the title screen has to know.** A new game writes its autosaves over those of the last one: the
 * second of them ends it, unless it lies in a slot. Ask before that if 'auto' is held, and don't begin
 * anything without asking while `list` says 'unknown'.
 *
 * **When the state changes its shape:** raise `VERSION` in `src/sim/game.ts`, add the way from the
 * old one to `MIGRATIONS` below, and put a save of the old version into `tests/save/old/`.
 */
import { VERSION } from '../sim/index.ts';
import { Database, Memory, SmallStore, faultOf, isPicture, open, pack, seal, trim, unpack } from './storage.ts';
import type { Fault, Head, Place, PlaceName } from './storage.ts';

export type Slot = 'auto' | '1' | '2' | '3';
export const SLOTS: readonly Slot[] = ['auto', '1', '2', '3'];

/** What stands on the slot before it is opened. */
export interface Glance {
  day: number;
  minute: number;
  money: number;
}

export interface Entry {
  slot: Slot;
  /** `newer`: only a later version of the game can open it. `unknown`: a storage that should answer doesn't. */
  is: 'held' | 'empty' | 'newer' | 'damaged' | 'unknown';
  save: (Glance & { at: number; picture: string | null; place: PlaceName; size: number }) | null;
  /** The save before it, if that can be opened. */
  spare: (Glance & { at: number }) | null;
}

export interface Notice {
  code: keyof typeof WORDS;
  /** `warn`: the player can lose something and may want to act. */
  level: 'aside' | 'warn';
  text: string;
  slot?: Slot;
  why?: Fault;
}

export type Failed = { ok: false; notice: Notice };
export type Saved = { ok: true; slot: Slot; place: PlaceName; size: number; ms: number } | Failed;
/** `spare`: it isn't the last save, but the one before it. */
export type Loaded = { ok: true; slot: Slot; spare: boolean } | Failed;
export type Exported = { ok: true; text: string } | Failed;
export type Removed = { ok: true } | Failed;

export interface Heard {
  saved: Extract<Saved, { ok: true }>;
  loaded: Extract<Loaded, { ok: true }>;
  removed: Slot;
  notice: Notice;
}

type State = Record<string, unknown>;
/** Everything in a save. Both are plain JSON, and a migration may change either. */
export interface Kept {
  state: State;
  view: State;
}

/** `MIGRATIONS[1]` turns a save of version 1 into one of version 2. They run one after the other. */
export type Migrations = Readonly<Record<number, (kept: Kept) => void>>;
export const MIGRATIONS: Migrations = {};

export interface SavesOptions {
  /** The state of the running game as JSON, or null if there is none. */
  take(): string | null;
  give(state: string): void;
  glance(): Glance;
  picture?(): string | null;
  version?: number;
  migrations?: Migrations;
  /** Best first. Memory comes after all of them by itself. */
  places?: readonly Place[];
  /** The shortest time between two autosaves, and how long a place that didn't answer is left alone. In ms. */
  every?: number;
  rest?: number;
}

interface View {
  get(): unknown;
  set(kept: unknown): void;
}

interface Cell {
  slot: Slot;
  key: string;
  place: Place;
  is: 'missing' | 'broken' | 'newer' | 'whole';
  head: Head | null;
  body: string;
  size: number;
  /** Never to be written over: whole, but not for this version of the game. */
  shut: boolean;
}

/** One moment of the game, before it is packed. */
interface Draft {
  slot: Slot;
  head: Head;
  body: string;
}

const CELLS = ['a', 'b', 'c', 'd'] as const;
/** What to tell first if every place failed for another reason: what the player can do most about. */
const GRAVITY: readonly Fault[] = ['full', 'slow', 'broken', 'blocked'];

const keysOf = (slot: Slot) => CELLS.map((cell) => `${slot}/${cell}`);
const byAge = (a: Cell, b: Cell) => b.head!.at - a.head!.at;
const plain = (cell: Cell) => cell.is === 'whole' && !cell.shut;

/** The cell the next save goes into: an empty one while there are fewer than two saves, then the older. */
function next(cells: readonly Cell[]): Cell {
  const held = cells.filter(plain).sort(byAge);
  if (held.length >= 2) return held.at(-1)!;
  const free = cells.find(({ is }) => is === 'missing' || is === 'broken');
  // All four full with at most one save of ours: this has never been seen, but the last save stays even then.
  return free ?? cells.filter(({ shut, head }) => shut && head !== null).sort(byAge).at(-1) ?? cells.find(({ shut }) => shut)!;
}

export class Saves {
  readonly #game: SavesOptions;
  readonly #version: number;
  readonly #migrations: Migrations;
  readonly #places: readonly Place[];
  readonly #memory = new Memory();
  readonly #every: number;
  readonly #rest: number;

  readonly #views = new Map<string, View>();
  /** Shares of views that haven't registered since loading. They are saved again as they are. */
  #unclaimed: State = {};
  #listeners: readonly { type: keyof Heard; fn: (what: never) => void }[] = [];

  /** Writing and reading happen one after the other. */
  #queue: Promise<unknown> = Promise.resolve();
  /** The highest time given to a save so far, and all those given by this tab. */
  #last = 0;
  readonly #mine = new Set<number>();
  /** Saves that `give` refused, by slot and time. */
  readonly #refused = new Set<string>();
  readonly #resting = new Map<Place, number>();
  #second: Fault | null = null;
  #trouble: Notice | null = null;

  #timer: ReturnType<typeof setTimeout> | null = null;
  #lastAuto = -Infinity;
  #writingAuto = false;
  /** What was in the last autosave that is safe, so that closing a hidden page doesn't write it again. */
  #safe = '';

  constructor(options: SavesOptions) {
    this.#game = options;
    this.#version = options.version ?? VERSION;
    this.#migrations = options.migrations ?? MIGRATIONS;
    this.#places = options.places ?? [new Database(), new SmallStore()];
    this.#every = options.every ?? 5000;
    this.#rest = options.rest ?? 30_000;
  }

  /** Something that has to be shown until it is over: the game is kept in memory only. */
  get trouble(): Notice | null {
    return this.#trouble;
  }

  /** Adds something that isn't part of the rules but of the moment. `get` returns plain JSON. */
  registerView(name: string, get: () => unknown, set: (kept: unknown) => void): () => void {
    const view: View = { get, set };
    this.#views.set(name, view);
    if (name in this.#unclaimed) {
      const kept = this.#unclaimed[name];
      delete this.#unclaimed[name];
      this.#giveView(view, kept);
    }
    return () => {
      if (this.#views.get(name) === view) this.#views.delete(name);
    };
  }

  /** Tells all views that a game begins of which nothing is kept. Loading does this by itself. */
  begin(): void {
    this.#unclaimed = {};
    for (const view of this.#views.values()) this.#giveView(view, undefined);
  }

  on<T extends keyof Heard>(type: T, fn: (what: Heard[T]) => void): () => void {
    const listener = { type, fn: fn as (what: never) => void };
    this.#listeners = [...this.#listeners, listener];
    return () => {
      this.#listeners = this.#listeners.filter((other) => other !== listener);
    };
  }

  /** Saves this very moment. The promise tells when it is safe. */
  async save(slot: Slot): Promise<Saved> {
    const began = performance.now();
    const draft = this.#draft(slot);
    if ('notice' in draft) return { ok: false, notice: draft.notice };
    return this.#line(() => this.#put(draft, began));
  }

  /** To be called after every finished action. It saves now or, if the last time was just before, a little later. */
  autosave(): void {
    if (this.#timer !== null) return;
    const wait = this.#writingAuto ? this.#every : this.#lastAuto + this.#every - performance.now();
    if (wait > 0) {
      this.#timer = setTimeout(() => {
        this.#timer = null;
        this.autosave();
      }, wait);
      return;
    }
    void this.#auto();
  }

  /** Saves automatically whenever the page is hidden, which is also the last thing heard before it closes. */
  watch(document: Document, window: Window): () => void {
    const hidden = () => {
      if (document.visibilityState === 'hidden') this.#leaving();
    };
    const closing = () => this.#leaving();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', closing);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', closing);
    };
  }

  list(): Promise<Entry[]> {
    return this.#line(async () => {
      const { cells, fault } = await this.#gather(SLOTS);
      const entries = SLOTS.map((slot) => this.#entry(slot, cells.filter((cell) => cell.slot === slot), fault));
      if (fault !== null && entries.some(({ is }) => is === 'unknown')) this.#tell('unreachable', { why: fault });
      return entries;
    });
  }

  load(slot: Slot, { spare = false } = {}): Promise<Loaded> {
    return this.#line(async () => {
      const { cells, fault } = await this.#gather([slot]);
      const known = this.#newestFirst(cells);
      const about = { slot, ...(fault === null ? {} : { why: fault }) };
      const foreign = cells.some(({ is, head }) => is === 'newer' && head === null);
      if (known.length === 0) {
        if (fault !== null) return this.#fail('unreachable', about);
        return this.#fail(foreign ? 'newer' : cells.some(({ is }) => is === 'broken') ? 'damaged' : 'empty', { slot });
      }
      if (known[0]!.is === 'newer' && !spare) return this.#fail('newer', { slot });

      const tried = known.slice(spare ? 1 : 0).filter(({ is }) => is === 'whole');
      for (const cell of tried) {
        const kept = await this.#read(cell);
        if (kept === null || !this.#give(kept)) {
          this.#refused.add(`${slot} ${cell.head!.at}`);
          continue;
        }
        const older = cell !== known[0];
        const passedOver = !spare && (older || cells.some(({ is }) => is === 'broken'));
        if (passedOver) this.#tell('spare', { slot }, cell.head!);
        else if (!spare && (fault !== null || foreign)) this.#tell('older', about);
        const loaded = { ok: true, slot, spare: older || passedOver } as const;
        this.#emit('loaded', loaded);
        return loaded;
      }
      return this.#fail(tried.length === 0 ? 'nospare' : 'unfit', { slot });
    });
  }

  /** Takes the slot's save and its spare away, wherever they are. */
  remove(slot: Slot): Promise<Removed> {
    return this.#line(async () => {
      let stuck: Fault | null = null;
      for (const place of [...this.#places, this.#memory]) {
        try {
          await place.remove(keysOf(slot));
        } catch (error) {
          // Where nobody lets us in there is nothing to take away.
          if (faultOf(error) !== 'blocked') stuck = faultOf(error);
        }
      }
      if (slot === 'auto') this.#safe = '';
      if (stuck !== null) return this.#fail('stuck', { slot, why: stuck });
      this.#emit('removed', slot);
      return { ok: true };
    });
  }

  /** The save of a slot, or the running game, as one long line of text. */
  async export(what: Slot | 'now'): Promise<Exported> {
    if (what === 'now') {
      const draft = this.#draft('auto');
      return 'notice' in draft ? { ok: false, notice: draft.notice } : { ok: true, text: await this.#text(draft.head, draft.body) };
    }
    return this.#line(async () => {
      const { cells, fault } = await this.#gather([what]);
      const cell = this.#newestFirst(cells)[0];
      if (cell !== undefined) return { ok: true, text: await this.#text(cell.head!, cell.body) };
      if (fault !== null) return this.#fail('unreachable', { slot: what, why: fault });
      return this.#fail(cells.some(({ is }) => is === 'broken') ? 'damaged' : 'empty', { slot: what });
    });
  }

  /** Puts a pasted save into a slot. What was there becomes the spare. */
  async import(pasted: string, slot: Slot): Promise<Saved> {
    const began = performance.now();
    const opened = open(trim(pasted));
    if (opened.is === 'broken') return this.#fail('nosave', {});
    if (opened.is === 'foreign' || opened.head.v > this.#version) return this.#fail('newer', {});
    const { head, body } = opened;
    try {
      const raw = head.packed ? await unpack(body) : body;
      return await this.#line(() => this.#put({ slot, head: { ...head, at: this.#moment(), packed: false }, body: raw }, began));
    } catch {
      return this.#fail('nosave', {});
    }
  }

  // -------------------------------------------------------------------------------------------
  // Writing
  // -------------------------------------------------------------------------------------------

  #line<T>(work: () => Promise<T>): Promise<T> {
    const done = this.#queue.then(work);
    this.#queue = done.catch(() => {});
    return done;
  }

  #moment(): number {
    // The fraction tells it from what another tab saves in the same millisecond.
    this.#last = Math.max(Date.now() + Math.random(), this.#last + 1);
    this.#mine.add(this.#last);
    return this.#last;
  }

  /** Everything there is to save, as it is right now. */
  #draft(slot: Slot): Draft | Failed {
    try {
      const state = this.#game.take();
      if (state === null) return { ok: false, notice: this.#notice('nogame', {}) };
      const view: State = { ...this.#unclaimed };
      for (const [name, { get }] of this.#views) {
        try {
          const kept = get();
          JSON.stringify(kept);
          view[name] = kept;
        } catch (error) {
          // Where somebody stood is not worth losing a whole game for.
          this.#later(error);
        }
      }
      const { day, minute, money } = this.#game.glance();
      const head = { v: this.#version, at: this.#moment(), day, minute, money, picture: this.#picture(), packed: false };
      return { slot, head, body: `${JSON.stringify(view)}\n${state}` };
    } catch (error) {
      this.#later(error);
      return this.#fail('unsaved', { slot });
    }
  }

  #picture(): string | null {
    try {
      const picture = this.#game.picture?.() ?? null;
      return isPicture(picture) ? picture : null;
    } catch (error) {
      this.#later(error);
      return null;
    }
  }

  async #text(head: Head, body: string): Promise<string> {
    const packed = head.packed ? body : await pack(body);
    return seal({ ...head, packed: packed !== null }, packed ?? body);
  }

  /** Where a save has to go so that the last one stays. Null if a later one of ours is there already. */
  #aim(cells: readonly Cell[], head: Head): { cell: Cell; head: Head } | null {
    const newest = Math.max(0, ...cells.map((cell) => cell.head?.at ?? 0));
    if (newest < head.at) return { cell: next(cells), head };
    // The page was hidden while this one was still waiting, or this one was written as the page was hidden.
    if (this.#mine.has(newest)) return null;
    // Somebody has turned the clock back, or another tab was quicker.
    this.#last = Math.max(this.#last, newest);
    return { cell: next(cells), head: { ...head, at: this.#moment() } };
  }

  /** Tries one place after the other. */
  async #put(draft: Draft, began: number): Promise<Saved> {
    const { slot } = draft;
    const packed = await pack(draft.body);
    const head = { ...draft.head, packed: packed !== null };
    const body = packed ?? draft.body;
    const faults: Fault[] = [];
    for (const place of [...this.#places, this.#memory]) {
      if (this.#rests(place)) {
        faults.push('slow');
        continue;
      }
      try {
        const cells = await this.#cells(place, slot);
        const aim = this.#aim(cells, head);
        let size = 0;
        if (aim !== null) {
          const text = seal(aim.head, body);
          size = text.length;
          await place.write(aim.cell.key, text);
        }
        if (slot === 'auto' && place !== this.#memory) this.#safe = draft.body;
        const saved = { ok: true, slot, place: place.name, size, ms: performance.now() - began } as const;
        this.#emit('saved', saved);
        this.#told(place, faults, slot); // Last, because it matters more.
        if (place !== this.#memory) {
          if (aim !== null) await this.#tidy(slot, place, aim.head.at, cells.filter((cell) => cell !== aim.cell));
          await this.#rescue(place);
        }
        return saved;
      } catch (error) {
        faults.push(this.#fault(place, error));
      }
    }
    return this.#fail('unsaved', { slot }); // Memory doesn't fail, but the compiler can't know.
  }

  /** Waiting for a place that doesn't answer costs seconds, so for a while nobody asks it. */
  #rests(place: Place): boolean {
    return performance.now() < (this.#resting.get(place) ?? 0);
  }

  #fault(place: Place, error: unknown): Fault {
    const fault = faultOf(error);
    if (fault === 'slow') this.#resting.set(place, performance.now() + this.#rest);
    return fault;
  }

  /** Says once where saves go now, if it isn't where they should. */
  #told(place: Place, faults: readonly Fault[], slot: Slot): void {
    const why = GRAVITY.find((fault) => faults.includes(fault));
    if (place === this.#memory) {
      if (this.#trouble?.why === why) return;
      this.#trouble = this.#tell(why === 'full' ? 'full' : why === 'slow' ? 'slow' : 'blocked', { slot, why: why ?? 'blocked' });
    } else if (place === this.#places[0] || why === undefined) {
      this.#second = null;
    } else if (why !== 'blocked' && this.#second !== why) {
      // A browser that has only the small store is no news, and nothing is wrong with it.
      this.#second = why;
      this.#tell('second', { slot, why });
    }
  }

  /** Takes away what is older than the spare, in the other places too. The room is theirs to give. */
  async #tidy(slot: Slot, written: Place, at: number, others: readonly Cell[]): Promise<void> {
    const cells = [...others];
    for (const place of [...this.#places, this.#memory]) {
      if (place === written || this.#rests(place)) continue;
      cells.push(...await this.#cells(place, slot).catch(() => []));
    }
    // The same save may lie elsewhere too, and it is no spare of itself. Memory is no place for a spare.
    const spare = cells.filter((cell) => plain(cell) && cell.head!.at < at && cell.place !== this.#memory).sort(byAge)[0];
    if (spare === undefined) return;
    for (const cell of cells) {
      if (plain(cell) && cell.head!.at < spare.head!.at) await cell.place.remove([cell.key]).catch(() => {});
    }
  }

  /** What is only in memory moves to the first place that works again. */
  async #rescue(place: Place): Promise<void> {
    try {
      for (const slot of SLOTS) {
        const held = (await this.#cells(this.#memory, slot)).filter(({ is }) => is !== 'missing').sort(byAge).reverse();
        for (const cell of held) {
          const aim = this.#aim(await this.#cells(place, slot), cell.head!);
          if (aim !== null) await place.write(aim.cell.key, seal(aim.head, cell.body));
          await this.#memory.remove([cell.key]);
        }
      }
      if (this.#trouble !== null) {
        this.#trouble = null;
        this.#tell('safe', {});
      }
    } catch {
      // It stays in memory, and so does the notice.
    }
  }

  async #auto(): Promise<void> {
    this.#lastAuto = performance.now();
    this.#writingAuto = true;
    try {
      await this.save('auto');
    } finally {
      this.#writingAuto = false;
    }
  }

  /**
   * The page may be gone in a moment. localStorage answers before that; whether IndexedDB does is
   * luck, but it has more room, so both are tried. Unpacked, because packing takes too long.
   */
  #leaving(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    const draft = this.#draft('auto');
    if ('notice' in draft || draft.body === this.#safe) return;
    let { head } = draft;
    const small = this.#places.find((place) => place instanceof SmallStore);
    if (small instanceof SmallStore) {
      try {
        const aim = this.#aim(this.#sort(small, 'auto', small.readNow(keysOf('auto'))), head);
        if (aim !== null) {
          small.writeNow(aim.cell.key, seal(aim.head, draft.body));
          head = aim.head;
          this.#safe = draft.body;
        }
      } catch {
        // The usual way below says what is wrong, if anybody is still there to hear it.
      }
    }
    void this.#line(() => this.#put({ ...draft, head }, performance.now()));
  }

  // -------------------------------------------------------------------------------------------
  // Reading
  // -------------------------------------------------------------------------------------------

  #sort(place: Place, slot: Slot, texts: readonly (string | null)[]): Cell[] {
    return keysOf(slot).map((key, i) => {
      const text = texts[i] ?? null;
      const cell: Cell = { slot, key, place, is: 'missing', head: null, body: '', size: text?.length ?? 0, shut: false };
      if (text === null) return cell;
      const opened = open(text);
      if (opened.is === 'broken') return { ...cell, is: 'broken' };
      // Its time can't be read, but it was written by a game that came after this one.
      if (opened.is === 'foreign') return { ...cell, is: 'newer', shut: true };
      const { head, body } = opened;
      const newer = head.v > this.#version;
      if (head.at < Number.MAX_SAFE_INTEGER) this.#last = Math.max(this.#last, head.at);
      return { ...cell, is: newer ? 'newer' : 'whole', head, body, shut: newer || this.#refused.has(`${slot} ${head.at}`) };
    });
  }

  async #cells(place: Place, slot: Slot): Promise<Cell[]> {
    return this.#sort(place, slot, await place.read(keysOf(slot)));
  }

  /** All cells of these slots, wherever they are, and what kept us from seeing more. */
  async #gather(slots: readonly Slot[]): Promise<{ cells: Cell[]; fault: Fault | null }> {
    const cells: Cell[] = [];
    let fault: Fault | null = null;
    const keys = slots.flatMap(keysOf);
    for (const place of [...this.#places, this.#memory]) {
      try {
        const texts = await place.read(keys);
        slots.forEach((slot, i) => cells.push(...this.#sort(place, slot, texts.slice(i * CELLS.length))));
      } catch (error) {
        const found = this.#fault(place, error);
        if (found !== 'blocked') fault = found;
      }
    }
    return { cells, fault };
  }

  /** Everything that is whole. The same save may lie in two places and counts once. */
  #newestFirst(cells: readonly Cell[]): Cell[] {
    const seen = new Set<number>();
    return cells.filter(({ head }) => head !== null).sort(byAge)
      .filter(({ head }) => !seen.has(head!.at) && seen.add(head!.at));
  }

  #entry(slot: Slot, cells: readonly Cell[], fault: Fault | null): Entry {
    const [first, ...more] = this.#newestFirst(cells);
    const spare = more.find(({ is }) => is === 'whole');
    const glance = ({ at, day, minute, money }: Head) => ({ at, day, minute, money });
    const foreign = cells.some(({ is, head }) => is === 'newer' && head === null);
    const broken = cells.some(({ is }) => is === 'broken');
    return {
      slot,
      is: first !== undefined ? (first.is === 'newer' ? 'newer' : 'held')
        : fault !== null ? 'unknown' : foreign ? 'newer' : broken ? 'damaged' : 'empty',
      save: first === undefined ? null : { ...glance(first.head!), picture: first.head!.picture, place: first.place.name, size: first.size },
      spare: spare === undefined ? null : glance(spare.head!),
    };
  }

  /** Unpacks a save and brings it up to date. Null if that doesn't work. */
  async #read({ head, body }: Cell): Promise<Kept | null> {
    try {
      const raw = head!.packed ? await unpack(body) : body;
      const cut = raw.indexOf('\n');
      const kept: Kept = { view: JSON.parse(raw.slice(0, cut)) as State, state: JSON.parse(raw.slice(cut + 1)) as State };
      for (let v = head!.v; v < this.#version; v++) {
        const migrate = this.#migrations[v];
        if (migrate === undefined) throw new Error(`Nobody knows how to turn a save of version ${v} into one of version ${v + 1}`);
        migrate(kept);
        kept.state.v = v + 1;
      }
      return kept;
    } catch (error) {
      this.#later(error);
      return null;
    }
  }

  #give({ state, view }: Kept): boolean {
    try {
      this.#game.give(JSON.stringify(state));
    } catch (error) {
      this.#later(error);
      return false;
    }
    this.#unclaimed = { ...view };
    for (const [name, one] of this.#views) {
      delete this.#unclaimed[name];
      this.#giveView(one, view[name]);
    }
    return true;
  }

  #giveView(view: View, kept: unknown): void {
    try {
      view.set(kept);
    } catch (error) {
      this.#later(error);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Telling
  // -------------------------------------------------------------------------------------------

  /** Somebody else's mistake: it must not stop a save, but whoever made it should see it. */
  #later(error: unknown): void {
    console.warn('While saving or loading:', error);
  }

  #emit<T extends keyof Heard>(type: T, what: Heard[T]): void {
    for (const { type: wanted, fn } of this.#listeners) {
      if (wanted !== type) continue;
      try {
        (fn as (what: Heard[T]) => void)(what);
      } catch (error) {
        this.#later(error);
      }
    }
  }

  #notice(code: Notice['code'], about: Partial<Notice>, head?: Glance): Notice {
    const { level, text } = WORDS[code];
    return { ...about, code, level, text: head === undefined ? text : `${text} ${when(head)}` };
  }

  #tell(code: Notice['code'], about: Partial<Notice>, head?: Glance): Notice {
    const notice = this.#notice(code, about, head);
    this.#emit('notice', notice);
    return notice;
  }

  #fail(code: Notice['code'], about: Partial<Notice>): Failed {
    return { ok: false, notice: this.#tell(code, about) };
  }
}

const when = ({ day, minute }: Glance) =>
  `Day ${day}, ${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}.`;

const KEEP = 'You can go on playing, but this game is gone when you close the tab. To keep it, copy it out as text.';

/** What the player reads. */
const WORDS = {
  blocked: { level: 'warn', text: `Your browser doesn’t let the game save anything. ${KEEP}` },
  full: { level: 'warn', text: `There is no room left to save. ${KEEP} Or make some room, and it will be saved by itself.` },
  slow: { level: 'warn', text: `The browser’s storage doesn’t answer. ${KEEP}` },
  safe: { level: 'aside', text: 'Saving works again. Nothing was lost.' },
  second: { level: 'aside', text: 'The usual place for saves doesn’t work right now, so this one went into another. It is safe.' },
  unsaved: { level: 'warn', text: 'The game could not be saved. The last save is still there.' },
  nogame: { level: 'aside', text: 'There is no game to save yet.' },
  empty: { level: 'aside', text: 'Nothing is saved here.' },
  spare: { level: 'warn', text: 'A save here was damaged. This is the last good one:' },
  nospare: { level: 'aside', text: 'There is no earlier save here.' },
  older: { level: 'warn', text: 'Not all saved games can be read right now. There may be a later one than this.' },
  damaged: { level: 'warn', text: 'This save is damaged and can’t be opened, and there is none before it.' },
  newer: { level: 'warn', text: 'This save comes from a newer version of the game. It is safe, but only that version can open it.' },
  unfit: { level: 'warn', text: 'This save can’t be opened. Nothing in it was changed.' },
  unreachable: { level: 'warn', text: 'The browser’s storage doesn’t answer, so saved games can’t be shown. They are not lost. Try again in a moment.' },
  stuck: { level: 'warn', text: 'This save could not be taken away. Try again in a moment.' },
  nosave: { level: 'warn', text: 'This is not a complete saved game. Copy the whole text, from the first letter to the last.' },
} as const satisfies Record<string, { level: 'aside' | 'warn'; text: string }>;
