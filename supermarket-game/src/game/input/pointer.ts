/**
 * Who has the mouse. With the pointer lock it turns the view and the aim is the middle of the picture; without it the
 * cursor stays and is the aim. Some pages refuse the lock, some know it only without options, and any of them may end
 * it at any time: each answer is remembered until the page is closed, and the game goes on in either way.
 */

/**
 * locked   the mouse turns the view
 * free     the cursor is the aim
 * waiting  a click will ask for the lock
 * away     a page of the interface has the mouse
 */
export type PointerMode = 'locked' | 'free' | 'waiting' | 'away';

/** The parts of the browser this needs, so that tests can stand in for it. */
export interface Lockable {
  requestPointerLock(options?: { unadjustedMovement?: boolean }): Promise<void> | void;
}
export interface LockOwner extends EventTarget {
  readonly pointerLockElement: unknown;
  exitPointerLock(): void;
}

export interface Pointer {
  readonly mode: PointerMode;
  /** From within a click or a key press: asks for the lock, unless the player or the browser prefers a free cursor. */
  ask(): void;
  /**
   * From within the click that closes a page for good: asks now, because the browser forgets that click after a few seconds, and
   * a shop can take longer than that. If it says no, the next click asks again as if nothing had been.
   */
  askAhead(): void;
  /** From one way of looking to the other. */
  toggle(): void;
  /** The setting: a free cursor by choice. */
  prefer(free: boolean): void;
  /** A page takes the mouse, or gives it back. */
  give(toPage: boolean): void;
  stop(): void;
}

export interface PointerOptions {
  /** The browser has ended the lock, with Escape or because the page lost the focus. */
  onLost(): void;
  onChange(mode: PointerMode): void;
  /** Runs a function later; the time in milliseconds. */
  later(call: () => void, ms: number): void;
}

/** After Escape some browsers refuse the lock for a moment. */
const AGAIN = 1300;
/** A browser that says nothing at all for so long has refused. */
const SILENCE = 1500;

export function createPointer(element: Lockable, owner: LockOwner, { onLost, onChange, later }: PointerOptions): Pointer {
  /** What this browser has said so far. `raw` is the movement of the mouse as it is, without the acceleration of the desk. */
  let answer: 'raw' | 'plain' | 'refused' | null = null;
  /** The lock has been there before, so a refusal is only for the moment. */
  let hasWorked = false;
  let isFreeByChoice = false;
  let isPage = false;
  /** The page took the mouse from the lock, so the lock comes back after it. */
  let wasLocked = false;
  /** The browser took the lock away and nobody has had it since. The menu that opens then gives it back, too. */
  let isLost = false;
  /** We have ended the lock ourselves. */
  let isOurs = false;
  let isAsking = false;
  /** The page that has the mouse is about to close, so the lock may come before that. */
  let isAhead = false;
  /** For browsers whose request returns nothing: the events tell how it went. */
  let told: { yes(): void; no(why: Error): void } | null = null;
  let mode: PointerMode = 'waiting';

  const isLocked = () => owner.pointerLockElement === element;

  function settle(): void {
    const next: PointerMode = isPage ? 'away' : isLocked() ? 'locked' : isFreeByChoice || answer === 'refused' ? 'free' : 'waiting';
    if (next === mode) return;
    mode = next;
    onChange(mode);
  }

  function request(options?: { unadjustedMovement: boolean }): Promise<void> {
    return new Promise((resolve, reject) => {
      later(() => reject(new Error('No answer')), SILENCE);
      const asked = element.requestPointerLock(options);
      if (asked) asked.then(resolve, reject);
      else told = { yes: resolve, no: reject };
    });
  }

  async function ask(isSecond = false): Promise<void> {
    if ((isPage && !isAhead) || isFreeByChoice || answer === 'refused' || isLocked() || isAsking) return;
    isAsking = true;
    try {
      if (answer !== 'plain') {
        try {
          await request({ unadjustedMovement: true });
          answer = 'raw';
          return;
        } catch {
          // Most often it only does not know the option.
        }
      }
      await request();
      answer = 'plain';
    } catch {
      if (isAhead) answer = null;
      else if (!hasWorked) answer = 'refused';
      else if (!isSecond) later(() => mode === 'waiting' && void ask(true), AGAIN);
    } finally {
      isAsking = false;
      settle();
    }
  }

  function leave(): void {
    if (!isLocked()) return;
    isOurs = true;
    owner.exitPointerLock();
  }

  const changed = () => {
    if (isLocked()) {
      hasWorked = true;
      isLost = false;
      told?.yes();
      // Too late: somebody has opened a page meanwhile, or chosen the cursor.
      if ((isPage && !isAhead) || isFreeByChoice) leave();
      settle();
      return;
    }
    const wasLost = mode === 'locked' && !isOurs;
    isOurs = false;
    settle();
    if (!wasLost) return;
    isLost = true;
    onLost();
  };
  const failed = () => told?.no(new Error('Refused'));
  owner.addEventListener('pointerlockchange', changed);
  owner.addEventListener('pointerlockerror', failed);

  return {
    get mode() {
      return mode;
    },
    ask: () => void ask(),
    askAhead() {
      isAhead = isPage;
      void ask();
    },
    toggle() {
      if (isPage) return;
      isFreeByChoice = mode !== 'free';
      // Whoever wants the lock back wants it tried again, whatever the browser said before.
      if (!isFreeByChoice && answer === 'refused') answer = null;
      leave();
      settle();
      void ask();
    },
    prefer(free) {
      isFreeByChoice = free;
      if (free) leave();
      // Chosen on a page: the view turns with the mouse as soon as the page has gone.
      else if (isPage) wasLocked = true;
      settle();
    },
    give(toPage) {
      if (toPage === isPage) return;
      if (toPage) wasLocked = mode === 'locked' || isLost;
      isPage = toPage;
      isAhead = false;
      if (toPage) leave();
      settle();
      if (!toPage && wasLocked) void ask();
    },
    stop() {
      leave();
      owner.removeEventListener('pointerlockchange', changed);
      owner.removeEventListener('pointerlockerror', failed);
    },
  };
}
