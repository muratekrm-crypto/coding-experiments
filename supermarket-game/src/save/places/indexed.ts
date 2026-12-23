/** The browser's IndexedDB: room for everything, off the main thread. */
import type { Place } from './place';

const DATABASE = 'small-change';
const STORE = 'records';

export async function openIndexed(factory: () => IDBFactory = () => window.indexedDB): Promise<Place> {
  let database: IDBDatabase | null = await open();

  function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = factory().open(DATABASE, 1);
      request.addEventListener('upgradeneeded', () => void request.result.createObjectStore(STORE));
      request.addEventListener('error', () => reject(request.error));
      request.addEventListener('success', () => {
        const opened = request.result;
        // The browser may close it, for example when the player clears the data of this page. The next call opens it anew.
        opened.addEventListener('close', () => void (database = null));
        opened.addEventListener('versionchange', () => {
          opened.close();
          database = null;
        });
        resolve(opened);
      });
    });
  }

  /**
   * One transaction, over when its data is safe. As long as the database is open, everything is asked for before this
   * returns: then browsers finish it, even if the page is closed right after.
   */
  function ask<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    if (!database) return open().then((opened) => ((database = opened), run(opened)));
    try {
      return run(database);
    } catch {
      database = null;
      return ask(mode, request);
    }

    function run(opened: IDBDatabase): Promise<T> {
      const transaction = opened.transaction(STORE, mode, { durability: mode === 'readwrite' ? 'strict' : 'default' });
      const asked = request(transaction.objectStore(STORE));
      // Otherwise it waits for one more turn of this page, and is undone if there is none.
      if (mode === 'readwrite') transaction.commit?.();
      return new Promise((resolve, reject) => {
        transaction.addEventListener('complete', () => resolve(asked.result));
        transaction.addEventListener('abort', () => reject(transaction.error ?? asked.error ?? new Error('IndexedDB gave up')));
      });
    }
  }

  return {
    id: 'indexed_db',
    role: 'home',
    lasts: true,
    most: Infinity,
    patience: 5000,
    async read(name) {
      const text = await ask<unknown>('readonly', (store) => store.get(name));
      return typeof text === 'string' ? text : null;
    },
    write: (name, text) => ask('readwrite', (store) => store.put(text, name)).then(() => undefined),
    remove: (name) => ask('readwrite', (store) => store.delete(name)).then(() => undefined),
    names: async () => (await ask('readonly', (store) => store.getAllKeys())).map(String),
  };
}
