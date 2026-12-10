// One slot, one tab. A slot is taken with a Web Lock named after it and held
// for as long as the shift is open here; another tab asking for the same slot
// is refused at once (ifAvailable) and says so in plain words. Where the browser
// has no Web Locks the slot is simply taken: refusing to play would be worse.

export interface SlotLock {
  /** Let the lock go; resolves once another tab could take it. */
  release(): Promise<void>;
}

export interface LockProvider {
  /** Take the lock, or null when another tab holds it. */
  take(name: string): Promise<SlotLock | null>;
  /** Names of locks held anywhere on this site, or null when the browser cannot tell. */
  held(): Promise<string[] | null>;
}

interface LockManagerLike {
  request(name: string, options: { ifAvailable: boolean }, cb: (lock: unknown) => Promise<void> | void): Promise<unknown>;
  query(): Promise<{ held?: { name?: string }[] }>;
}

export class WebLocks implements LockProvider {
  private readonly locks: LockManagerLike;

  private constructor(locks: LockManagerLike) {
    this.locks = locks;
  }

  /** Web Locks when the browser has them, otherwise locks that always succeed. */
  static create(): LockProvider {
    const locks = typeof navigator !== 'undefined' ? (navigator as { locks?: LockManagerLike }).locks : undefined;
    return locks && typeof locks.request === 'function' ? new WebLocks(locks) : new FreeLocks();
  }

  take(name: string): Promise<SlotLock | null> {
    return new Promise((resolve) => {
      let answered = false;
      const request = this.locks.request(name, { ifAvailable: true }, (lock) => {
        answered = true;
        if (!lock) {
          resolve(null);
          return;
        }
        // Held until release() settles this promise; the request itself settles
        // once the lock has been let go (the callback always runs after `gone` is set).
        return new Promise<void>((letGo) =>
          resolve({
            release: () => {
              letGo();
              return gone;
            },
          }),
        );
      });
      const gone = request.then(
        () => undefined,
        () => undefined,
      );
      request.catch(() => {
        // The request itself failed (a context without locks): play without one.
        if (!answered) resolve({ release: () => Promise.resolve() });
      });
    });
  }

  async held(): Promise<string[] | null> {
    try {
      const q = await this.locks.query();
      return (q.held ?? []).map((l) => String(l.name ?? ''));
    } catch {
      return null;
    }
  }
}

/** No Web Locks: every slot can be taken. */
export class FreeLocks implements LockProvider {
  take(): Promise<SlotLock | null> {
    return Promise.resolve({ release: () => Promise.resolve() });
  }

  held(): Promise<string[] | null> {
    return Promise.resolve(null);
  }
}

/** Locks shared by every instance made from one `tabs` set: two "tabs" in a rule test. */
export class MemoryLocks implements LockProvider {
  private readonly tabs: Set<string>;

  constructor(shared: Set<string> = new Set()) {
    this.tabs = shared;
  }

  take(name: string): Promise<SlotLock | null> {
    if (this.tabs.has(name)) return Promise.resolve(null);
    this.tabs.add(name);
    let held = true;
    return Promise.resolve({
      release: () => {
        if (held) this.tabs.delete(name);
        held = false;
        return Promise.resolve();
      },
    });
  }

  held(): Promise<string[] | null> {
    return Promise.resolve([...this.tabs]);
  }
}
