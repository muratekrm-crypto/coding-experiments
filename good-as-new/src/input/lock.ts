/**
 * Pointer lock, which a browser may grant, refuse, take back or not know at all. Nothing depends on
 * it: whenever it isn't held, the view is turned by dragging.
 */

/** `lost` was held once and is asked for again at the next click; `refused` is not. */
export type LockState = 'none' | 'asking' | 'held' | 'refused' | 'lost';

export interface LockTarget extends EventTarget {
  requestPointerLock?(): Promise<void> | void;
}

export interface LockDocument extends EventTarget {
  readonly pointerLockElement: unknown;
  exitPointerLock?(): void;
}

/** After Escape, browsers refuse for a little more than a second. That is no answer for good. */
const COOL_DOWN = 2;

export class PointerLock {
  state: LockState = 'none';
  readonly #target: LockTarget;
  readonly #document: LockDocument;
  readonly #time: () => number;
  readonly #changed: (held: boolean, meant: boolean) => void;
  #lostAt = -Infinity;
  /** We gave it back ourselves, so its end is no surprise. */
  #leaving = false;

  /** `changed` hears when the lock begins or ends, and whether the end was meant by the game. */
  constructor(target: LockTarget, page: LockDocument, time: () => number, changed: (held: boolean, meant: boolean) => void) {
    this.#target = target;
    this.#document = page;
    this.#time = time;
    this.#changed = changed;
    page.addEventListener('pointerlockchange', this.#onChange);
    page.addEventListener('pointerlockerror', this.#onError);
  }

  get held(): boolean {
    return this.state === 'held';
  }

  /** Has to be called from a click or a key press. Does nothing after a refusal. */
  ask(): void {
    if (this.state === 'held' || this.state === 'asking' || this.state === 'refused') return;
    if (typeof this.#target.requestPointerLock !== 'function') {
      this.state = 'refused';
      return;
    }
    this.state = 'asking';
    try {
      // No options: some browsers reject what they don't know. Older ones return nothing.
      const answer = this.#target.requestPointerLock();
      if (answer instanceof Promise) answer.catch(this.#onError);
    } catch {
      this.#onError();
    }
  }

  /** Lets the next click ask again, for a button in the settings. */
  forgive(): void {
    if (this.state === 'refused') this.state = 'none';
  }

  /** Gives the pointer back, for example while a menu is open. */
  release(): void {
    if (this.state === 'asking') this.state = 'none';
    if (this.state !== 'held') return;
    this.#leaving = true;
    this.#document.exitPointerLock?.();
  }

  dispose(): void {
    this.release();
    this.#document.removeEventListener('pointerlockchange', this.#onChange);
    this.#document.removeEventListener('pointerlockerror', this.#onError);
  }

  readonly #onChange = (): void => {
    const held = this.#document.pointerLockElement === this.#target;
    if (held === this.held) return;
    if (held) {
      const wanted = this.state === 'asking';
      this.state = 'held';
      this.#changed(true, true);
      // It came after we had changed our mind.
      if (!wanted) this.release();
      return;
    }
    const meant = this.#leaving;
    this.#leaving = false;
    this.state = meant ? 'none' : 'lost';
    if (!meant) this.#lostAt = this.#time();
    this.#changed(false, meant);
  };

  // A refusal arrives as an event, as a rejected promise, or as both.
  readonly #onError = (): void => {
    if (this.state !== 'asking') return;
    this.state = this.#time() - this.#lostAt < COOL_DOWN ? 'lost' : 'refused';
  };
}
