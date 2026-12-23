/**
 * Where records can be kept: the databases of the browser, the memory of the page, a store on another computer. A place
 * knows nothing about shops. It may be slow, full, or refuse; whoever uses it (library.ts) expects that of every call.
 *
 * To add one, write a function that opens it and name it in `openPlaces()` of src/save/module.ts.
 */
export interface Place {
  /** Lower snake case: 'indexed_db'. */
  readonly id: string;
  /**
   * home   the first of these that works is where the shops live
   * copy   gets everything besides; nobody minds if it fails
   */
  readonly role: 'home' | 'copy';
  /** False if everything is gone when the page is closed. */
  readonly lasts: boolean;
  /** Characters that fit into one record. What is longer is cut into several. */
  readonly most: number;
  /** Milliseconds after which a call counts as failed. */
  readonly patience: number;
  /** null if there is no such record. */
  read(name: string): Promise<string | null>;
  /** Resolves when the record is safe. A record is written whole or not at all. */
  write(name: string, text: string): Promise<void>;
  /** Does nothing if there is no such record. */
  remove(name: string): Promise<void>;
  names(): Promise<string[]>;
  /** Only for places that finish before this returns. True if the record is safe. */
  writeNow?(name: string, text: string): boolean;
}

/** Lets a call fail after some time. Its result, should it still come, is not used. */
export function within<T>(patience: number, what: string, call: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${what} takes too long`)), patience);
    const done = (settle: () => void) => {
      clearTimeout(timer);
      settle();
    };
    // Called here and now: a write that begins while the page is closing must not wait for a turn of its own.
    call().then(
      (value) => done(() => resolve(value)),
      (error: unknown) => done(() => reject(error)),
    );
  });
}

/** Keeps a word, looks whether it is there, and takes it away again. Throws if any of that fails. */
export async function tryOut(place: Place): Promise<Place> {
  const [name, word] = ['trial', String(Date.now())];
  await within(place.patience, `Trying ${place.id}`, async () => {
    await place.write(name, word);
    if ((await place.read(name)) !== word) throw new Error(`${place.id} forgets`);
    await place.remove(name);
  });
  return place;
}
