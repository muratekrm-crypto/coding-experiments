/**
 * Turns the events of the browser into what the player means, in the order it happened. Events
 * arrive between frames and are handed over at the start of the next one, so a quick tap is never
 * missed and a frame never sees half a change.
 */
import type { Action, Binding } from './actions.ts';
import type { Bindings } from './bindings.ts';
import { KeyNames } from './keynames.ts';
import { PointerLock } from './lock.ts';
import type { LockDocument, LockTarget } from './lock.ts';

export type CancelReason =
  /** The window lost the keyboard: Alt-Tab, a click elsewhere, a dialog. */
  | 'blur'
  /** The browser took the pointer back, usually because of Escape. */
  | 'lock'
  /** The game itself wants quiet, for a menu. */
  | 'suspended';

export type Signal =
  | { readonly type: 'press' | 'release'; readonly action: Action; readonly binding: Binding }
  /** `x` and `y` are in CSS pixels on the canvas. With the pointer locked they are null. */
  | { readonly type: 'move'; readonly x: number | null; readonly y: number | null; readonly dx: number; readonly dy: number }
  /** The pointer has just been locked. The click that asked for it has done its work with that. */
  | { readonly type: 'locked' }
  /** Whatever is going on ends here without having any effect. Every key counts as released. */
  | { readonly type: 'cancel'; readonly why: CancelReason };

export interface InputCanvas extends LockTarget {
  getBoundingClientRect(): { left: number; top: number; width: number; height: number };
}

export interface InputHost {
  canvas: InputCanvas;
  window: EventTarget;
  document: LockDocument & { readonly visibilityState?: string };
}

/** Which bit of `MouseEvent.buttons` belongs to which button. The browser has them in another order. */
const BUTTON_BITS = [1, 4, 2, 8, 16];
const NOTCH = 100;
const MOST_NOTCHES = 3;

function isTyping(target: EventTarget | null): boolean {
  const element = target as Partial<HTMLElement> | null;
  return element?.isContentEditable === true || /^(?:INPUT|TEXTAREA|SELECT)$/.test(element?.tagName ?? '');
}

export class Input {
  readonly bindings: Bindings;
  readonly names = new KeyNames();
  readonly lock: PointerLock;
  /** Whether a click may ask for the pointer now. */
  wantsLock: () => boolean = () => false;
  /** Size of the canvas in CSS pixels, read once a frame. */
  width = 1;
  height = 1;
  /** Where the real cursor was last seen on the canvas; null while it's somewhere else. */
  cursor: { x: number; y: number } | null = null;
  /** Where the mouse of a script is, which goes on moving while the pointer is locked. */
  readonly mouse = { x: 0, y: 0 };

  readonly #host: InputHost;
  readonly #off: (() => void)[] = [];
  readonly #down = new Set<Binding>();
  #queue: Signal[] = [];
  #pressed: ReadonlySet<Action> = new Set();
  #time = 0;
  #wheel = 0;
  #pausedAt = -Infinity;
  #suspended = false;
  #capture: ((binding: Binding | null) => void) | null = null;

  constructor(host: InputHost, bindings: Bindings) {
    this.#host = host;
    this.bindings = bindings;
    this.lock = new PointerLock(host.canvas, host.document, () => this.#time, this.#onLock);
    this.#measure();

    this.#listen(host.window, 'keydown', this.#onKeyDown);
    this.#listen(host.window, 'keyup', this.#onKeyUp);
    this.#listen(host.window, 'blur', () => this.#cancel('blur'));
    this.#listen(host.document, 'visibilitychange', () => {
      if (host.document.visibilityState === 'hidden') this.#cancel('blur');
    });
    // Mouse events rather than pointer events: those stay silent when a second button goes down.
    this.#listen(host.canvas, 'mousedown', this.#onMouseDown);
    this.#listen(host.window, 'mouseup', this.#onMouseUp);
    this.#listen(host.window, 'mousemove', this.#onMouseMove);
    this.#listen(host.window, 'mouseout', (event: MouseEvent) => {
      if (event.relatedTarget === null) this.cursor = null;
    });
    this.#listen(host.canvas, 'wheel', this.#onWheel, { passive: false });
    this.#listen(host.canvas, 'contextmenu', (event: Event) => event.preventDefault());
    this.#off.push(bindings.onChange(() => this.#cancel('suspended')));
    void this.names.ask();
  }

  /** Hands over what happened since the last frame, in order. Called once a frame, by the player. */
  frame(dt: number): readonly Signal[] {
    this.#time += dt;
    this.#measure();
    const signals = this.#queue;
    this.#queue = [];
    this.#pressed = new Set(signals.filter(({ type }) => type === 'press').map((signal) => (signal as { action: Action }).action));
    return signals;
  }

  /** True during the one frame in which the action was asked for, however short the tap was. */
  pressed(action: Action): boolean {
    return this.#pressed.has(action);
  }

  held(action: Action): boolean {
    return this.bindings.keys(action).some((key) => this.#down.has(key));
  }

  /** 1, 0 or -1 for two opposite actions. */
  axis(minus: Action, plus: Action): number {
    return Number(this.held(plus)) - Number(this.held(minus));
  }

  /** Lets go of everything and hears nothing until it ends, for menus and pages made of DOM. */
  suspend(on: boolean): void {
    if (on === this.#suspended) return;
    if (on) {
      this.#cancel('suspended');
      this.lock.release();
    }
    this.#suspended = on;
  }

  /** The next key, button or notch of the wheel, for "press a key". Null when it's Escape. */
  nextKey(): Promise<Binding | null> {
    this.#capture?.(null);
    this.#cancel('suspended');
    return new Promise((done) => {
      this.#capture = done;
    });
  }

  dispose(): void {
    this.lock.dispose();
    for (const off of this.#off) off();
  }

  #listen<E extends Event>(target: EventTarget, type: string, fn: (event: E) => void, options?: AddEventListenerOptions): void {
    target.addEventListener(type, fn as EventListener, options);
    this.#off.push(() => target.removeEventListener(type, fn as EventListener, options));
  }

  #measure(): void {
    const { width, height } = this.#host.canvas.getBoundingClientRect();
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  /** True when somebody is waiting for a key and got this one. */
  #captured(binding: Binding, event: Event): boolean {
    if (this.#capture === null) return false;
    event.preventDefault();
    const done = this.#capture;
    this.#capture = null;
    done(binding === 'Escape' ? null : binding);
    return true;
  }

  #press(binding: Binding): void {
    if (this.#down.has(binding)) return;
    // An action with two keys begins with the first and ends with the last.
    const actions = this.bindings.actions(binding).filter((action) => !this.held(action));
    this.#down.add(binding);
    for (const action of actions) this.#queue.push({ type: 'press', action, binding });
  }

  #release(binding: Binding): void {
    if (!this.#down.delete(binding)) return;
    for (const action of this.bindings.actions(binding)) {
      if (!this.held(action)) this.#queue.push({ type: 'release', action, binding });
    }
  }

  #cancel(why: CancelReason): void {
    this.#queue.push({ type: 'cancel', why });
    for (const binding of [...this.#down]) this.#release(binding);
    this.#down.clear();
    this.#wheel = 0;
    // Until it moves again nobody knows where it is.
    this.cursor = null;
  }

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    this.names.learn(event);
    if (event.code === '' || event.code === 'Unidentified') return;
    if (this.#captured(event.code, event)) return;
    if (this.#suspended || isTyping(event.target)) return;
    const actions = this.bindings.actions(event.code);
    if (actions.length === 0) return;
    // Ctrl+S or Alt+D is meant for the browser, unless the modifier itself has been given a job.
    if ((event.ctrlKey || event.metaKey || event.altKey) && !/^(?:Control|Alt|Meta)/.test(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (actions.includes('pause') && !this.#mayPause()) return;
    this.#press(event.code);
  };

  readonly #onKeyUp = (event: KeyboardEvent): void => {
    this.#release(event.code);
    // macOS doesn't tell when a key goes up while Cmd is down.
    if (/^Meta/.test(event.code)) for (const key of [...this.#down]) if (!/^Mouse/.test(key)) this.#release(key);
  };

  readonly #onMouseDown = (event: MouseEvent): void => {
    // The middle button would start scrolling, and the default of the others is to take the focus.
    if (event.button === 1) event.preventDefault();
    const binding = `Mouse${event.button}`;
    if (this.#captured(binding, event)) return;
    if (this.#suspended) return;
    this.#place(event);
    this.#press(binding);
    if (this.wantsLock()) this.lock.ask();
  };

  readonly #onMouseUp = (event: MouseEvent): void => {
    // The thumb buttons would leave the page.
    if (event.button > 2) event.preventDefault();
    this.#release(`Mouse${event.button}`);
  };

  readonly #onMouseMove = (event: MouseEvent): void => {
    // Released where we couldn't see it.
    BUTTON_BITS.forEach((bit, button) => {
      if ((event.buttons & bit) === 0) this.#release(`Mouse${button}`);
    });
    if (this.#suspended) return;
    if (!this.lock.held) return this.#place(event);
    // Some systems report one wild jump of half a screen now and then. No hand does that in one event.
    const most = Math.max(200, this.width / 2);
    const [dx, dy] = [event.movementX, event.movementY];
    if (Math.abs(dx) > most || Math.abs(dy) > most) return;
    this.mouse.x += dx;
    this.mouse.y += dy;
    if (dx !== 0 || dy !== 0) this.#queue.push({ type: 'move', x: null, y: null, dx, dy });
  };

  /** Follows the real cursor. Differences come from the places, so nothing is lost between events. */
  #place(event: MouseEvent): void {
    if (this.lock.held) return;
    const box = this.#host.canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const known = this.cursor;
    const inside = x >= 0 && y >= 0 && x <= box.width && y <= box.height;
    this.cursor = inside || this.#down.size > 0 ? { x, y } : null;
    [this.mouse.x, this.mouse.y] = [x, y];
    if (known?.x === x && known.y === y) return;
    this.#queue.push({ type: 'move', x, y, dx: known === null ? 0 : x - known.x, dy: known === null ? 0 : y - known.y });
  }

  readonly #onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    // Lines and pages, as some mice count, in the pixels of the others.
    this.#wheel += event.deltaY * [1, NOTCH / 3, NOTCH][event.deltaMode]!;
    const notches = Math.trunc(this.#wheel / NOTCH);
    if (notches === 0) return;
    this.#wheel -= notches * NOTCH;
    const binding = notches > 0 ? 'WheelDown' : 'WheelUp';
    if (this.#captured(binding, event) || this.#suspended) return;
    // The flick of a trackpad shouldn't run through the whole tool roll.
    for (let i = 0; i < Math.min(MOST_NOTCHES, Math.abs(notches)); i++) {
      this.#press(binding);
      this.#release(binding);
    }
  };

  readonly #onLock = (held: boolean, meant: boolean): void => {
    this.cursor = null;
    if (held) {
      this.#queue.push({ type: 'locked' });
      return;
    }
    if (meant) return;
    this.#cancel('lock');
    // The browser keeps the Escape that ended the lock to itself, but the player pressed it.
    if (this.#suspended || !this.#mayPause()) return;
    this.#queue.push({ type: 'press', action: 'pause', binding: 'Escape' }, { type: 'release', action: 'pause', binding: 'Escape' });
  };

  /** Some browsers send both, the key and the end of the lock. That's one pause. */
  #mayPause(): boolean {
    const again = this.#time - this.#pausedAt < 0.3;
    if (!again) this.#pausedAt = this.#time;
    return !again;
  }
}
