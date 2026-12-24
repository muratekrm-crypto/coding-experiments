/**
 * One finger for all papers. With the mouse free it is the real mouse. With the mouse locked the
 * browser clicks on nothing, so it is the cursor of the game, and `elementFromPoint` says what lies
 * under it. With the keyboard it is whatever is marked. All three end in the same three functions:
 * `#aim`, `#press`, `#release`. At most one thing is marked at any time.
 *
 * It hears window events before `src/input` does and keeps to itself what belongs to a paper.
 */
import type { Binding } from '../input/actions.ts';

export interface Pickable {
  /** Pressed: by a click, by Enter, by whatever key the player uses for "act". */
  pick?(): void;
  /** Marked or no longer marked. */
  hot?(on: boolean): void;
  /** Follows the mouse while it is held. `x` in pixels of the page. */
  drag?(x: number, y: number, phase: 'begin' | 'move' | 'end'): void;
  /** Left and right on the keyboard, and the wheel. False if there was nothing to move. */
  nudge?(by: 1 | -1): boolean | void;
}

/** `player.pointer` is one. */
export interface GameCursor {
  readonly at: { readonly x: number; readonly y: number };
  readonly locked: boolean;
  readonly mode: 'look' | 'hand';
}

export interface FingerHost {
  root: HTMLElement;
  cursor(): GameCursor | null;
  /** What the player has made this key mean. */
  means(binding: Binding): readonly string[];
  /** Pixels of the cursor for a pixel of the mouse. */
  speed(): number;
}

/** What a paper that lies open does with keys. */
export interface KeyTaker {
  readonly element: HTMLElement;
  /** `screen`: every key is its own. `list`: up and down, and across only where something can be moved. */
  readonly keys: 'screen' | 'list';
  /** While somebody walks with the mouse locked, the mouse moves over the paper and not the head. */
  readonly takesMouse: boolean;
  /** Escape on a screen; the right button or the key for putting down on a small paper. */
  back?(): void;
  /** Any other key. True if it was used. */
  key?(event: KeyboardEvent): boolean;
}

const PICK = '[data-pick]';
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
/** A click that was meant for the world shouldn't answer a question that has just landed under it. */
const SETTLE = 0.18;

const typing = (element: Element | null): boolean => element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement;

export class Finger {
  /** Where the cursor of the game has to be drawn, or null when the browser draws its own. */
  own: { x: number; y: number } | null = null;
  /** A key is being chosen for an action, so nothing here may take it. */
  waiting = false;
  marked: HTMLElement | null = null;
  /** Slips that can be reached whatever else lies open. */
  readonly always = new Set<HTMLElement>();
  /** Answers the newest slip by a key, with its first or its last answer. False if there is none. */
  answer: ((which: 'first' | 'last') => boolean) | null = null;
  /** The keyboard was used last: then the mark has to be stronger, because no cursor leads to it. */
  byKey = false;

  readonly #host: FingerHost;
  readonly #things = new WeakMap<HTMLElement, Pickable>();
  readonly #off: (() => void)[] = [];
  #takers: readonly KeyTaker[] = [];
  #held: { element: HTMLElement; thing: Pickable } | null = null;
  /** The button went down on something else, so nothing here is meant until it goes up. */
  #elsewhere = false;
  #time = 0;
  #laid = -Infinity;
  #wheel = 0;

  constructor(host: FingerHost) {
    this.#host = host;
    const listen = <K extends keyof WindowEventMap>(type: K, fn: (event: WindowEventMap[K]) => void) => {
      const options = { capture: true, passive: false };
      window.addEventListener(type, fn, options);
      this.#off.push(() => window.removeEventListener(type, fn, options));
    };
    listen('mousemove', this.#onMove);
    listen('mousedown', this.#onDown);
    listen('mouseup', this.#onUp);
    listen('wheel', this.#onWheel);
    listen('keydown', this.#onKey);
    listen('keyup', () => this.#rises());
    listen('contextmenu', (event) => {
      if (this.#over(event.clientX, event.clientY)) event.preventDefault();
    });
    listen('blur', () => {
      this.#let();
      this.#rises();
    });
  }

  dispose(): void {
    for (const off of this.#off) off();
  }

  /** Makes an element something that can be chosen. */
  can(element: HTMLElement, label: string, thing: Pickable, role = 'button'): void {
    element.dataset.pick = '';
    element.tabIndex = -1;
    element.setAttribute('role', role);
    element.setAttribute('aria-label', label);
    this.#things.set(element, thing);
  }

  /** A paper that wants an answer. The last one has the keys. Returns how to take it away again. */
  take(taker: KeyTaker): () => void {
    this.#takers = [...this.#takers, taker];
    this.#laid = this.#time;
    // What was marked on the paper below isn't reachable any more, until this one is gone again.
    const before = this.marked;
    this.mark(null);
    this.own = null;
    return () => {
      this.#takers = this.#takers.filter((other) => other !== taker);
      if (this.marked !== null && taker.element.contains(this.marked)) this.mark(null);
      if (this.#held !== null && taker.element.contains(this.#held.element)) this.#held = null;
      this.own = null;
      // Whoever uses the keys goes on where they were.
      if (this.byKey && this.marked === null && before !== null && this.choices().includes(before)) this.mark(before, true);
    };
  }

  get top(): KeyTaker | null {
    return this.#takers.at(-1) ?? null;
  }

  /** The mouse is locked and turns the head, so nothing leads it to a slip. */
  get away(): boolean {
    const cursor = this.#host.cursor();
    return cursor?.locked === true && cursor.mode === 'look' && this.top === null;
  }

  mark(element: HTMLElement | null, byKey = this.byKey): void {
    this.byKey = byKey;
    this.#host.root.classList.toggle('by-key', byKey);
    if (element === this.marked) return;
    const before = this.marked;
    this.marked = element;
    if (before !== null) {
      before.classList.remove('hot');
      this.#things.get(before)?.hot?.(false);
      if (document.activeElement === before) before.blur();
    }
    if (element === null) return;
    element.classList.add('hot');
    // Somebody who is typing keeps the focus until they choose to leave.
    if (!typing(document.activeElement) || byKey) element.focus({ preventScroll: true });
    this.#things.get(element)?.hot?.(true);
  }

  /** Everything on the top paper that can be chosen, in reading order. What is only there to be held (`presentation`) isn't a choice. */
  choices(within: readonly (ParentNode | null)[] = [this.top?.element ?? null, ...this.always]): HTMLElement[] {
    return within.flatMap((one) => (one === null ? [] : [...one.querySelectorAll<HTMLElement>(PICK)]))
      .filter((element) => element.offsetParent !== null && !element.hasAttribute('aria-disabled') && element.getAttribute('role') !== 'presentation' && element.closest('.answered') === null);
  }

  first(): void {
    this.mark(this.choices()[0] ?? null, true);
  }

  /** Once a frame. With the mouse locked, this is where the cursor meets the paper. */
  frame(dt: number): void {
    this.#time += dt;
    const cursor = this.#host.cursor();
    if (cursor?.locked !== true) {
      this.own = null;
      return;
    }
    const taker = this.top;
    if (cursor.mode === 'look') {
      // The mouse turns the head, unless a paper has asked for it.
      if (taker === null || !taker.takesMouse) {
        this.own = null;
        return;
      }
      if (this.own === null) this.own = this.#entrance(taker.element);
    } else {
      this.own = this.#over(cursor.at.x, cursor.at.y) || this.#held !== null ? { x: cursor.at.x, y: cursor.at.y } : null;
    }
    if (!this.byKey || this.#moved) this.#aim(cursor.mode === 'look' ? this.own!.x : cursor.at.x, cursor.mode === 'look' ? this.own!.y : cursor.at.y);
    this.#moved = false;
  }

  #moved = false;
  #keyDown: string | null = null;
  #whenUp: (() => void)[] = [];

  /** Once the key that chose something is up again, so that it isn't taken for the next answer. */
  up(): Promise<void> {
    return this.#keyDown === null ? Promise.resolve() : new Promise((resolve) => { this.#whenUp.push(resolve); });
  }

  #rises(): void {
    this.#keyDown = null;
    for (const resolve of this.#whenUp.splice(0)) resolve();
  }

  /** Beside the first line rather than on it, so nothing is chosen before the hand moves. */
  #entrance(paper: HTMLElement): { x: number; y: number } {
    const box = (this.choices([paper])[0] ?? paper).getBoundingClientRect();
    return { x: box.right - box.width * 0.2, y: box.bottom + 6 };
  }

  #onSlip(element: HTMLElement): boolean {
    return [...this.always].some((slip) => slip.contains(element));
  }

  #at(x: number, y: number): HTMLElement | null {
    const element = document.elementFromPoint(x, y);
    return element !== null && this.#host.root.contains(element) ? (element as HTMLElement) : null;
  }

  #over(x: number, y: number): boolean {
    return this.#at(x, y) !== null;
  }

  #aim(x: number, y: number): void {
    if (this.#held !== null) {
      this.#held.thing.drag?.(x, y, 'move');
      return;
    }
    if (this.#elsewhere) return;
    const under = this.#at(x, y)?.closest<HTMLElement>(PICK) ?? null;
    const paper = this.top;
    const mine = under !== null && !under.hasAttribute('aria-disabled')
      // A screen covers everything below it.
      && (paper === null || paper.keys === 'list' || paper.element.contains(under) || this.#onSlip(under));
    if (mine) this.mark(under, false);
    else if (!this.byKey) this.mark(null, false);
  }

  /** True if it belonged to a paper. */
  #press(x: number, y: number): boolean {
    if (!this.#over(x, y)) return false;
    this.#aim(x, y);
    const element = this.marked;
    const under = this.#at(x, y);
    if (element === null || under === null || !element.contains(under)) return true;
    const thing = this.#things.get(element);
    if (thing === undefined) return true;
    if (this.#time - this.#laid < SETTLE && this.top?.keys === 'list') return true;
    this.#held = { element, thing };
    element.classList.add('down');
    if (thing.drag !== undefined) thing.drag(x, y, 'begin');
    // At the press and not at the release: it has to answer at once.
    else this.choose(element);
    return true;
  }

  #release(x: number, y: number): void {
    if (this.#held === null) return;
    const { thing } = this.#held;
    this.#let();
    thing.drag?.(x, y, 'end');
  }

  #let(): void {
    this.#held?.element.classList.remove('down');
    this.#held = null;
    this.#elsewhere = false;
  }

  choose(element: HTMLElement): void {
    this.#things.get(element)?.pick?.();
  }

  /** Where the mouse is, whoever moves it. */
  #place(event: MouseEvent): { x: number; y: number } | null {
    const cursor = this.#host.cursor();
    if (cursor?.locked !== true) return { x: event.clientX, y: event.clientY };
    if (this.own !== null) return this.own;
    return cursor.mode === 'hand' ? cursor.at : null;
  }

  readonly #onMove = (event: MouseEvent): void => {
    if (this.waiting) return;
    if (event.buttons === 0 && (this.#held !== null || this.#elsewhere)) this.#let();
    const cursor = this.#host.cursor();
    if (cursor?.locked === true) {
      if (event.movementX === 0 && event.movementY === 0) return;
      this.#moved = true;
      if (cursor.mode !== 'look' || this.own === null) return;
      event.stopPropagation();
      const speed = this.#host.speed();
      this.own = {
        x: Math.min(window.innerWidth - 1, Math.max(0, this.own.x + event.movementX * speed)),
        y: Math.min(window.innerHeight - 1, Math.max(0, this.own.y + event.movementY * speed)),
      };
      this.byKey = false;
      return;
    }
    this.#aim(event.clientX, event.clientY);
  };

  readonly #onDown = (event: MouseEvent): void => {
    if (this.waiting) return;
    const at = this.#place(event);
    if (at === null) return;
    const on = this.#over(at.x, at.y);
    if (this.#back(event, on)) return;
    const acts = event.button === 0 || this.#host.means(`Mouse${event.button}`).includes('act');
    if (!on) {
      this.#elsewhere = true;
      // In look mode the mouse is the paper's as long as it lies there, so the click is too.
      if (this.own !== null) event.stopPropagation();
      return;
    }
    const under = this.#at(at.x, at.y);
    if (typing(under)) return;
    event.preventDefault();
    event.stopPropagation();
    if (typing(document.activeElement)) (document.activeElement as HTMLElement).blur();
    if (acts) this.#press(at.x, at.y);
  };

  /** The right button puts a small paper away, but only when it is meant for the paper. */
  #back(event: MouseEvent, on: boolean): boolean {
    const taker = this.top;
    if (event.button !== 2 || taker?.back === undefined || !(on || this.own !== null || taker.keys === 'screen')) return false;
    event.preventDefault();
    event.stopPropagation();
    taker.back();
    return true;
  }

  readonly #onUp = (event: MouseEvent): void => {
    const at = this.#place(event);
    this.#release(at?.x ?? 0, at?.y ?? 0);
    this.#elsewhere = false;
  };

  readonly #onWheel = (event: WheelEvent): void => {
    if (this.waiting) return;
    const at = this.#place(event);
    if (at === null || !(this.#over(at.x, at.y) || this.own !== null)) return;
    if (typing(this.#at(at.x, at.y))) return;
    event.preventDefault();
    event.stopPropagation();
    this.#wheel += event.deltaY * [1, 33, 100][event.deltaMode]!;
    while (Math.abs(this.#wheel) >= 100) {
      const by = this.#wheel > 0 ? 1 : -1;
      this.#wheel -= by * 100;
      if (!this.nudge(by === 1 ? -1 : 1) && this.top?.keys === 'list') this.#step(by);
    }
  };

  /** False if what is marked has nothing to move. */
  nudge(by: 1 | -1): boolean {
    const thing = this.marked === null ? undefined : this.#things.get(this.marked);
    return thing?.nudge !== undefined && thing.nudge(by) !== false;
  }

  readonly #onKey = (event: KeyboardEvent): void => {
    const taker = this.top;
    this.#keyDown = event.code;
    if (this.waiting || event.ctrlKey || event.metaKey || event.altKey) return;
    const mine = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (taker === null) {
      if (this.away && !typing(document.activeElement)) {
        const which = event.code === 'Enter' || event.code === 'NumpadEnter' ? 'first' : event.code === 'Backspace' ? 'last' : null;
        if (which !== null && (event.repeat || this.answer?.(which) === true)) mine();
        return;
      }
      // Nothing lies open but perhaps a slip that wants to be read. Enter goes to its first answer, left and
      // right to the others, and Enter takes the one that is marked.
      const slips = this.choices();
      if (slips.length === 0 || typing(document.activeElement)) return;
      const marked = this.byKey && this.marked !== null && slips.includes(this.marked) ? this.marked : null;
      const aside = event.code === 'Tab' ? (event.shiftKey ? -1 : 1) : ARROWS[event.code]?.[0] ?? 0;
      if (marked !== null && aside !== 0) {
        mine();
        return this.#step(aside as 1 | -1);
      }
      if (event.code !== 'Enter' && event.code !== 'NumpadEnter') return;
      mine();
      if (event.repeat) return;
      if (this.marked !== null) return this.choose(this.marked);
      const newest = slips.at(-1)!.parentElement;
      this.mark(slips.find((one) => one.parentElement === newest)!, true);
      return;
    }
    const screen = taker.keys === 'screen';
    const field = document.activeElement;
    // A field that is only there to be copied from has nothing to lose.
    if (typing(field) && !(event.code === 'Escape' && (field as HTMLTextAreaElement).readOnly)) {
      if (event.code !== 'Escape' && event.code !== 'Tab') return event.stopPropagation();
      (field as HTMLElement).blur();
      mine();
      if (event.code === 'Tab') this.#step(event.shiftKey ? -1 : 1);
      return;
    }
    if (screen && event.code === 'Escape') {
      mine();
      if (!event.repeat) taker.back?.();
      return;
    }
    if (screen && event.code === 'Tab') {
      mine();
      return this.#step(event.shiftKey ? -1 : 1);
    }
    const arrow = ARROWS[event.code];
    if (arrow !== undefined) {
      if (arrow[0] !== 0 && this.nudge(arrow[0] as 1 | -1)) return mine();
      // Left and right belong to the car as long as nothing on the paper wants them.
      if (!screen && arrow[0] !== 0 && taker.element.dataset.across === undefined) return;
      mine();
      return this.#go(arrow);
    }
    const means = this.#host.means(event.code);
    if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space' || means.includes('act')) {
      if (this.marked === null) {
        // The mouse has left the lines: the key finds its way back to the first, and says so before it chooses.
        if (screen) {
          mine();
          if (!event.repeat) this.first();
        }
        return;
      }
      mine();
      this.byKey = true;
      if (!event.repeat && this.#time - this.#laid >= (screen ? 0 : SETTLE)) this.choose(this.marked);
      return;
    }
    if (!event.repeat && taker.key?.(event) === true) return mine();
    if (!screen && !event.repeat && taker.back !== undefined && means.includes('putdown')) {
      mine();
      return taker.back();
    }
    if (screen) mine();
  };

  /** The next one in reading order. */
  #step(by: 1 | -1): void {
    const all = this.choices();
    if (all.length === 0) return;
    const at = this.marked === null ? (by === 1 ? -1 : 0) : all.indexOf(this.marked);
    this.mark(all[(at + by + all.length) % all.length]!, true);
  }

  /** The nearest one in that direction, as the eye would find it. */
  #go([dx, dy]: readonly [number, number]): void {
    // A slip lies somewhere else than the paper one is on, so it is only met where that one ends.
    const inside = this.marked !== null && this.top?.element.contains(this.marked) === true;
    const all = this.choices();
    if (this.marked === null || !all.includes(this.marked)) {
      this.mark((dy < 0 ? all.at(-1) : all[0]) ?? null, true);
      return;
    }
    const from = this.marked.getBoundingClientRect();
    const [x, y] = [from.left + from.width / 2, from.top + from.height / 2];
    let best: HTMLElement | null = null;
    let least = Infinity;
    for (const element of all) {
      if (element === this.marked) continue;
      const box = element.getBoundingClientRect();
      // Along the way what counts is the near edge; across it, how much they overlap. A line is a line.
      const ahead = dx !== 0 ? (dx > 0 ? box.left - from.right : from.left - box.right) : dy > 0 ? box.top - from.bottom : from.top - box.bottom;
      const middle = dx !== 0 ? (box.left + box.width / 2 - x) * dx : (box.top + box.height / 2 - y) * dy;
      if (middle <= 2) continue;
      const apart = dx !== 0
        ? Math.max(0, box.top - from.bottom, from.top - box.bottom)
        : Math.max(0, box.left - from.right, from.left - box.right);
      const cost = Math.max(0, ahead) + apart * (dx !== 0 ? 9 : 3) + middle * 0.05 + (inside && this.#onSlip(element) ? 1e6 : 0);
      if (cost < least) [best, least] = [element, cost];
    }
    if (best !== null) this.mark(best, true);
    else if (dy !== 0) this.#step(dy > 0 ? 1 : -1);
  }
}
