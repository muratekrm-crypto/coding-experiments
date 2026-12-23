/** Hears mouse, trackpad and keyboard of the page and tells the plain parts beside this file. The only one that knows the browser's events. */
import { MOUSE } from '../../ui/keys';
import type { Input } from './input';
import type { FreeLook } from './look';
import type { Pointer } from './pointer';
import type { Wheel } from './wheel';

export interface Mouse {
  /** Pixels from the upper left corner of the picture. Only of use with a free cursor. */
  readonly x: number;
  readonly y: number;
  /** Size of the picture. */
  readonly width: number;
  readonly height: number;
  /** Pixels the mouse has moved since the last call. */
  take(): { right: number; down: number };
}

export interface ListenOptions {
  input: Input;
  wheel: Wheel;
  pointer: Pointer;
  look: FreeLook;
}

/** Milliseconds after the page got the focus in which a click only means that: go on. */
const WAKING = 250;
/** Some browsers tell of a jump across half the screen now and then. No hand is that fast from one event to the next. */
const JUMP = 300;
const CALM_BEFORE = 60;

/** The bits of MouseEvent.buttons. */
const BUTTONS = [[1, 'MouseLeft'], [2, 'MouseRight'], [4, 'MouseMiddle'], [8, 'MouseBack'], [16, 'MouseForward']] as const;

/** Everything on paper has its own clicks; what lets the pointer through belongs to the game. */
const isPaper = (target: EventTarget | null) => target instanceof Element && target.closest('.ui') !== null;
const isTyping = (target: EventTarget | null) => target instanceof Element && target.matches('input, textarea, select, [contenteditable]');

/** Returns what the mouse does, and a function that ends the listening. */
export function listen(root: HTMLElement, { input, wheel, pointer, look }: ListenOptions): Mouse & { stop(): void } {
  const ends = new AbortController();
  const { signal } = ends;
  let [x, y, width, height] = [0, 0, root.clientWidth, root.clientHeight];
  let [right, down, lastStep] = [0, 0, 0];
  let isAsleep = !document.hasFocus();
  let woke = -1e9;
  /** The cursor comes back from the lock somewhere, and the browser tells of it as of a movement. */
  let isBack = false;

  const measure = () => ([width, height] = [root.clientWidth, root.clientHeight]);
  const watcher = new ResizeObserver(measure);
  watcher.observe(root);

  function place({ clientX, clientY }: MouseEvent): void {
    const box = root.getBoundingClientRect();
    const [nextX, nextY] = [clientX - box.left, clientY - box.top];
    if (pointer.mode === 'free') [right, down] = [right + nextX - x, down + nextY - y];
    [x, y] = [nextX, nextY];
  }
  const tellCursor = () => look.moveTo((x / Math.max(1, width)) * 2 - 1, (y / Math.max(1, height)) * 2 - 1);

  function sleep(): void {
    isAsleep = true;
    input.letGo();
    look.leave(true);
  }

  window.addEventListener('keydown', (event) => {
    isAsleep = false;
    if (event.repeat && input.bindings.actionsOf(event.code).length > 0 && !isTyping(event.target)) event.preventDefault();
    if (event.repeat || event.defaultPrevented || pointer.mode === 'away' || isTyping(event.target)) return;
    // Those belong to the browser: copy, close, reload.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Tab would move the focus, space would scroll, and the slash opens a search in some browsers.
    if (input.press(event.code)) event.preventDefault();
  }, { signal });
  window.addEventListener('keyup', (event) => {
    input.release(event.code);
    // While the command key of a Mac is down, it does not tell of others that are let go.
    if (event.key === 'Meta') input.letGo();
  }, { signal });
  window.addEventListener('blur', sleep, { signal });
  window.addEventListener('focus', () => {
    if (isAsleep) woke = performance.now();
    isAsleep = false;
  }, { signal });
  document.addEventListener('visibilitychange', () => document.hidden && sleep(), { signal });

  root.addEventListener('mousedown', (event) => {
    const code = MOUSE[event.button];
    if (!code || isPaper(event.target) || pointer.mode === 'away') return;
    // No text is marked, nothing scrolls by itself, and the focus leaves a button that was pressed before.
    event.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const isWaking = isAsleep || performance.now() - woke < WAKING;
    [isAsleep, woke] = [false, -1e9];
    place(event);
    if (pointer.mode === 'waiting') pointer.ask();
    else if (!isWaking) input.press(code);
    if (isWaking) window.focus();
  }, { signal });
  window.addEventListener('mouseup', (event) => {
    const code = MOUSE[event.button];
    if (code) input.release(code);
    // Back and forward would leave the page.
    if (event.button > 2) event.preventDefault();
  }, { signal });
  root.addEventListener('contextmenu', (event) => !isTyping(event.target) && event.preventDefault(), { signal });

  window.addEventListener('mousemove', (event) => {
    // A button that was let go outside the window, or while the lock came or went. Browsers also make up movements that
    // go nowhere, whenever something on the page changes under the mouse, and forget the buttons in them.
    if (event.movementX !== 0 || event.movementY !== 0) {
      for (const [bit, code] of BUTTONS) if ((event.buttons & bit) === 0) input.release(code);
    }
    if (pointer.mode === 'locked') {
      const step = Math.abs(event.movementX) + Math.abs(event.movementY);
      const isJump = step > JUMP && lastStep < CALM_BEFORE;
      [lastStep, isBack] = [step, true];
      if (isJump) return;
      right += event.movementX;
      down += event.movementY;
      return;
    }
    const [fromX, fromY] = [x, y];
    place(event);
    if (isBack) [isBack, right, down] = [false, 0, 0];
    else if (pointer.mode === 'free' && !isPaper(event.target) && (x !== fromX || y !== fromY)) tellCursor();
  }, { signal });
  document.documentElement.addEventListener('mouseleave', () => look.leave(false), { signal });
  root.addEventListener('wheel', (event) => {
    if (isPaper(event.target) || pointer.mode === 'away') return;
    event.preventDefault();
    // Two fingers that spread or close make the whole page larger, which nobody wants here.
    if (!event.ctrlKey) wheel.turn(event);
  }, { signal, passive: false });

  return {
    get x() {
      return x;
    },
    get y() {
      return y;
    },
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    take() {
      const moved = { right, down };
      [right, down] = [0, 0];
      return moved;
    },
    stop() {
      ends.abort();
      watcher.disconnect();
    },
  };
}
