/**
 * What the rest of the game knows about saving, as `ctx.save`: the shops there are, the one that is open, and what one can
 * do with them. Nothing here throws, and the game waits for none of it.
 */
import { signal, type ReadonlySignal } from '@preact/signals';
import type { Ctx } from '../app';
import type { NewGame, Sim, WorldState } from '../sim/types';
import { encode, encodeNow, SaveError } from './codec';
import type { Returned } from './fit';
import { cleanName, factsOf, isPicture, LONGEST_NAME, type Header, type Occasion } from './header';
import { createLibrary, type Copy, type Library, type SavedShop } from './library';
import { revive, type Revived } from './revive';
import { goodsReturned, LEFT_ALONE, NOT_LASTING, olderCopy, otherPage, REASONS, type SaveReason } from './words';

export const MOST_SHOPS = 5;
const USUAL_NAME = 'D. Quill · Provisions';

export type SaveResult<T = Record<never, never>> = { ok: false; reason: SaveReason } | ({ ok: true } & T);

/** What had to be done to a shop to open it. */
export interface Repair {
  shop: string;
  /** The copy that was opened, if it was not the latest one because that was damaged. */
  from: Header | null;
  /** What no longer fitted into this build, or null. */
  returned: Returned | null;
  /** One sentence. It was on a slip already. */
  words: string;
}

export interface LastWrite {
  /** `failed`: this copy is nowhere. The game goes on, and tries again at the next occasion. */
  state: 'none' | 'busy' | 'done' | 'failed';
  /** When it was done, in milliseconds since 1970; 0 before. */
  at: number;
  /** Where it is: 'indexed_db', 'local_storage', 'memory'. */
  place: string | null;
  /** False if it is gone when the page is closed. */
  lasts: boolean;
  /** Characters. */
  size: number;
  /** Milliseconds: the longest time for which this write kept the page from drawing. */
  longest: number;
}

export interface Saves {
  /** Resolves when all places in this browser were looked into. */
  readonly ready: Promise<void>;
  /** Five, or one more after `otherPage`; the one that was begun first comes first. Headers only, so it costs nothing to show them. */
  readonly shops: ReadonlySignal<readonly SavedShop[]>;
  /** The id of the shop that is open and being saved, or null: then nothing is saved. */
  readonly current: ReadonlySignal<string | null>;
  readonly last: ReadonlySignal<LastWrite>;
  /** Set when opening a shop repaired something, null after an ordinary one. */
  readonly repaired: ReadonlySignal<Repair | null>;

  /** Begins a shop and saves it at once. Without a `game` it is the one that is on the screen already. */
  begin(options?: { name?: string; game?: NewGame; prepare?: (sim: Sim) => void }): Promise<SaveResult<{ shop: string }>>;
  /** Opens the latest good copy, or the one with this `count` out of `copies`. What is open now is saved first. */
  load(shop: string, count?: number): Promise<SaveResult<{ repair: Repair | null }>>;
  /** After a new build has replaced the page: opens the shop where the player stood. False if there is none. */
  comeBack(): Promise<boolean>;
  /** Without asking anybody: back where one stood, or into the shop that was open last, or a new one. */
  goOn(): Promise<void>;
  /** True when the open shop is safe. Not needed for anything but peace of mind: it is saved by itself. */
  now(): Promise<boolean>;
  rename(name: string): Promise<boolean>;
  remove(shop: string): Promise<SaveResult>;
  /** One long word of letters, digits, `-`, `_` and `.`, to be kept anywhere. */
  exportText(shop: string): Promise<SaveResult<{ text: string }>>;
  /** Adds the shop to the others, without opening it. Spaces and line breaks in the text do no harm. */
  importText(text: string): Promise<SaveResult<{ shop: string }>>;
  /**
   * For the renderer: the latest view of the open shop, a JPEG of about 320 × 180 as `data:image/jpeg;base64,…`. It
   * goes into the header from the next save on, so just before the evening and at the full hour are good moments.
   */
  setPicture(picture: string | null): void;
}

/** What only the module needs. */
export interface SavesInside extends Saves {
  readonly library: Library;
  /** The world on the screen was replaced, by us or by somebody else. */
  worldChanged(): void;
  /** Takes the state now, between two ticks, and writes it in small steps. */
  save(why: Occasion): Promise<boolean>;
  /** The page is hidden or closed, and this may be the last line of code that runs. */
  leave(): void;
  /** The open shop as a line of text, at once. */
  snapshot(): string | null;
}

export interface SavesOptions {
  ctx: Pick<Ctx, 'sim' | 'load' | 'newGame' | 'log'>;
  /** Shows a sentence to the player. */
  say(words: string): void;
  /** Lets the page draw. */
  rest(): Promise<void>;
  /** Opens the places and adds them to the library. */
  open(library: Library): Promise<void>;
  /** The shop that the page before this one had open, if a new build has replaced it: hot.ts. */
  takeShopLeft?(): string | null;
  /** Warns the player if nothing outlives the page. */
  warns: boolean;
  /** The clock on the wall, in milliseconds since 1970. */
  now?: () => number;
}

interface OpenShop extends Pick<Header, 'shop' | 'name' | 'begun' | 'count' | 'picture'> {
  /** The state that is safe, or is on its way there; empty if there is none. */
  json: string;
  /** What others have written after this moment is not in our state. */
  since: number;
}

interface Job {
  header: Header;
  json: string;
  open: OpenShop;
  /** Milliseconds it took to write the state down. */
  taken: number;
  tell: ((isSafe: boolean) => void)[];
}

export function createSaves({ ctx, say, rest, open, takeShopLeft = () => null, warns, now = Date.now }: SavesOptions): SavesInside {
  const library = createLibrary(now);
  const current = signal<string | null>(null);
  const repaired = signal<Repair | null>(null);
  const lastWrite = signal<LastWrite>({ state: 'none', at: 0, place: null, lasts: false, size: 0, longest: 0 });
  const ready = open(library).catch((error: unknown) => ctx.log.error('save.open', error));
  let shop: OpenShop | null = null;
  /** True while we put another world on the screen ourselves. */
  let isOurs = false;
  /** The first one is being written. */
  const jobs: Job[] = [];
  /** The state that was written in the last moment the page went out of sight. */
  let noted = '';
  let hasWarned = false;

  function setOpen(opened: OpenShop | null): void {
    shop = opened;
    current.value = opened?.shop ?? null;
  }

  function show(replace: () => void): void {
    isOurs = true;
    try {
      replace();
    } finally {
      isOurs = false;
    }
  }

  /* ---------------------------------------------------------------- writing */

  function headerNow(of: OpenShop, why: Occasion, state: WorldState = ctx.sim.state): Header {
    const { shop: id, name, begun, picture } = of;
    return { ...factsOf(state), shop: id, name, begun, picture, at: now(), count: ++of.count, why };
  }

  function save(why: Occasion, isRenamed = false): Promise<boolean> {
    if (!shop) return Promise.resolve(false);
    // The one step that has to see the state as a whole. Everything after it works on this text.
    const start = performance.now();
    const json = JSON.stringify(ctx.sim.state);
    const taken = performance.now() - start;
    const last = jobs.at(-1);
    if (json === shop.json && !isRenamed) {
      if (last?.json === json) return new Promise((resolve) => last.tell.push(resolve));
      return Promise.resolve(true);
    }
    shop.json = json;
    const job: Job = { header: headerNow(shop, why), json, open: shop, taken, tell: [] };
    if (last && jobs.length > 1 && last.open === shop) {
      // It has not begun yet, because the place is slow: only the latest state is worth writing.
      jobs.pop();
      job.tell.push(...last.tell);
      if (last.header.why === 'evening') job.header.why = 'evening';
    }
    jobs.push(job);
    if (jobs.length === 1) void writeAll();
    return new Promise((resolve) => job.tell.push(resolve));
  }

  async function writeAll(): Promise<void> {
    for (let job = jobs[0]; job; job = jobs[0]) {
      const isSafe = await write(job);
      // First out of the line, then the answers: whoever asks after that is not told by this job any more.
      jobs.shift();
      for (const tell of job.tell) tell(isSafe);
    }
  }

  /**
   * The same shop may be open on two pages, and both go on from the same copy. Who notices it first, on writing, makes a
   * shop of its own out of its state, so that both are there. False if this copy is not worth it: the shop has gone on
   * elsewhere, and here somebody only had a look at an old page.
   */
  async function makeWay({ header, open: of }: Job): Promise<boolean> {
    const others = await library.fromOthers(of.shop, of.since);
    if (others.some(({ why }) => why !== 'left')) {
      if (header.why === 'left') {
        of.json = '';
        return false;
      }
      const name = `${of.name.replace(/ \d+$/, '').slice(0, LONGEST_NAME - 4)} ${library.shops.peek().length + 1}`;
      Object.assign(of, { shop: newId(), name, begun: now() });
      if (shop === of) current.value = of.shop;
      say(otherPage(name));
    }
    // Ours is the latest copy, even if they had a look and left in between.
    const count = Math.max(header.count, ...others.map((other) => other.count + 1));
    of.count = Math.max(of.count, count);
    Object.assign(header, { shop: of.shop, name: of.name, begun: of.begun, count });
    return true;
  }

  async function write(job: Job): Promise<boolean> {
    if (!(await makeWay(job))) return false;
    const { header, json, open: of, taken } = job;
    lastWrite.value = { ...lastWrite.peek(), state: 'busy' };
    let longest = taken;
    let since = performance.now();
    const step = async () => {
      longest = Math.max(longest, performance.now() - since);
      await rest();
      since = performance.now();
    };
    let isSafe = false;
    try {
      await step();
      const text = await encode(header, json, step);
      longest = Math.max(longest, performance.now() - since);
      const written = await library.write(header, text);
      isSafe = written !== null;
      const place = written?.place;
      lastWrite.value = { state: isSafe ? 'done' : 'failed', at: now(), place: place?.id ?? null, lasts: place?.lasts ?? false, size: text.length, longest };
      if (place?.lasts) hasWarned = false;
    } catch (error) {
      ctx.log.error('save.write', error);
      lastWrite.value = { ...lastWrite.peek(), state: 'failed' };
    }
    if (!isSafe && of.json === json) of.json = '';
    if (warns && !hasWarned && !lastWrite.peek().lasts) {
      hasWarned = true;
      say(NOT_LASTING);
    }
    return isSafe;
  }

  /* ---------------------------------------------------------------- opening */

  /** Shows a shop that was read. The one that was on the screen is saved first. */
  function enter({ header, state }: Revived, copies: number, since: number): void {
    if (shop) void save('left');
    show(() => ctx.load(state));
    const { shop: id, name, begun, picture } = header;
    setOpen({ shop: id, name, begun, picture, count: copies, json: '', since });
  }

  function tellRepair(id: string, from: Header | null, returned: Returned | null): Repair | null {
    const sentences = [from && olderCopy(from), returned && goodsReturned(returned)].filter((words) => words !== null);
    const repair = sentences.length > 0 ? { shop: id, from, returned, words: sentences.join(' ') } : null;
    repaired.value = repair;
    if (repair) say(repair.words);
    return repair;
  }

  /** The latest of these copies that is good. `skipped` says whether there was a later one. */
  async function firstGood(copies: readonly Copy[]): Promise<SaveResult<Revived & { skipped: boolean }>> {
    let reason: SaveReason = copies.length > 0 ? 'damaged' : 'not_found';
    for (const copy of copies) {
      try {
        const text = await library.read(copy);
        const revived = await revive(text);
        if (revived.header.shop !== copy.header.shop) throw new SaveError('damaged', 'It belongs to another shop');
        const skipped = copies[0]?.header.count !== revived.header.count;
        return { ok: true, ...revived, skipped };
      } catch (error) {
        if (error instanceof SaveError) {
          // An older copy would open, but the player would lose what was done in the newer build.
          if (error.fault === 'newer') return { ok: false, reason: 'newer' };
          if (error.fault === 'damaged') library.markDamaged(copy);
        } else {
          reason = 'damaged';
          ctx.log.error('save.load', error);
        }
      }
    }
    return { ok: false, reason };
  }

  const highestCount = (id: string) => library.copiesOf(id)[0]?.header.count ?? 0;

  async function load(id: string, count?: number): Promise<SaveResult<{ repair: Repair | null }>> {
    await ready;
    // The open shop may have to be written before it can be read again.
    if (shop?.shop === id) await save('left');
    const found = await firstGood(library.copiesOf(id).filter(({ header }) => count === undefined || header.count <= count));
    if (!found.ok) return found;
    enter(found, Math.max(highestCount(id), shop?.shop === id ? shop.count : 0), now());
    return { ok: true, repair: tellRepair(id, found.skipped ? found.header : null, found.returned) };
  }

  async function begin({ name = USUAL_NAME, game, prepare }: Parameters<Saves['begin']>[0] = {}): Promise<SaveResult<{ shop: string }>> {
    await ready;
    if (library.shops.peek().length >= MOST_SHOPS) return { ok: false, reason: 'full' };
    if (game) {
      if (shop) void save('left');
      show(() => ctx.newGame(game, prepare));
    }
    repaired.value = null;
    const id = newId();
    setOpen({ shop: id, name: cleanName(name) || USUAL_NAME, begun: now(), count: 0, picture: null, json: '', since: now() });
    return (await save('begun')) ? { ok: true, shop: id } : { ok: false, reason: 'not_kept' };
  }

  function newId(): string {
    return `${now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }

  const saves: SavesInside = {
    ready,
    library,
    shops: library.shops,
    current,
    last: lastWrite,
    repaired,
    begin,
    load,

    async comeBack() {
      const text = takeShopLeft();
      if (text === null) return false;
      await ready;
      try {
        const revived = await revive(text);
        const { header, returned } = revived;
        enter(revived, Math.max(header.count, highestCount(header.shop)), header.at);
        tellRepair(header.shop, null, returned);
        void save('left');
        return true;
      } catch (error) {
        // The copy that was written at the same moment is still there.
        if (!(error instanceof SaveError)) ctx.log.error('save.comeBack', error);
        return false;
      }
    },

    async goOn() {
      if (await saves.comeBack()) return;
      await ready;
      const latest = library.shops.peek().toSorted((a, b) => b.newest.at - a.newest.at)[0];
      if (latest) {
        const result = await load(latest.id);
        if (result.ok) return;
        if (result.reason === 'newer') return say(REASONS.newer);
      }
      const begun = await begin();
      if (!begun.ok) say(REASONS[begun.reason]);
      else if (latest) say(LEFT_ALONE);
    },

    now: () => save('asked'),

    async rename(name) {
      if (!shop || !cleanName(name)) return false;
      shop.name = cleanName(name);
      return save('asked', true);
    },

    async remove(id) {
      await ready;
      if (library.copiesOf(id).length === 0 && shop?.shop !== id) return { ok: false, reason: 'not_found' };
      if (shop?.shop === id) setOpen(null);
      // What is on its way there would bring it back.
      const underway = jobs.findLast((job) => job.open.shop === id);
      if (underway) await new Promise<unknown>((resolve) => underway.tell.push(resolve));
      return (await library.remove(id)) ? { ok: true } : { ok: false, reason: 'not_kept' };
    },

    async exportText(id) {
      await ready;
      const ours = shop?.shop === id ? shop : null;
      if (ours) await save('asked');
      const found = await firstGood(library.copiesOf(ours?.shop ?? id));
      if (!found.ok) return found;
      const text = await encode({ ...found.header, ...factsOf(found.state) }, JSON.stringify(found.state), rest);
      // The dot at its end tells where it ends when somebody writes on behind it.
      return { ok: true, text: `${text}.` };
    },

    async importText(text) {
      await ready;
      if (library.shops.peek().length >= MOST_SHOPS) return { ok: false, reason: 'full' };
      // Letters and chats break the line, quote it and put greetings around it.
      const packed = /SC\d+\.z\.[0-9a-f]+\.[\w-]+\.[\w-]+/.exec(text.replace(/[\s>]+/g, ''))?.[0];
      try {
        // An old browser that cannot pack exports plain JSON, where spaces count.
        const { header, state } = await revive(packed ?? text.trim().replace(/\.$/, ''));
        const id = newId();
        // Always a shop of its own: an old text must never push away what was done since.
        const taken: Header = { ...header, ...factsOf(state), shop: id, begun: now(), at: now(), count: 1, why: 'brought' };
        const written = await library.write(taken, await encode(taken, JSON.stringify(state), rest));
        return written ? { ok: true, shop: id } : { ok: false, reason: 'not_kept' };
      } catch (error) {
        if (error instanceof SaveError) return { ok: false, reason: error.fault === 'newer' ? 'newer' : 'no_text' };
        ctx.log.error('save.importText', error);
        return { ok: false, reason: 'no_text' };
      }
    },

    setPicture(picture) {
      if (picture !== null && !isPicture(picture)) return ctx.log.error('save.setPicture', 'This is no small JPEG');
      if (shop) shop.picture = picture;
    },

    save: (why) => save(why),

    leave() {
      if (!shop) return;
      const json = JSON.stringify(ctx.sim.state);
      // The browser tells it twice: hidden, then closed.
      if (json === noted || (json === shop.json && jobs.length === 0)) return;
      noted = json;
      library.writeNow(headerNow(shop, 'left'), json, shop.since);
      // If the page is only hidden, there is time for a proper copy, which replaces the note.
      void save('left');
    },

    snapshot() {
      return shop ? encodeNow(headerNow(shop, 'left'), JSON.stringify(ctx.sim.state)) : null;
    },

    worldChanged() {
      // Somebody else has put another world on the screen: a test, a review page. It must not end up in this shop.
      if (!isOurs) setOpen(null);
    },
  };
  return saves;
}
