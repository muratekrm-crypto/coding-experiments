/**
 * The saved shops, wherever they are kept. In every place:
 *
 *   copy/<shop>/<count>-<when><page>/<part>   one saved copy, cut into as many parts as the place wants. Written once, never changed.
 *   shop/<shop>                         the list of the copies that count, the latest first. Written after the copy itself,
 *                                       so that at any moment it names complete copies only.
 *   note/<shop>/<since><page>           what this page wrote in the moment it went away. Gone after the next copy.
 *
 * Places can fail at any time, and may hold different copies of the same shop: what is newest is decided by reading them all.
 */
import { signal, type ReadonlySignal } from '@preact/signals';
import { checksum, encodeNow, readHeader, SaveError } from './codec';
import { toHeader, type Header } from './header';
import { within, type Place } from './places/place';

/** Besides the latest copy. */
export const BACKUPS = 3;
/** Milliseconds until a copy that no list names is taken for a leftover. Before that another tab may be writing it. */
const LEFTOVER = 24 * 60 * 60 * 1000;

export interface SavedShop {
  id: string;
  /** The latest copy. */
  newest: Header;
  /** All copies, the latest first. Only the latest is sure to have its picture. */
  copies: readonly Header[];
}

export interface Copy {
  header: Header;
  place: Place;
  /** Its name without the part. */
  record: string;
  /** 0 if the text stands under the name itself. */
  parts: number;
}

export interface Written {
  place: Place;
  /** The packed text. */
  text: string;
}

export interface Library {
  /** The one that was begun first comes first. */
  readonly shops: ReadonlySignal<readonly SavedShop[]>;
  /**
   * Looks into one more place. Resolves when its shops are among the others; at once for a place for copies, whose shops
   * join them when it gets round to it. Never fails.
   */
  add(place: Place): Promise<void>;
  /** The latest first. The same copy can lie in several places. */
  copiesOf(shop: string): readonly Copy[];
  /** Throws a SaveError if a part of it is missing, or if the place does not answer. */
  read(copy: Copy): Promise<string>;
  /** It is of no use: the next copy may take its room. */
  markDamaged(copy: Copy): void;
  /** Into the first home that takes it, and into all places for copies, for which nobody waits. Null if no home took it. */
  write(header: Header, text: string): Promise<Written | null>;
  /** Copies of this shop that were written after `since`, and not by this page. */
  fromOthers(shop: string, since: number): Promise<readonly Header[]>;
  /** Before this returns, if the browser lets us. For the last moment of a page that has the shop open `since` then. */
  writeNow(header: Header, json: string, since: number): void;
  /** False if a home did not do it; then the shop is still there. */
  remove(shop: string): Promise<boolean>;
}

type Listed = Omit<Copy, 'place'>;

export function createLibrary(now: () => number = Date.now): Library {
  const places: Place[] = [];
  const found = new Map<Place, Map<string, Copy[]>>();
  const shops = signal<readonly SavedShop[]>([]);
  const damaged = new Set<string>();
  /** Ends the names of all records that this page writes. */
  const page = Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  /** The last thing each place was asked to do: one after the other. */
  const lines = new Map<Place, Promise<unknown>>();
  /** Newer texts that wait for a slow place. An older one that still waits is not worth the time. */
  const waiting = new Map<Place, Map<string, { header: Header; text: string }>>();

  /** One that forgets comes after all others, even if those took their time to open. */
  const homes = () => places.filter(({ role }) => role === 'home').toSorted((a, b) => Number(b.lasts) - Number(a.lasts));

  function inLine<T>(place: Place, job: () => Promise<T>): Promise<T> {
    const turn = (lines.get(place) ?? Promise.resolve()).then(job);
    lines.set(place, turn.catch(() => undefined));
    return turn;
  }

  const ask = <T>(place: Place, what: string, call: () => Promise<T>) => within(place.patience, `${place.id}: ${what}`, call);

  /* ---------------------------------------------------------------- what is there */

  function publish(): void {
    const ids = new Set([...found.values()].flatMap((known) => [...known.keys()]));
    shops.value = [...ids]
      .flatMap((id): SavedShop[] => {
        const seen = new Set<string>();
        const copies = copiesOf(id)
          .map(({ header }) => header)
          .filter(({ count, at }) => !seen.has(`${count}/${at}`) && seen.add(`${count}/${at}`));
        const [newest] = copies;
        return newest ? [{ id, newest, copies }] : [];
      })
      .toSorted((a, b) => a.newest.begun - b.newest.begun || (a.id < b.id ? -1 : 1));
  }

  function setFound(place: Place, shop: string, copies: readonly Listed[]): void {
    const known = found.get(place) ?? new Map<string, Copy[]>();
    found.set(place, known);
    if (copies.length > 0) known.set(shop, copies.map((copy) => ({ ...copy, place })));
    else known.delete(shop);
  }

  function copiesOf(shop: string): Copy[] {
    const all = places.flatMap((place) => found.get(place)?.get(shop) ?? []);
    return all.filter((copy) => !isOutdated(copy, all)).toSorted((a, b) => newestFirst(a, b));
  }

  function add(place: Place): Promise<void> {
    places.push(place);
    const looking = lookInto(place);
    return place.role === 'copy' ? Promise.resolve() : looking;
  }

  async function lookInto(place: Place): Promise<void> {
    try {
      await inLine(place, async () => {
        const names = await ask(place, 'names', () => place.names());
        const ids = new Set(names.flatMap((name) => /^(?:shop|copy|note)\/([a-z0-9]+)/.exec(name)?.[1] ?? []));
        for (const id of ids) setFound(place, id, await look(place, id, names));
      });
    } catch {
      // It keeps silent now. Perhaps it takes the next copy.
    }
    publish();
  }

  /** Everything a place has of one shop. */
  async function look(place: Place, shop: string, names: readonly string[]): Promise<Listed[]> {
    const list = await readList(place, shop);
    const listed = list ?? [];
    const unlisted = recordsIn(names, shop).filter(({ record }) => !listed.some((copy) => copy.record === record));
    const copies = [...listed];
    for (const { record, count, at, parts } of unlisted) {
      // No list, or the page was closed before a finished copy could be listed. An empty list means that the shop was removed.
      const isLost = list === null || (listed.length > 0 && count > Math.max(...listed.map(({ header }) => header.count)));
      const header = isLost ? readHeader((await readParts(place, record, parts)) ?? '') : null;
      if (header?.shop === shop) copies.push({ header, record, parts });
      else if (now() - at > LEFTOVER) await removeRecord(place, { record, parts });
    }
    for (const note of names.filter((name) => name.startsWith(notesOf(shop)))) {
      const header = readHeader((await ask(place, 'read', () => place.read(note))) ?? '');
      if (header?.shop === shop) copies.push({ header, record: note, parts: 0 });
    }
    return copies;
  }

  /* ---------------------------------------------------------------- records */

  async function readList(place: Place, shop: string): Promise<Listed[] | null> {
    const text = await ask(place, 'read', () => place.read(listOf(shop)));
    if (text === null || text.slice(0, 16) !== checksum(text.slice(17))) return null;
    const copies = JSON.parse(text.slice(17)) as { header: unknown; record: string; parts: number }[];
    return copies.flatMap(({ header: given, record, parts }) => {
      const header = toHeader(given);
      return header ? [{ header, record, parts }] : [];
    });
  }

  function listText(copies: readonly Listed[], withPicture: boolean): string {
    const rows = copies.map(({ header, record, parts }, i) => ({ header: withPicture && i === 0 ? header : { ...header, picture: null }, record, parts }));
    const json = JSON.stringify(rows);
    return `${checksum(json)}.${json}`;
  }

  /** Writes a list of these copies, or of as many as a place with small records can list. Returns those. */
  async function writeList(place: Place, shop: string, copies: readonly Listed[]): Promise<readonly Listed[]> {
    let listed = copies;
    let text = listText(listed, true);
    while (text.length > place.most) {
      const shorter = listText(listed, false);
      if (shorter.length <= place.most) text = shorter;
      else if (listed.length < 2) throw new Error(`${place.id} has too little room for a list`);
      else listed = listed.slice(0, -1);
    }
    await ask(place, 'write', () => place.write(listOf(shop), text));
    return listed;
  }

  async function readParts(place: Place, record: string, parts: number): Promise<string | null> {
    if (parts === 0) return ask(place, 'read', () => place.read(record));
    const texts: string[] = [];
    for (let i = 0; i < parts; i++) {
      const text = await ask(place, 'read', () => place.read(`${record}/${i}`));
      if (text === null) return null;
      texts.push(text);
    }
    return texts.join('');
  }

  async function writeParts(place: Place, { record, parts }: Listed, text: string): Promise<void> {
    for (let i = 0; i < parts; i++) {
      const part = parts === 1 ? text : text.slice(i * place.most, (i + 1) * place.most);
      await ask(place, 'write', () => place.write(`${record}/${i}`, part));
    }
  }

  /** What cannot be removed stays as a leftover and is found the next time. */
  async function removeRecord(place: Place, { record, parts }: Pick<Listed, 'record' | 'parts'>): Promise<void> {
    const names = parts === 0 ? [record] : Array.from({ length: parts }, (_, i) => `${record}/${i}`);
    for (const name of names) await ask(place, 'remove', () => place.remove(name)).catch(() => undefined);
  }

  /** The copy first, then the list, then away with what is no longer listed. */
  async function store(place: Place, header: Header, text: string): Promise<void> {
    const { shop, count, at } = header;
    // Read again every time: the same shop may be open in another tab.
    const before = (await readList(place, shop)) ?? [];
    const tag = `${at.toString(36)}${page}`;
    const copy: Listed = { header, record: `copy/${shop}/${count}-${tag}`, parts: Math.max(1, Math.ceil(text.length / place.most)) };
    const attempt = async (others: readonly Listed[]) => {
      await writeParts(place, copy, text);
      return writeList(place, shop, chooseKept([copy, ...others], damaged));
    };

    let kept: readonly Listed[];
    try {
      kept = await attempt(before);
    } catch (error) {
      // If the place does not even answer now, this throws again, and another one gets its turn.
      const listed = (await readList(place, shop)) ?? [];
      if (listed.some(({ record }) => record === copy.record)) kept = listed;
      else {
        await removeRecord(place, copy);
        if (before.length < 2) throw error;
        // Perhaps there is no room left. One good old copy and the new one are worth more than three old ones.
        const good = before.find(({ record }) => !damaged.has(record)) ?? (before[0] as Listed);
        await writeList(place, shop, [good]);
        for (const other of before) if (other !== good) await removeRecord(place, other);
        kept = await attempt([good]);
      }
    }
    for (const old of before) if (!kept.some(({ record }) => record === old.record)) await removeRecord(place, old);
    const notes = (found.get(place)?.get(shop) ?? []).filter(({ parts }) => parts === 0);
    setFound(place, shop, [...kept, ...notes]);
  }

  /** Notes that are older than a copy that is safe now. */
  function removeNotes(shop: string, count: number): void {
    for (const place of places) {
      const copies = found.get(place)?.get(shop) ?? [];
      const old = copies.filter((copy) => copy.parts === 0 && copy.header.count <= count);
      if (old.length === 0) continue;
      setFound(place, shop, copies.filter((copy) => !old.includes(copy)));
      void inLine(place, async () => {
        for (const note of old) {
          // A newer one may have been written since.
          const header = readHeader((await ask(place, 'read', () => place.read(note.record))) ?? '');
          if (header?.at === note.header.at) await removeRecord(place, note);
        }
      }).catch(() => undefined);
    }
  }

  function sendCopy(place: Place, header: Header, text: string): void {
    const texts = waiting.get(place) ?? new Map<string, { header: Header; text: string }>();
    waiting.set(place, texts);
    const isWaiting = texts.has(header.shop);
    texts.set(header.shop, { header, text });
    if (isWaiting) return;
    void inLine(place, async () => {
      const last = texts.get(header.shop);
      texts.delete(header.shop);
      if (last) await store(place, last.header, last.text);
    }).then(publish, () => undefined);
  }

  return {
    shops,
    add,
    copiesOf,

    async read({ place, record, parts }) {
      let text: string | null;
      try {
        text = await readParts(place, record, parts);
      } catch (error) {
        throw new SaveError('silent', String(error));
      }
      if (text === null) throw new SaveError('damaged', `${record} is not complete`);
      return text;
    },

    markDamaged: ({ record }) => void damaged.add(record),

    async write(header, text) {
      for (const place of places) if (place.role === 'copy') sendCopy(place, header, text);
      for (const place of homes()) {
        try {
          await inLine(place, () => store(place, header, text));
        } catch {
          continue;
        }
        if (place.lasts) removeNotes(header.shop, header.count);
        publish();
        return { place, text };
      }
      return null;
    },

    async fromOthers(shop, since) {
      const others: Header[] = [];
      for (const place of homes()) {
        const list = (await readList(place, shop).catch(() => null)) ?? [];
        const theirs = list.filter(({ header, record }) => header.at > since && !record.endsWith(page));
        if (theirs.length === 0) continue;
        const notes = (found.get(place)?.get(shop) ?? []).filter(({ parts }) => parts === 0);
        setFound(place, shop, [...list, ...notes]);
        others.push(...theirs.map(({ header }) => header));
      }
      if (others.length > 0) publish();
      return others;
    },

    writeNow(header, json, since) {
      const { shop } = header;
      const record = `${notesOf(shop)}${since.toString(36)}${page}`;
      const text = encodeNow(header, json);
      const lasting = homes().filter(({ lasts }) => lasts);
      const remember = (place: Place) => {
        const others = (found.get(place)?.get(shop) ?? []).filter((copy) => copy.parts !== 0);
        setFound(place, shop, [...others, { header, record, parts: 0 }]);
        publish();
      };
      const quick = lasting.find((place) => place.writeNow?.(record, text));
      if (quick) return remember(quick);
      const [first] = lasting;
      // Not in line behind others: asked for now, it is done even if the page is gone in a moment.
      if (first) void ask(first, 'write', () => first.write(record, text)).then(() => remember(first), () => undefined);
    },

    async remove(shop) {
      const removeFrom = (place: Place) =>
        inLine(place, async () => {
          waiting.get(place)?.delete(shop);
          const names = (await ask(place, 'names', () => place.names())).filter((name) => name.startsWith(notesOf(shop)) || name.startsWith(`copy/${shop}/`));
          const hasList = (await ask(place, 'read', () => place.read(listOf(shop)))) !== null;
          // An empty list first: if this is interrupted, nobody takes the rest for a shop.
          if (hasList || names.length > 0) await writeList(place, shop, []);
          for (const name of names) await ask(place, 'remove', () => place.remove(name));
          await ask(place, 'remove', () => place.remove(listOf(shop)));
          setFound(place, shop, []);
        }).then(
          () => true,
          () => false,
        );
      const results = await Promise.all(places.filter((place) => place.role === 'home' || found.get(place)?.has(shop)).map(removeFrom));
      publish();
      return results.every(Boolean);
    },
  };
}

const listOf = (shop: string) => `shop/${shop}`;
const notesOf = (shop: string) => `note/${shop}/`;

/** A note from a page that had not noticed yet that the shop went on elsewhere: it must not pass for the latest state. */
function isOutdated({ record, parts }: Listed, all: readonly Listed[]): boolean {
  if (parts !== 0) return false;
  const [page, since] = [record.slice(-4), Number.parseInt(record.slice(record.lastIndexOf('/') + 1, -4), 36)];
  return all.some((copy) => copy.header.why !== 'left' && copy.header.at > since && !copy.record.endsWith(page));
}

function newestFirst(a: Listed, b: Listed): number {
  return b.header.count - a.header.count || b.header.at - a.header.at;
}

/** Copies by their names alone, the latest first. */
function recordsIn(names: readonly string[], shop: string): { record: string; count: number; at: number; parts: number }[] {
  const records = new Map<string, { record: string; count: number; at: number; parts: number }>();
  for (const name of names) {
    const match = /^(copy\/([a-z0-9]+)\/(\d+)-([a-z0-9]+))\/\d+$/.exec(name);
    if (!match || match[2] !== shop) continue;
    const [, record = '', , count = '0', tag = ''] = match;
    const known = records.get(record);
    if (known) known.parts++;
    else records.set(record, { record, count: Number(count), at: Number.parseInt(tag.slice(0, -4), 36), parts: 1 });
  }
  return [...records.values()].toSorted((a, b) => b.count - a.count);
}

/**
 * The latest copy and three backups. Too many of them would soon be from the same hour, so what was written only
 * because somebody looked away goes first, and the last evening stays until there is a new one.
 */
export function chooseKept<T extends Pick<Copy, 'header' | 'record'>>(copies: readonly T[], useless: ReadonlySet<string> = new Set()): T[] {
  const kept = copies.toSorted((a, b) => b.header.count - a.header.count || b.header.at - a.header.at);
  while (kept.length > BACKUPS + 1) {
    const backups = kept.slice(1);
    const evening = backups.find(({ header, record }) => header.why === 'evening' && !useless.has(record));
    const goes =
      backups.findLast(({ record }) => useless.has(record)) ??
      backups.findLast(({ header }) => header.why === 'left' || header.why === 'meanwhile') ??
      backups.findLast((copy) => copy !== evening);
    kept.splice(kept.indexOf(goes as T), 1);
  }
  return kept;
}
