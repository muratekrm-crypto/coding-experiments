/**
 * Where things are kept, and how a save is written down. `save.ts` decides what is kept and when.
 *
 * There are three places: IndexedDB, localStorage, and memory, which forgets when the tab closes.
 * Browsers break the first two in many ways: they are missing, throw when touched, are full, never
 * answer, or lose their connection. All of it arrives as one `StorageFault`.
 */

export type PlaceName = 'indexeddb' | 'localstorage' | 'memory';

/** `blocked`: nobody lets us in, so nothing of ours is there. `slow`: no answer in time. */
export type Fault = 'blocked' | 'full' | 'slow' | 'broken';

export class StorageFault extends Error {
  readonly fault: Fault;

  constructor(fault: Fault, cause?: unknown) {
    super(`Storage is ${fault}${cause instanceof Error ? `: ${cause.message}` : ''}`, { cause });
    this.name = 'StorageFault';
    this.fault = fault;
  }
}

const QUOTA = new Set(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']);

export function faultOf(error: unknown): Fault {
  if (error instanceof StorageFault) return error.fault;
  const name = (error as { name?: unknown } | null)?.name;
  if (typeof name === 'string' && QUOTA.has(name)) return 'full';
  return name === 'SecurityError' ? 'blocked' : 'broken';
}

const faulty = (error: unknown): StorageFault =>
  (error instanceof StorageFault ? error : new StorageFault(faultOf(error), error));

/** Texts by key. A write is there completely or not at all. Every failure is a `StorageFault`. */
export interface Place {
  readonly name: PlaceName;
  read(keys: readonly string[]): Promise<(string | null)[]>;
  write(key: string, text: string): Promise<void>;
  remove(keys: readonly string[]): Promise<void>;
}

/** Asked for again at every use, because in a blocked page even looking at `window.localStorage` throws. */
export type Finder<T> = () => T | null | undefined;

const PREFIX = 'good-as-new/';
const STORE = 'saves';
const PIECES = 8;

/** The big one. Its transactions are what makes a write whole. */
export class Database implements Place {
  readonly name = 'indexeddb';
  readonly #find: Finder<IDBFactory>;
  readonly #patience: number;
  #open: Promise<IDBDatabase> | null = null;

  /** `patience`: how many milliseconds an answer may take. Some browsers never give one. */
  constructor(find: Finder<IDBFactory> = () => globalThis.indexedDB, patience = 4000) {
    this.#find = find;
    this.#patience = patience;
  }

  read(keys: readonly string[]): Promise<(string | null)[]> {
    return this.#inTime(this.#run('readonly', (store) => keys.map((key) => store.get(key)))
      // Something else than a text is damage, and damage has to look different from nothing.
      .then((found) => found.map((value) => (typeof value === 'string' ? value : value === undefined ? null : ''))));
  }

  async write(key: string, text: string): Promise<void> {
    await this.#inTime(this.#run('readwrite', (store) => [store.put(text, key)]));
  }

  async remove(keys: readonly string[]): Promise<void> {
    await this.#inTime(this.#run('readwrite', (store) => keys.map((key) => store.delete(key))));
  }

  /** Waits in small pieces: a page that is busy for four seconds hears nobody, and that isn't the place's fault. */
  #inTime<T>(work: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      let pieces = PIECES;
      let timer: ReturnType<typeof setTimeout>;
      const wait = () => {
        if (pieces-- > 0) {
          timer = setTimeout(wait, this.#patience / PIECES);
          return;
        }
        // A connection that hangs once hangs for ever, so the next try gets a new one.
        this.#open = null;
        reject(new StorageFault('slow'));
      };
      wait();
      work.then(resolve, (error: unknown) => reject(faulty(error))).finally(() => clearTimeout(timer));
    });
  }

  /** One transaction. What it changed counts only once the whole of it is complete. */
  async #run(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest[], again = true): Promise<unknown[]> {
    const db = await this.#connect();
    let transaction: IDBTransaction;
    try {
      transaction = db.transaction(STORE, mode);
    } catch (error) {
      // The browser may close a connection whenever it likes, and only tells whoever uses it next.
      this.#open = null;
      if (again && (error as Error).name === 'InvalidStateError') return this.#run(mode, work, false);
      throw error;
    }
    return new Promise((resolve, reject) => {
      const requests = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(requests.map(({ result }) => result as unknown));
      transaction.onabort = () => reject(transaction.error ?? new Error('The transaction was aborted'));
      // Without this a page that is being closed may take its last write with it.
      if (mode === 'readwrite') transaction.commit?.();
    });
  }

  #connect(): Promise<IDBDatabase> {
    if (this.#open !== null) return this.#open;
    const open = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        const factory = this.#find();
        if (!factory) throw new Error('This browser has no IndexedDB');
        request = factory.open('good-as-new', 1);
      } catch (error) {
        throw new StorageFault('blocked', error);
      }
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onerror = () => {
        // Firefox says this in private windows.
        const refused = request.error?.name === 'InvalidStateError';
        reject(refused ? new StorageFault('blocked', request.error) : request.error);
      };
      request.onsuccess = () => {
        const db = request.result;
        const forget = () => {
          if (this.#open === open) this.#open = null;
        };
        db.onclose = forget;
        // Someone wants to delete or upgrade the database, and would wait for us for ever.
        db.onversionchange = () => {
          db.close();
          forget();
        };
        resolve(db);
      };
    });
    this.#open = open;
    open.catch(() => {
      if (this.#open === open) this.#open = null;
    });
    return open;
  }
}

/** The small one. It answers at once, so it is the only place that can be trusted while a page closes. */
export class SmallStore implements Place {
  readonly name = 'localstorage';
  readonly #find: Finder<Storage>;

  constructor(find: Finder<Storage> = () => globalThis.localStorage) {
    this.#find = find;
  }

  #use<T>(work: (store: Storage) => T): T {
    let store: Storage | null | undefined;
    try {
      store = this.#find();
    } catch (error) {
      throw new StorageFault('blocked', error);
    }
    if (!store) throw new StorageFault('blocked');
    try {
      return work(store);
    } catch (error) {
      throw faulty(error);
    }
  }

  readNow(keys: readonly string[]): (string | null)[] {
    return this.#use((store) => keys.map((key) => store.getItem(PREFIX + key)));
  }

  writeNow(key: string, text: string): void {
    this.#use((store) => {
      store.setItem(PREFIX + key, text);
      // Some private windows take everything and keep nothing.
      if (store.getItem(PREFIX + key) !== text) throw new StorageFault('broken');
    });
  }

  removeNow(keys: readonly string[]): void {
    this.#use((store) => keys.forEach((key) => store.removeItem(PREFIX + key)));
  }

  async read(keys: readonly string[]): Promise<(string | null)[]> {
    return this.readNow(keys);
  }

  async write(key: string, text: string): Promise<void> {
    this.writeNow(key, text);
  }

  async remove(keys: readonly string[]): Promise<void> {
    this.removeNow(keys);
  }
}

export class Memory implements Place {
  readonly name = 'memory';
  readonly #texts = new Map<string, string>();

  async read(keys: readonly string[]): Promise<(string | null)[]> {
    return keys.map((key) => this.#texts.get(key) ?? null);
  }

  async write(key: string, text: string): Promise<void> {
    this.#texts.set(key, text);
  }

  async remove(keys: readonly string[]): Promise<void> {
    for (const key of keys) this.#texts.delete(key);
  }
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

/**
 * What the player has set, by name, apart from all saves. It answers at once because the first frame
 * already needs it. If localStorage is blocked, IndexedDB is too, so there is no second place.
 *
 *     const settings = new Settings();
 *     const controls = readSettings(settings.read('controls'));
 *     new Bindings({ load: () => settings.read('keys'), save: (keys) => settings.write('keys', keys) });
 */
export class Settings {
  readonly #store: SmallStore;
  /** What couldn't be written still holds until the tab is closed. */
  readonly #unwritten = new Map<string, string>();

  constructor(store = new SmallStore()) {
    this.#store = store;
  }

  /** Whatever was written last, or undefined. It may come from any version, so check it. */
  read(name: string): unknown {
    try {
      const text = this.#unwritten.get(name) ?? this.#store.readNow([`settings/${name}`])[0];
      return typeof text === 'string' ? JSON.parse(text) as unknown : undefined;
    } catch {
      return undefined;
    }
  }

  /** False when it will be forgotten with the tab. */
  write(name: string, value: unknown): boolean {
    const text = JSON.stringify(value);
    try {
      this.#store.writeNow(`settings/${name}`, text);
      this.#unwritten.delete(name);
      return true;
    } catch {
      this.#unwritten.set(name, text);
      return false;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// A save as text
// ---------------------------------------------------------------------------------------------

/** What can be known about a save without unpacking it. */
export interface Head {
  /** The version of the game state inside. */
  v: number;
  /** Milliseconds since 1970. No two saves of a slot share it: the highest is the last one. */
  at: number;
  day: number;
  minute: number;
  money: number | null;
  /** A small picture as a data address, or null. */
  picture: string | null;
  packed: boolean;
}

export type Opened =
  | { is: 'whole'; head: Head; body: string }
  /** Cut off, changed, or never one of ours. */
  | { is: 'broken' }
  /** Written in a way that only a later version of the game knows. */
  | { is: 'foreign' };

/** Raise it when the frame around a save changes. */
const FORMAT = 1;
const FRAME = /^gan(\d+)\.([0-9a-z]+)\.(\d+)\.([A-Za-z0-9+/=]*)\./;
const PICTURE = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
/** Larger ones would cost more than the game they show. */
const PICTURE_SIZE = 40_000;
/** Nobody plays that long. A pasted text could claim anything, though. */
const UNPACKED = 32e6;

/** 53 bits (cyrb53): not against forgers, only against accidents. */
function checksum(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const isPicture = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= PICTURE_SIZE && PICTURE.test(value);

/** One line without spaces, so it survives being mailed, wrapped and pasted. */
export function seal(head: Head, body: string): string {
  const top = btoa(JSON.stringify(head));
  return `gan${FORMAT}.${checksum(top + body)}.${body.length}.${top}.${body}`;
}

export function open(text: string): Opened {
  const frame = FRAME.exec(text);
  if (frame === null) return /^gan\d+\./.test(text) && !text.startsWith(`gan${FORMAT}.`) ? { is: 'foreign' } : { is: 'broken' };
  const [start, format, sum, length, top] = frame as unknown as [string, string, string, string, string];
  if (Number(format) !== FORMAT) return { is: 'foreign' };
  const body = text.slice(start.length);
  if (body.length !== Number(length) || checksum(top + body) !== sum) return { is: 'broken' };
  try {
    const given = JSON.parse(atob(top)) as Record<keyof Head, unknown>;
    const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
    const head: Head = {
      v: number(given.v), at: number(given.at), day: number(given.day), minute: number(given.minute),
      money: given.money === null ? null : number(given.money),
      // It ends up in the address of an <img>, and a pasted save may come from anybody.
      picture: isPicture(given.picture) ? given.picture : null,
      packed: given.packed === true,
    };
    return { is: 'whole', head, body };
  } catch {
    return { is: 'broken' };
  }
}

/** Finds a save in something pasted: line breaks, quotes and words around it don't matter. */
export function trim(pasted: string): string {
  const text = pasted.replace(/\s+/g, '');
  const from = text.search(/gan\d+\.[0-9a-z]+\.\d+\./);
  if (from < 0) return '';
  const rest = text.slice(from);
  const frame = FRAME.exec(rest);
  return frame === null ? rest : rest.slice(0, frame[0].length + Number(frame[3]));
}

async function through(bytes: Uint8Array<ArrayBuffer>, machine: CompressionStream | DecompressionStream, limit = Infinity): Promise<Uint8Array<ArrayBuffer>> {
  const pieces: Uint8Array[] = [];
  let size = 0;
  // By hand, because a stream made of a Blob takes twice as long. What goes wrong here goes wrong for the reader too.
  const writer = machine.writable.getWriter();
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});
  const reader = machine.readable.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new RangeError('This is far too large for a save');
    }
    pieces.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  return whole;
}

/** A fifth of the size, or null where the browser can't. It doesn't hold up the frame it is called in. */
export async function pack(text: string): Promise<string | null> {
  try {
    const bytes = await through(new TextEncoder().encode(text), new CompressionStream('gzip'));
    let binary = '';
    // More at once would be too many arguments for a call.
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  } catch {
    return null;
  }
}

export async function unpack(packed: string): Promise<string> {
  const bytes = Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0));
  return new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip'), UNPACKED));
}
