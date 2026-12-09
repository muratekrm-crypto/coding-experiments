// Where saves live: IndexedDB, one record per key. Region blobs are deflated
// with the browser's CompressionStream when it exists. Everything here is
// asynchronous and failure-tolerant: when storage is refused the game still
// runs, and says so.

export interface SaveRecord {
  key: string;
  /** Wall-clock milliseconds when written (for the slot list and away time). */
  savedAt: number;
  /** JSON of the sim's SaveHeader plus presentation extras (camera, tool), as text. */
  header: string;
  /** 64 region blobs and the tile flags, each deflated when `deflated` is true. */
  regions: Uint8Array[];
  tileDone: Uint8Array;
  deflated: boolean;
}

const DB_NAME = 'hold-the-sprinkles';
const STORE = 'saves';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });
}

export class SaveStore {
  private db: IDBDatabase | null = null;

  static async open(): Promise<SaveStore | null> {
    if (typeof indexedDB === 'undefined') return null;
    try {
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
      };
      const db = await req(open);
      const s = new SaveStore();
      s.db = db;
      return s;
    } catch {
      return null;
    }
  }

  private tx(mode: IDBTransactionMode): IDBObjectStore {
    if (!this.db) throw new Error('save store is closed');
    return this.db.transaction(STORE, mode).objectStore(STORE);
  }

  async put(rec: SaveRecord): Promise<void> {
    const store = this.tx('readwrite');
    await req(store.put(rec));
    await new Promise<void>((resolve, reject) => {
      store.transaction.oncomplete = () => resolve();
      store.transaction.onerror = () => reject(store.transaction.error ?? new Error('save failed'));
      store.transaction.onabort = () => reject(store.transaction.error ?? new Error('save aborted'));
    });
  }

  async get(key: string): Promise<SaveRecord | null> {
    const r = await req(this.tx('readonly').get(key));
    return (r as SaveRecord | undefined) ?? null;
  }

  async delete(key: string): Promise<void> {
    await req(this.tx('readwrite').delete(key));
  }

  async keys(): Promise<string[]> {
    const r = await req(this.tx('readonly').getAllKeys());
    return r.map(String);
  }
}

const canDeflate = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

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
