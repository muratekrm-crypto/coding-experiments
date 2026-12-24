// Where saves live: IndexedDB, one value per key. A write is a commit of several
// puts and deletes in one transaction, so the newest save, its index and any
// backup copied with it land together or not at all. Region blobs are deflated
// with the browser's CompressionStream when it exists. Everything here is
// asynchronous and failure-tolerant: when storage is refused the game still
// runs, and says so.
//
// MemoryRecords keeps the same interface in memory, for rule tests under Node
// and for a browser that refuses storage altogether.

/** Anything stored: a value with its own key (saves, slot indexes). */
export interface Keyed {
  key: string;
}

export interface RecordStore {
  get(key: string): Promise<unknown>;
  /** Puts and deletes in one transaction: all of them happen, or none. */
  commit(puts: readonly Keyed[], deletes?: readonly string[]): Promise<void>;
  keys(): Promise<string[]>;
}

/** Why storage refused a write, in a form the interface can explain. */
export type StorageTrouble = 'full' | 'failed';

export function troubleOf(e: unknown): StorageTrouble {
  const name = e && typeof e === 'object' && 'name' in e ? String((e as { name: unknown }).name) : '';
  return name === 'QuotaExceededError' ? 'full' : 'failed';
}

const DB_NAME = 'hold-the-sprinkles';
const DB_VERSION = 1;
const STORE = 'saves';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('save failed'));
    tx.onabort = () => reject(tx.error ?? new Error('save aborted'));
  });
}

function connect(): Promise<IDBDatabase> {
  const open = indexedDB.open(DB_NAME, DB_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
  };
  return req(open);
}

export class IdbRecords implements RecordStore {
  private db: IDBDatabase;
  private opening: Promise<IDBDatabase> | null = null;

  private constructor(db: IDBDatabase) {
    this.db = db;
  }

  /** Open the database, or null when this browser refuses storage. */
  static async open(): Promise<IdbRecords | null> {
    if (typeof indexedDB === 'undefined' || indexedDB === null) return null;
    try {
      return new IdbRecords(await connect());
    } catch {
      return null;
    }
  }

  /**
   * One transaction, with its work begun at once. A browser can close the connection under an open page (the site's
   * data cleared, its database service restarted); nothing could be saved after that until the page was loaded again,
   * so the database is opened again and the work done on the new connection (D535).
   */
  private async transact<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    let tx: IDBTransaction;
    try {
      tx = this.db.transaction(STORE, mode);
    } catch (e) {
      if (!(e instanceof DOMException) || e.name !== 'InvalidStateError') throw e;
      this.opening ??= connect().finally(() => {
        this.opening = null;
      });
      this.db = await this.opening;
      tx = this.db.transaction(STORE, mode);
    }
    return work(tx);
  }

  get(key: string): Promise<unknown> {
    return this.transact('readonly', async (tx) => (await req(tx.objectStore(STORE).get(key))) ?? null);
  }

  commit(puts: readonly Keyed[], deletes: readonly string[] = []): Promise<void> {
    return this.transact('readwrite', async (tx) => {
      const finished = done(tx);
      const store = tx.objectStore(STORE);
      try {
        for (const k of deletes) store.delete(k);
        for (const v of puts) store.put(v);
      } catch (e) {
        // a put that throws (a value that cannot be stored) abandons the whole commit
        try {
          tx.abort();
        } catch {
          // already finished
        }
        await finished.catch(() => undefined);
        throw e;
      }
      await finished;
    });
  }

  keys(): Promise<string[]> {
    return this.transact('readonly', async (tx) => (await req(tx.objectStore(STORE).getAllKeys())).map(String));
  }
}

/** The same interface in memory. Values are copied in and out, as IndexedDB would. */
export class MemoryRecords implements RecordStore {
  readonly data = new Map<string, unknown>();
  /** Tests set this to make the next commit fail the way a full disk does. */
  failNext: StorageTrouble | null = null;
  /** Tests set this to name the keys that cannot be read, as a browser that has lost a value's file refuses it. */
  unreadable: ((key: string) => boolean) | null = null;

  get(key: string): Promise<unknown> {
    if (this.unreadable?.(key)) return Promise.reject(new Error('read failed'));
    const v = this.data.get(key);
    return Promise.resolve(v === undefined ? null : structuredClone(v));
  }

  commit(puts: readonly Keyed[], deletes: readonly string[] = []): Promise<void> {
    if (this.failNext) {
      const why = this.failNext;
      this.failNext = null;
      const e = new Error(why === 'full' ? 'quota exceeded' : 'write failed');
      e.name = why === 'full' ? 'QuotaExceededError' : 'UnknownError';
      return Promise.reject(e);
    }
    const copies = puts.map((v) => structuredClone(v));
    for (const k of deletes) this.data.delete(k);
    for (const v of copies) this.data.set(v.key, v);
    return Promise.resolve();
  }

  keys(): Promise<string[]> {
    return Promise.resolve([...this.data.keys()]);
  }
}

/** True where this browser can compress and decompress (every current one). */
export const canDeflate = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>]);
  const out = await new Response(blob.stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(out);
}

export async function deflate(bytes: Uint8Array): Promise<{ data: Uint8Array; deflated: boolean }> {
  if (!canDeflate) return { data: bytes, deflated: false };
  return { data: await pipe(bytes, new CompressionStream('deflate-raw')), deflated: true };
}

export async function inflate(bytes: Uint8Array, deflated: boolean): Promise<Uint8Array> {
  if (!deflated) return bytes;
  if (!canDeflate) throw new Error('this browser cannot read compressed saves');
  return pipe(bytes, new DecompressionStream('deflate-raw'));
}

/** Ask the browser to keep this site's storage when space runs low. True when it will. */
export async function askPersistent(): Promise<boolean> {
  const s = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!s || typeof s.persist !== 'function') return false;
  try {
    if (typeof s.persisted === 'function' && (await s.persisted())) return true;
    return await s.persist();
  } catch {
    return false;
  }
}

/** Share of the site's quota in use (0..1), or null when the browser does not say. */
export async function storageUse(): Promise<number | null> {
  const s = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!s || typeof s.estimate !== 'function') return null;
  try {
    const e = await s.estimate();
    if (!e.quota || e.usage === undefined) return null;
    return e.usage / e.quota;
  } catch {
    return null;
  }
}
