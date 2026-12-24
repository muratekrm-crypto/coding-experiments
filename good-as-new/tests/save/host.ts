/**
 * Browser storage that can be broken on purpose. Both stand in for the real thing as far as
 * `src/app/storage.ts` uses it, with the same names of errors and the same order of events.
 */
import { Saves } from '../../src/app/save.ts';
import type { Notice, SavesOptions } from '../../src/app/save.ts';
import { Database, SmallStore } from '../../src/app/storage.ts';

const refusal = (name: string) => new DOMException(`made up: ${name}`, name);

/** What is wrong with the database at the moment. */
export type DatabaseTrouble =
  | 'missing'
  /** Throws when it is only looked at, like a page in a sandboxed frame. */
  | 'blocked'
  /** Firefox in a private window. */
  | 'private'
  | 'full'
  /** The room runs out only when the transaction is about to end. */
  | 'full-late'
  | 'silent-open' | 'silent'
  /** Answers at once, but the page has something else to do for longer than it is patient. */
  | 'busy'
  /** Opens, but every transaction is aborted. */
  | 'aborts';

export class FakeDatabase {
  readonly texts = new Map<string, unknown>();
  trouble: DatabaseTrouble | null = null;
  /** The browser closes the connection behind our back. */
  dropped = false;
  opened = 0;

  find = (): IDBFactory | undefined => {
    if (this.trouble === 'missing') return undefined;
    if (this.trouble === 'blocked') throw refusal('SecurityError');
    return { open: () => this.#open() } as unknown as IDBFactory;
  };

  #open(): unknown {
    this.opened++;
    const request: Record<string, any> = { error: null, result: this.#connection() };
    if (this.trouble === 'silent-open') return request;
    if (this.trouble === 'busy') setTimeout(() => { for (const until = performance.now() + 60; performance.now() < until;); });
    const answer = this.trouble === 'busy' ? (work: () => void) => setTimeout(() => setImmediate(work)) : setImmediate;
    answer(() => {
      if (this.trouble === 'private') {
        request.error = refusal('InvalidStateError');
        return request.onerror();
      }
      if (this.opened === 1) request.onupgradeneeded();
      request.onsuccess();
    });
    return request;
  }

  #connection(): unknown {
    let open = true;
    return {
      createObjectStore: () => {},
      close: () => { open = false; },
      transaction: () => {
        if (this.dropped) {
          this.dropped = false;
          open = false;
        }
        if (!open) throw refusal('InvalidStateError');
        return this.#transaction();
      },
    };
  }

  #transaction(): unknown {
    const changes = new Map<string, unknown>();
    let writes = false;
    const done: (() => void)[] = [];
    const request = (work: () => unknown) => {
      const made: { result?: unknown } = {};
      done.push(() => { made.result = work(); });
      return made;
    };
    const transaction: Record<string, any> = {
      error: null,
      objectStore: () => ({
        get: (key: string) => request(() => this.texts.get(key)),
        put: (text: unknown, key: string) => {
          if (this.trouble === 'full') throw refusal('QuotaExceededError');
          writes = true;
          return request(() => changes.set(key, text));
        },
        delete: (key: string) => request(() => changes.set(key, undefined)),
      }),
    };
    if (this.trouble === 'silent') return transaction;
    setImmediate(() => {
      const why = this.trouble === 'aborts' ? 'UnknownError' : this.trouble === 'full-late' && writes ? 'QuotaExceededError' : null;
      if (why !== null) {
        transaction.error = refusal(why);
        return transaction.onabort();
      }
      for (const work of done) work();
      for (const [key, text] of changes) {
        if (text === undefined) this.texts.delete(key);
        else this.texts.set(key, text);
      }
      transaction.oncomplete?.();
    });
    return transaction;
  }
}

export class FakeStorage {
  readonly texts = new Map<string, string>();
  trouble: 'blocked' | 'full' | 'forgetful' | null = null;

  find = (): Storage | null => {
    if (this.trouble === 'blocked') throw refusal('SecurityError');
    return this as unknown as Storage;
  };

  getItem(key: string): string | null {
    return this.texts.get(key) ?? null;
  }

  setItem(key: string, text: string): void {
    if (this.trouble === 'full') throw refusal('QuotaExceededError');
    if (this.trouble !== 'forgetful') this.texts.set(key, text);
  }

  removeItem(key: string): void {
    this.texts.delete(key);
  }
}

/** What is left when the browser is closed and opened again. */
export interface Disk {
  database: FakeDatabase;
  small: FakeStorage;
}

export const disk = (): Disk => ({ database: new FakeDatabase(), small: new FakeStorage() });

/** One visit: a tab with a very small game, on some disk. */
export interface Visit {
  saves: Saves;
  /** The state of the game. */
  game: Record<string, unknown> | null;
  told: Notice[];
  codes(): string[];
}

export function visit({ database, small }: Disk, options: Partial<SavesOptions> = {}): Visit {
  const here: Visit = {
    game: { v: options.version ?? 1, step: 0 },
    told: [],
    codes: () => here.told.splice(0).map(({ code }) => code),
    saves: new Saves({
      take: () => (here.game === null ? null : JSON.stringify(here.game)),
      give: (state) => { here.game = JSON.parse(state) as Record<string, unknown>; },
      glance: () => ({ day: Number(here.game?.step ?? 0), minute: 500, money: 7 }),
      version: 1,
      // Short, for the tests that wait for a database that never answers. A slow machine doesn't use it up: it is counted in turns.
      places: [new Database(database.find, 40), new SmallStore(small.find)],
      every: 60,
      rest: 150,
      ...options,
    }),
  };
  here.saves.on('notice', (notice) => here.told.push(notice));
  return here;
}
