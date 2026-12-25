// One input state, written by keyboard, mouse and gamepad together and read as
// abstract actions. Devices add together (handheld PCs send mouse and gamepad at
// once). Bindings follow physical key positions (KeyboardEvent.code), so the
// defaults work on keyboards that are not QWERTY. Only the prompts on screen
// depend on which device was used last. Labels name the key the player's own
// layout prints where the browser can tell (navigator.keyboard.getLayoutMap),
// and the key's QWERTY name where it cannot.

import { getLocale, t } from '../i18n/index.ts';

export const ACTIONS = [
  'moveF',
  'moveB',
  'moveL',
  'moveR',
  'lookL',
  'lookR',
  'lookU',
  'lookD',
  'use',
  'steady',
  'interact',
  'hop',
  'sprint',
  'tool1',
  'tool2',
  'tool3',
  'tool4',
  'tool5',
  'tool6',
  'toolNext',
  'toolPrev',
  'fork',
  'gust',
  'laneLock',
  'autoWalk',
  'catalog',
  'map',
  'tickets',
  'handbook',
  'photo',
  'pause',
  'fullscreen',
  'perf',
] as const;

export type Action = (typeof ACTIONS)[number];

/**
 * Binding codes are strings so that they can live in the settings file:
 *   key:KeyW   mouse:0   wheel:up   wheel:down   pad:b7   pad:a1-   pad:a0+
 */
export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  moveF: ['key:KeyW', 'key:ArrowUp', 'pad:a1-'],
  moveB: ['key:KeyS', 'key:ArrowDown', 'pad:a1+'],
  moveL: ['key:KeyA', 'key:ArrowLeft', 'pad:a0-'],
  moveR: ['key:KeyD', 'key:ArrowRight', 'pad:a0+'],
  lookL: ['pad:a2-'],
  lookR: ['pad:a2+'],
  lookU: ['pad:a3-'],
  lookD: ['pad:a3+'],
  use: ['mouse:0', 'pad:b7'],
  steady: ['mouse:2', 'pad:b6'],
  interact: ['key:KeyE', 'pad:b0'],
  hop: ['key:Space', 'pad:b1'],
  sprint: ['key:ShiftLeft', 'pad:b10'],
  tool1: ['key:Digit1'],
  tool2: ['key:Digit2'],
  tool3: ['key:Digit3'],
  tool4: ['key:Digit4'],
  tool5: ['key:Digit5'],
  tool6: ['key:Digit6'],
  toolNext: ['wheel:down', 'pad:b5'],
  toolPrev: ['wheel:up', 'pad:b4'],
  fork: ['key:KeyF', 'pad:b12'],
  // on the pad a gust is called with the use trigger, the remote in hand or from the Glazier's seat
  gust: ['key:KeyG'],
  laneLock: ['key:KeyC', 'pad:b2'],
  autoWalk: ['key:KeyZ', 'pad:b13'],
  catalog: ['key:Tab', 'pad:b3'],
  map: ['key:KeyM', 'pad:b8'],
  tickets: ['key:KeyT', 'pad:b11'],
  // the pad's only free buttons (d-pad left and right) move through menus, the handbook's own
  // included: the pad opens the handbook from the break card instead
  handbook: ['key:KeyH'],
  // (nor for photo mode)
  photo: ['key:KeyP'],
  pause: ['key:Escape', 'pad:b9'],
  fullscreen: ['key:KeyV'],
  perf: ['key:Backquote'],
};

/** Actions whose bindings cannot be removed entirely (the game would become unplayable). */
export const REQUIRED_ACTIONS: Action[] = ['moveF', 'use', 'interact', 'pause', 'catalog'];

export type Device = 'kbm' | 'pad';
export type InputContext = 'play' | 'menu';

/** Menu navigation from the gamepad (keyboard menus use the browser's own focus keys). */
export type UiNav = 'up' | 'down' | 'left' | 'right' | 'accept' | 'back' | 'tabPrev' | 'tabNext' | 'alt';

export interface PadLike {
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
  connected: boolean;
}

export interface InputOptions {
  deadZone: () => number;
  stickCurve: () => number;
  bindings: () => Record<string, string[]>;
  /** A gamepad button was pressed (the first gesture may come from a gamepad: the sound starts on it). */
  padPress?: () => void;
}

const ACTION_INDEX = new Map<Action, number>(ACTIONS.map((a, i) => [a, i]));
const N = ACTIONS.length;

export function mergedBindings(overrides: Record<string, string[]>): Record<Action, string[]> {
  const out = {} as Record<Action, string[]>;
  for (const a of ACTIONS) out[a] = (overrides[a] ?? DEFAULT_BINDINGS[a]).slice();
  return out;
}

/** Other actions that already use this binding code. */
export function bindingConflicts(bindings: Record<Action, string[]>, action: Action, code: string): Action[] {
  const out: Action[] = [];
  for (const a of ACTIONS) if (a !== action && bindings[a].includes(code)) out.push(a);
  return out;
}

const KEY_LABELS: Record<string, string> = {
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Alt',
  Tab: 'Tab',
  Escape: 'Esc',
  Enter: 'Enter',
  Backquote: '`',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backspace: 'Bksp',
  CapsLock: 'Caps',
};

/** The bindings' codes of a pad's sticks (each axis, + then -) and buttons, made once: the poll looks them up every frame. */
const PAD_AXIS_CODES: readonly string[] = [0, 1, 2, 3].flatMap((a) => [`pad:a${a}+`, `pad:a${a}-`]);
const PAD_BUTTON_CODES: readonly string[] = Array.from({ length: 17 }, (_, b) => `pad:b${b}`);

const PAD_LABELS: Record<string, string> = {
  b0: 'A',
  b1: 'B',
  b2: 'X',
  b3: 'Y',
  b4: 'LB',
  b5: 'RB',
  b6: 'LT',
  b7: 'RT',
  b8: 'View',
  b9: 'Menu',
  b10: 'LS',
  b11: 'RS',
  b12: 'D↑',
  b13: 'D↓',
  b14: 'D←',
  b15: 'D→',
  'a0-': 'L←',
  'a0+': 'L→',
  'a1-': 'L↑',
  'a1+': 'L↓',
  'a2-': 'R←',
  'a2+': 'R→',
  'a3-': 'R↑',
  'a3+': 'R↓',
};

/** A stick pushed this far from the middle gives its direction to a listening slot. */
const CAPTURE_AXIS = 0.6;
/**
 * A stick pushed out past this (and past the dead zone) from inside it makes the gamepad the device in use. A
 * stick resting off its middle (drift) never crosses it, and neither does a trigger at rest: only a press of a
 * button, a push of a stick, or a trigger pulled past halfway counts as using the pad.
 */
export const STICK_USED = 0.35;
/** While a gamepad slot listens, B held this long goes back instead of being bound (milliseconds). */
export const BACK_HOLD_MS = 500;

/** Upper-case a key's printed character as the keycap shows it: one character, Turkish i's kept apart on a Turkish layout. */
export function capLabel(ch: string, turkish: boolean): string {
  const up = turkish ? ch.toLocaleUpperCase('tr-TR') : ch.toUpperCase();
  return [...up].length === 1 ? up : ch;
}

/** Which kind of press a listening slot takes: keys, mouse buttons and the wheel, or gamepad buttons and stick directions. */
export type CaptureKind = 'kbm' | 'pad';

/** How long after the player's Escape took the pointer it is asked for again, when the browser refuses it before, ms (Chromium: 1,250). */
const LOCK_AGAIN_MS = 1300;
/** A window that is not in front yet gets no pointer: how often, and how many times, it is asked for again meanwhile. */
const FRONT_MS = 150;
const FRONT_TRIES = 6;

export class Input {
  /** Which device the player touched last: decides the glyphs in prompts. */
  device: Device = 'kbm';
  context: InputContext = 'menu';
  /** Pointer is locked to the view. */
  locked = false;
  /** Pointer lock was refused or is missing: look by dragging instead. */
  dragLook = false;
  /** The menu that is open looks around as play does (photo mode): dragging turns the view there too. */
  menuLooks = false;

  private readonly el: HTMLElement;
  private readonly opts: InputOptions;
  private bindings: Record<Action, string[]>;
  private codeToActions = new Map<string, number[]>();
  /** Raw state per source, so that two devices holding the same action add up correctly. */
  private readonly keyVal = new Float32Array(N);
  private readonly mouseVal = new Float32Array(N);
  private readonly padVal = new Float32Array(N);
  private readonly prevDown = new Uint8Array(N);
  /** Held when the context last changed: ignored until released, so the click that closes a menu does not also pluck. */
  private readonly stale = new Uint8Array(N);
  private readonly heldKeys = new Set<string>();
  private readonly heldButtons = new Set<number>();
  private lookDx = 0;
  private lookDy = 0;
  private dragging = false;
  private readonly pressListeners: ((a: Action, ctx: InputContext) => void)[] = [];
  private readonly navListeners: ((n: UiNav) => void)[] = [];
  private readonly deviceListeners: ((d: Device) => void)[] = [];
  private readonly lockListeners: ((locked: boolean, byEscape: boolean) => void)[] = [];
  private capture: ((code: string | null) => void) | null = null;
  private captureKind: CaptureKind = 'kbm';
  /** While a gamepad slot listens: when B went down (-1: it is not held), so a tap binds it and a hold goes back. */
  private backSince = -1;
  /** The sticks' travel after the dead zone and the curve, worked out anew at each poll. */
  private readonly stickAt = [0, 0, 0, 0];
  /** The sticks' raw position at the last poll, so a listening slot takes a push, not a stick already held over. */
  private readonly capAxes = [0, 0, 0, 0];
  /** Gamepad buttons a listening slot just took: they do nothing more until they are let go. */
  private readonly padIgnore = new Uint8Array(20);
  /** The mouse button a listening slot just took: its click, auxclick and context menu are swallowed. */
  private swallowButton = -1;
  private readonly padPrev = new Uint8Array(20);
  /** Each stick's distance from its middle at the last poll (left, right): a push out counts as using the pad, a resting stick does not. */
  private readonly stickMag = [0, 0];
  private navRepeatAt = 0;
  private navHeld: UiNav | null = null;
  private layout: Map<string, string> | null = null;
  private layoutTurkish = false;
  /** codeLabel's answers so far, in this language and on this layout. */
  private readonly labels = new Map<string, string>();
  private labelsFor = '';
  /** The layout map arrived or changed (labels on screen may want redrawing). */
  onLayout: (() => void) | null = null;
  /** What the game wants, whatever the browser is about: the pointer, or not. */
  private wantLock = false;
  /** The browser has been asked for the pointer and has not answered yet. */
  private asking = false;
  /** The pointer is on its way out, given back or taken by the browser, and the event that says so is still to come. */
  private going: 'no' | 'given' | 'taken' = 'no';
  /** When the pointer was last lost, given back or taken (performance.now()). */
  private lostAt = -Infinity;
  private askLater: ReturnType<typeof setTimeout> | undefined;
  /** Times the pointer has been asked for again since the player's click because the window was not in front yet. */
  private frontTries = 0;
  /** Numbers each request for the pointer; the refusal of one that is no longer the latest is ignored. */
  private lockSeq = 0;
  /** The latest request's refusal comes back through its promise, so the error event (which names no request) is not needed. */
  private lockByPromise = false;
  private softLock = false;
  private readonly dispose: (() => void)[] = [];

  constructor(el: HTMLElement, opts: InputOptions) {
    this.el = el;
    this.opts = opts;
    this.bindings = mergedBindings(opts.bindings());
    this.rebuild();
    const on = <K extends keyof WindowEventMap>(target: Window | Document | HTMLElement, type: K | string, fn: (e: never) => void, options?: AddEventListenerOptions): void => {
      target.addEventListener(type, fn as EventListener, options);
      this.dispose.push(() => target.removeEventListener(type, fn as EventListener, options));
    };
    on(window, 'keydown', (e: KeyboardEvent) => this.onKey(e, true));
    on(window, 'keyup', (e: KeyboardEvent) => this.onKey(e, false));
    on(el, 'mousedown', (e: MouseEvent) => this.onMouseButton(e, true));
    on(window, 'mouseup', (e: MouseEvent) => this.onMouseButton(e, false));
    on(window, 'mousemove', (e: MouseEvent) => this.onMouseMove(e));
    on(el, 'wheel', (e: WheelEvent) => this.onWheel(e), { passive: false });
    on(el, 'contextmenu', (e: Event) => e.preventDefault());
    on(window, 'blur', () => this.releaseAll());
    on(document, 'pointerlockchange', () => this.onLockChange());
    on(document, 'pointerlockerror', () => {
      if (!this.lockByPromise && this.asking) this.lockRefused(true);
    });
    // A listening slot takes the next mouse button or wheel turn anywhere on the page (the settings
    // screen is over the canvas), before anything else hears it; the click that follows is swallowed.
    on(window, 'mousedown', (e: MouseEvent) => this.captureMouse(e), { capture: true });
    on(window, 'wheel', (e: WheelEvent) => this.captureWheel(e), { capture: true, passive: false });
    const swallow = (e: MouseEvent): void => {
      if (this.swallowButton < 0 || e.button !== this.swallowButton) return;
      e.preventDefault();
      e.stopPropagation();
    };
    on(window, 'click', swallow, { capture: true });
    on(window, 'auxclick', swallow, { capture: true });
    on(window, 'contextmenu', swallow, { capture: true });
    on(window, 'mouseup', (e: MouseEvent) => {
      if (e.button === this.swallowButton) setTimeout(() => (this.swallowButton = -1), 0);
    });
    // A click or a turn of the wheel anywhere on the page (a menu's button too, which the canvas never hears)
    // is the mouse in use: the prompts name the keys again.
    on(window, 'pointerdown', () => this.setDevice('kbm'), { capture: true });
    on(window, 'wheel', () => this.setDevice('kbm'), { capture: true, passive: true });
    // the layout can change while the page is open: read it again when the window comes back
    on(window, 'focus', () => this.refreshLayout());
    this.refreshLayout();
  }

  /** Ask the browser which character each key prints on the player's layout (Chromium; elsewhere the QWERTY names stay). */
  refreshLayout(): void {
    const kb = (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard;
    if (!kb?.getLayoutMap) return;
    kb.getLayoutMap().then(
      (m) => {
        const before = this.layout ? [...this.layout].join() : '';
        this.layout = m;
        this.labels.clear();
        this.layoutTurkish = [...m.values()].some((ch) => ch === 'ı' || ch === 'ğ' || ch === 'ş');
        if ([...m].join() !== before) this.onLayout?.();
      },
      () => undefined,
    );
  }

  destroy(): void {
    clearTimeout(this.askLater);
    for (const d of this.dispose) d();
    this.dispose.length = 0;
  }

  // --- bindings ----------------------------------------------------------------

  refreshBindings(): void {
    this.bindings = mergedBindings(this.opts.bindings());
    this.rebuild();
  }

  getBindings(): Record<Action, string[]> {
    return this.bindings;
  }

  private rebuild(): void {
    this.codeToActions.clear();
    for (const a of ACTIONS) {
      for (const code of this.bindings[a]) {
        let list = this.codeToActions.get(code);
        if (!list) this.codeToActions.set(code, (list = []));
        list.push(ACTION_INDEX.get(a)!);
      }
    }
  }

  /**
   * The next press of one kind is reported here instead of acting: a key, mouse button or wheel turn
   * ('kbm'), or a gamepad button or stick direction ('pad'). Presses of the other kind act as usual.
   * Null means the listening stopped without a binding: Escape (which then goes on to do what it does
   * everywhere: back), B held on the gamepad (which goes back), or cancelCapture().
   */
  captureNext(fn: (code: string | null) => void, kind: CaptureKind): void {
    this.endCapture(null);
    this.capture = fn;
    this.captureKind = kind;
    this.backSince = -1;
  }

  /** A slot is listening. */
  get capturing(): CaptureKind | null {
    return this.capture ? this.captureKind : null;
  }

  /** Stop listening (the screen closed, the player chose another slot). */
  cancelCapture(): void {
    this.endCapture(null);
  }

  private endCapture(code: string | null): void {
    const fn = this.capture;
    this.capture = null;
    this.backSince = -1;
    fn?.(code);
  }

  private captureMouse(e: MouseEvent): void {
    if (!this.capture || this.captureKind !== 'kbm') return;
    // the listening panel's own buttons (Cancel) are clicked, not bound
    if (e.target instanceof Element && e.target.closest('[data-capture-skip]')) return;
    e.preventDefault();
    e.stopPropagation();
    this.setDevice('kbm');
    this.swallowButton = e.button;
    this.endCapture('mouse:' + e.button);
  }

  private captureWheel(e: WheelEvent): void {
    if (!this.capture || this.captureKind !== 'kbm' || e.deltaY === 0) return;
    e.preventDefault();
    e.stopPropagation();
    this.setDevice('kbm');
    this.endCapture(e.deltaY > 0 ? 'wheel:down' : 'wheel:up');
  }

  /** A short label for the action's binding on the device in use ("E", "RT", "LMB"). */
  glyph(action: Action): string {
    const code = this.glyphCode(action);
    return code ? this.codeLabel(code) : '?';
  }

  /**
   * The binding glyph() names: the action's first on the device in use, or its first of all when that device
   * has none (null when nothing is bound). Its prefix says which device's cap to draw.
   */
  glyphCode(action: Action): string | null {
    const list = this.bindings[action];
    const wantPad = this.device === 'pad';
    for (const c of list) if (c.startsWith('pad:') === wantPad) return c;
    return list[0] ?? null;
  }

  /**
   * As glyph(), or the label of `instead` when the action has no binding on the device in use (the
   * pad has no button for each tool: it steps through them).
   */
  glyphOr(action: Action, instead: Action): string {
    return this.glyph(this.boundHere(action) ? action : instead);
  }

  /** The action has a binding on the device in use. */
  boundHere(action: Action): boolean {
    const wantPad = this.device === 'pad';
    for (const c of this.bindings[action]) if (c.startsWith('pad:') === wantPad) return true;
    return false;
  }

  codeLabel(code: string): string {
    // the prompts ask for a handful of these every frame: each is worked out once a language and a layout
    if (this.labelsFor !== getLocale()) {
      this.labels.clear();
      this.labelsFor = getLocale();
    }
    let label = this.labels.get(code);
    if (label === undefined) this.labels.set(code, (label = this.makeLabel(code)));
    return label;
  }

  private makeLabel(code: string): string {
    const [dev, id] = code.split(':');
    if (dev === 'key') {
      const fromLayout = this.layout?.get(id);
      if (fromLayout && fromLayout.trim()) return capLabel(fromLayout, this.layoutTurkish);
      if (id === 'Space') return t('key.space');
      if (KEY_LABELS[id]) return KEY_LABELS[id];
      if (id.startsWith('Key')) return id.slice(3);
      if (id.startsWith('Digit')) return id.slice(5);
      if (id.startsWith('Numpad')) return 'Num ' + id.slice(6);
      return id;
    }
    if (dev === 'mouse') return id === '0' ? t('key.lmb') : id === '1' ? t('key.mmb') : id === '2' ? t('key.rmb') : t('key.mouseN', { n: Number(id) + 1 });
    if (dev === 'wheel') return t('key.wheel', { dir: id === 'up' ? '↑' : '↓' });
    if (dev === 'pad') return PAD_LABELS[id] ?? id;
    return code;
  }

  // --- reading -------------------------------------------------------------------

  /** Analog value of an action, 0..1, in the play context. */
  value(action: Action): number {
    if (this.context !== 'play') return 0;
    const i = ACTION_INDEX.get(action)!;
    if (this.stale[i]) return 0;
    const v = this.keyVal[i] + this.mouseVal[i] + this.padVal[i];
    return v > 1 ? 1 : v;
  }

  down(action: Action): boolean {
    return this.value(action) > 0.5;
  }

  /** Analog value of an action, 0..1, in the menu context (the map's cursor follows the sticks and the movement keys). */
  menuValue(action: Action): number {
    if (this.context !== 'menu') return 0;
    const i = ACTION_INDEX.get(action)!;
    if (this.stale[i]) return 0;
    const v = this.keyVal[i] + this.mouseVal[i] + this.padVal[i];
    return v > 1 ? 1 : v;
  }

  /** Raw: is the action held on any device, whatever the context? */
  rawDown(action: Action): boolean {
    const i = ACTION_INDEX.get(action)!;
    return this.keyVal[i] + this.mouseVal[i] + this.padVal[i] > 0.5;
  }

  /** Mouse movement since the last call, in pixels (right and down positive). */
  takeMouseLook(out: { x: number; y: number }): void {
    out.x = this.lookDx;
    out.y = this.lookDy;
    this.lookDx = 0;
    this.lookDy = 0;
  }

  onPress(fn: (a: Action, ctx: InputContext) => void): void {
    this.pressListeners.push(fn);
  }
  onUiNav(fn: (n: UiNav) => void): void {
    this.navListeners.push(fn);
  }
  onDevice(fn: (d: Device) => void): void {
    this.deviceListeners.push(fn);
  }
  onLock(fn: (locked: boolean, byEscape: boolean) => void): void {
    this.lockListeners.push(fn);
  }

  setContext(ctx: InputContext): void {
    if (ctx === this.context) return;
    this.context = ctx;
    for (let i = 0; i < N; i++) this.stale[i] = this.keyVal[i] + this.mouseVal[i] + this.padVal[i] > 0.5 ? 1 : 0;
  }

  // --- pointer lock --------------------------------------------------------------

  /** A gamepad button is held right now (menus: hold A to buy). */
  padHeld(button: number): boolean {
    return this.padPrev[button] === 1;
  }

  /**
   * Ask for the pointer. Must be called from a click or key handler. A soft
   * request (taking the pointer back after a screen closes) that the browser
   * refuses does not switch to drag-to-look: the player clicks to resume.
   *
   * The browser is asked one thing at a time, for the pointer or to take it back: while it still has
   * an answer to give, a request is refused, or granted and lost again. So only what is wanted is noted
   * then, however often a screen is opened and closed meanwhile, and looked at when the answer is here:
   * the event that says that the pointer has changed hands (onLockChange), or the refusal (lockRefused).
   */
  requestLock(soft = false): void {
    if (this.locked && this.going === 'no') return;
    this.wantLock = true;
    this.softLock = soft;
    this.frontTries = 0;
    if (!this.asking && this.going !== 'given') this.ask();
  }

  private ask(plain = false): void {
    const el = this.el as HTMLElement & { requestPointerLock: (o?: { unadjustedMovement?: boolean }) => Promise<void> | undefined };
    if (typeof el.requestPointerLock !== 'function') {
      this.dragLook = true;
      return;
    }
    const seq = ++this.lockSeq;
    this.asking = true;
    try {
      const p = plain ? el.requestPointerLock() : el.requestPointerLock({ unadjustedMovement: true });
      this.lockByPromise = !!p && typeof p.catch === 'function';
      if (p && this.lockByPromise)
        p.catch((why: unknown) => {
          if (seq === this.lockSeq) this.lockRefused(plain, why);
        });
    } catch {
      this.lockRefused(plain);
    }
  }

  /** Ask once more in `ms`, if the pointer is still wanted then. */
  private askIn(ms: number): void {
    this.asking = true;
    this.askLater = setTimeout(() => {
      this.asking = false;
      if (this.wantLock) this.ask();
    }, ms);
  }

  /** The browser refused the latest request. */
  private lockRefused(plain: boolean, why?: unknown): void {
    this.asking = false;
    if (!this.wantLock) return;
    if (!plain) {
      // unaccelerated movement can be refused where the plain request is not
      this.ask(true);
      return;
    }
    // Straight after the player's Escape no browser gives the pointer again: Chromium for a second and a
    // quarter. The click that asks for it so soon is the player's all the same, and counts for some
    // seconds: it is asked once more when that time is over, not taken for a browser without a pointer.
    const since = performance.now() - this.lostAt;
    if (since < LOCK_AGAIN_MS + 700) {
      this.askIn(Math.max(100, LOCK_AGAIN_MS - since));
      return;
    }
    // A click that brings the window to the front can reach the page before the focus does, and the pointer is
    // refused to a page without it (seen in Firefox): it is asked for again until the window is there.
    if (why instanceof DOMException && why.name === 'WrongDocumentError' && this.frontTries < FRONT_TRIES) {
      this.frontTries++;
      this.askIn(FRONT_MS);
      return;
    }
    this.wantLock = false;
    if (!this.softLock) this.dragLook = true;
    this.tellLock(false, false);
  }

  /** The pointer is held, and not on its way out. */
  get lockHeld(): boolean {
    return this.locked && this.going === 'no';
  }

  /** The pointer is wanted and the browser has not answered yet. */
  get lockPending(): boolean {
    return this.wantLock && (!this.locked || this.going !== 'no');
  }

  /** Give the pointer back (menus do this themselves, so no fresh click is needed to take it again). */
  releaseLock(): void {
    this.wantLock = false;
    // (a request still on its way: if the browser grants it after all, the pointer goes straight back)
    if (this.asking || this.going !== 'no') return;
    const held = document.pointerLockElement === this.el;
    if (!held && !this.locked) return;
    this.going = held ? 'given' : 'taken';
    if (held) document.exitPointerLock();
  }

  private onLockChange(): void {
    if (document.pointerLockElement === this.el) {
      if (this.going === 'given' || (this.locked && this.going === 'no')) return;
      this.asking = false;
      this.going = 'no';
      if (!this.wantLock) {
        // Granted when nobody wants it any more (a dialog came up while the
        // browser was still deciding): return it at once, so the cursor stays
        // over the dialog.
        this.releaseLock();
        return;
      }
      this.locked = true;
      this.dragLook = false;
      this.tellLock(true, false);
      return;
    }
    this.lostAt = performance.now();
    if (this.asking && this.going === 'no') {
      // granted, and taken again before the page heard of it: the event that says so is still to come
      this.asking = false;
      this.going = 'taken';
      return;
    }
    const given = this.going === 'given';
    const had = this.locked;
    this.going = 'no';
    this.locked = false;
    // (taken, and asked for again since: the answer to that is still to come)
    if (this.asking) return;
    if (given && this.wantLock) {
      // wanted again meanwhile: for the game it was never away
      this.ask();
      return;
    }
    if (!had && !this.wantLock) return;
    // Lost while we still wanted it and the window has focus: that was the Escape key,
    // which the browser swallows. Treat it as the pause key.
    const byEscape = this.wantLock && document.hasFocus();
    this.wantLock = false;
    this.tellLock(false, byEscape);
  }

  private tellLock(locked: boolean, byEscape: boolean): void {
    for (const fn of this.lockListeners) fn(locked, byEscape);
  }

  // --- devices ---------------------------------------------------------------------

  private setDevice(d: Device): void {
    if (d !== this.device) {
      this.device = d;
      for (const fn of this.deviceListeners) fn(d);
    }
  }

  private fire(i: number): void {
    const a = ACTIONS[i];
    for (const fn of this.pressListeners) fn(a, this.context);
  }

  private setCode(code: string, store: Float32Array, v: number): void {
    const list = this.codeToActions.get(code);
    if (!list) return;
    for (const i of list) {
      const before = this.keyVal[i] + this.mouseVal[i] + this.padVal[i] > 0.5;
      store[i] = v;
      const after = this.keyVal[i] + this.mouseVal[i] + this.padVal[i] > 0.5;
      if (!after) this.stale[i] = 0;
      if (after && !before) {
        this.stale[i] = 0;
        this.fire(i);
      }
    }
  }

  /**
   * Keys left to the browser and to the open screen (no action, no preventDefault), asked on every key:
   * form-like menus let Tab move the focus and Space press a button, and Enter presses in nearly every menu.
   */
  passThrough: ((code: string) => boolean) | null = null;

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (e.isComposing) return;
    const code = 'key:' + e.code;
    if (down && this.capture) {
      if (e.code === 'Escape') {
        // never bound by pressing it: the listening stops, and Escape goes on to do what it does everywhere
        this.endCapture(null);
      } else if (this.captureKind === 'kbm') {
        e.preventDefault();
        this.setDevice('kbm');
        if (!e.repeat) this.endCapture(code);
        return;
      }
    }
    if (this.passThrough?.(code) && !this.heldKeys.has(code)) return;
    const bound = this.codeToActions.has(code);
    if (bound && !(e.ctrlKey || e.metaKey || e.altKey)) e.preventDefault();
    if (down) {
      this.setDevice('kbm');
      if (e.repeat || this.heldKeys.has(code)) return;
      this.heldKeys.add(code);
      const atWork = this.context === 'play';
      this.recount(code, true);
      // a press that opens a menu goes no further, as on the pad (poll, D547): with Interact on Enter the Supply Locker
      // took the press that opened it for its own, and bought the row chosen there
      if (atWork && this.context === 'menu') e.stopImmediatePropagation();
    } else if (this.heldKeys.delete(code)) {
      this.recount(code, false);
    }
  }

  /** Several keys may be bound to one action: the action is down while any of them is. */
  private recount(code: string, down: boolean): void {
    const list = this.codeToActions.get(code);
    if (!list) return;
    for (const i of list) {
      let any = false;
      if (down) any = true;
      else {
        for (const other of this.bindings[ACTIONS[i]]) if (other.startsWith('key:') && this.heldKeys.has(other)) any = true;
      }
      const before = this.keyVal[i] + this.mouseVal[i] + this.padVal[i] > 0.5;
      this.keyVal[i] = any ? 1 : 0;
      const after = this.keyVal[i] + this.mouseVal[i] + this.padVal[i] > 0.5;
      if (!after) this.stale[i] = 0;
      if (after && !before) {
        this.stale[i] = 0;
        this.fire(i);
      }
    }
  }

  private onMouseButton(e: MouseEvent, down: boolean): void {
    const code = 'mouse:' + e.button;
    if (down) {
      this.setDevice('kbm');
      this.heldButtons.add(e.button);
      if (this.dragLook) this.dragging = true;
      this.setCode(code, this.mouseVal, 1);
    } else {
      if (!this.heldButtons.delete(e.button)) return;
      if (this.heldButtons.size === 0) this.dragging = false;
      this.setCode(code, this.mouseVal, 0);
    }
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.locked || (this.dragLook && this.dragging && (this.context === 'play' || this.menuLooks))) {
      this.lookDx += e.movementX;
      this.lookDy += e.movementY;
      if (e.movementX !== 0 || e.movementY !== 0) this.setDevice('kbm');
    }
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    if (e.deltaY === 0) return;
    const code = e.deltaY > 0 ? 'wheel:down' : 'wheel:up';
    const list = this.codeToActions.get(code);
    if (list) for (const i of list) this.fire(i);
  }

  private releaseAll(): void {
    this.heldKeys.clear();
    this.heldButtons.clear();
    this.dragging = false;
    this.keyVal.fill(0);
    this.mouseVal.fill(0);
    this.stale.fill(0);
  }

  /** Read the gamepads. Call once per frame, before reading actions. */
  poll(nowMs: number): void {
    const pads: (PadLike | null)[] = typeof navigator.getGamepads === 'function' ? (navigator.getGamepads() as (PadLike | null)[]) : [];
    let pad: PadLike | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    const dead = this.opts.deadZone() / 100;
    const curve = this.opts.stickCurve();
    const pv = this.padVal;
    for (let i = 0; i < N; i++) this.prevDown[i] = this.keyVal[i] + this.mouseVal[i] + pv[i] > 0.5 ? 1 : 0;
    pv.fill(0);
    let nav: UiNav | null = null;
    // a gamepad slot listening: no menu navigation from the pad meanwhile (its presses are the binding)
    const listening = this.capture !== null && this.captureKind === 'pad';
    let quiet = listening;
    if (pad) {
      // used (the device in use becomes the pad): a button newly pressed, or a stick pushed out past STICK_USED
      let used = false;
      // Sticks: radial dead zone, then the response curve on the magnitude.
      const ax = this.stickAt;
      ax.fill(0);
      const usedAt = Math.max(STICK_USED, dead);
      for (let s = 0; s < 2; s++) {
        const x = pad.axes[s * 2] ?? 0;
        const y = pad.axes[s * 2 + 1] ?? 0;
        const mag = Math.hypot(x, y);
        if (mag > dead && mag > 1e-6) {
          const m = Math.min(1, (mag - dead) / (1 - dead)) ** curve;
          ax[s * 2] = (x / mag) * m;
          ax[s * 2 + 1] = (y / mag) * m;
        }
        if (mag > usedAt && this.stickMag[s] <= usedAt) used = true;
        this.stickMag[s] = mag;
      }
      for (let a = 0; a < 4; a++) {
        const raw = pad.axes[a] ?? 0;
        // a listening slot takes a stick pushed past the mark from inside it, not one already held over
        if (listening && this.capture && Math.abs(raw) > CAPTURE_AXIS && Math.abs(this.capAxes[a]) <= CAPTURE_AXIS) this.endCapture('pad:a' + a + (raw > 0 ? '+' : '-'));
        this.capAxes[a] = raw;
        if (ax[a] === 0) continue;
        const list = this.codeToActions.get(PAD_AXIS_CODES[a * 2 + (ax[a] > 0 ? 0 : 1)]);
        if (list) for (const i of list) pv[i] = Math.max(pv[i], Math.abs(ax[a]));
      }
      const nb = Math.min(pad.buttons.length, 17);
      for (let b = 0; b < nb; b++) {
        const btn = pad.buttons[b];
        const pressed = btn.pressed || btn.value > 0.5;
        if (listening && this.capture) {
          // B is bound by a tap, and held it goes back as it does in every menu (one press, held)
          if (b === 1) {
            if (pressed && !this.padPrev[b]) this.backSince = nowMs;
            else if (pressed && this.backSince >= 0 && nowMs - this.backSince >= BACK_HOLD_MS) {
              this.endCapture(null);
              nav = 'back';
              quiet = false;
            } else if (!pressed && this.padPrev[b] && this.backSince >= 0) this.endCapture('pad:b1');
          } else if (pressed && !this.padPrev[b]) {
            this.opts.padPress?.();
            this.padIgnore[b] = 1;
            this.endCapture('pad:b' + b);
          }
          if (pressed && !this.padPrev[b]) used = true;
          this.padPrev[b] = pressed ? 1 : 0;
          continue;
        }
        if (this.padIgnore[b]) {
          if (pressed) {
            this.padPrev[b] = 1;
            continue;
          }
          this.padIgnore[b] = 0;
        }
        if (pressed) {
          const list = this.codeToActions.get(PAD_BUTTON_CODES[b]);
          if (list) for (const i of list) pv[i] = Math.max(pv[i], b === 6 || b === 7 ? Math.max(btn.value, 0.51) : 1);
        }
        // Menu navigation is fixed, not rebindable: d-pad or left stick, A accepts, B goes back.
        if (pressed && !this.padPrev[b]) {
          used = true;
          this.opts.padPress?.();
          if (b === 0) nav = 'accept';
          else if (b === 1) nav = 'back';
          else if (b === 2) nav = 'alt';
          else if (b === 4) nav = 'tabPrev';
          else if (b === 5) nav = 'tabNext';
        }
        this.padPrev[b] = pressed ? 1 : 0;
      }
      let dir: UiNav | null = null;
      if (pad.buttons[12]?.pressed || ax[1] < -0.6) dir = 'up';
      else if (pad.buttons[13]?.pressed || ax[1] > 0.6) dir = 'down';
      else if (pad.buttons[14]?.pressed || ax[0] < -0.6) dir = 'left';
      else if (pad.buttons[15]?.pressed || ax[0] > 0.6) dir = 'right';
      if (dir !== this.navHeld) {
        this.navHeld = dir;
        this.navRepeatAt = nowMs + 380;
        if (dir && !quiet) nav = dir;
      } else if (dir && nowMs >= this.navRepeatAt) {
        this.navRepeatAt = nowMs + 110;
        if (!quiet) nav = dir;
      }
      if (used) this.setDevice('pad');
    } else {
      this.padPrev.fill(0);
      this.padIgnore.fill(0);
      this.navHeld = null;
      this.capAxes.fill(0);
      this.stickMag.fill(0);
    }
    // a press at work that opens a menu (A at the Supply Locker) chooses nothing in it, and a stick still held from
    // walking there moves nothing in it until it is let go (D547)
    const inMenu = this.context === 'menu';
    if (!inMenu) this.navRepeatAt = Infinity;
    for (let i = 0; i < N; i++) {
      const after = this.keyVal[i] + this.mouseVal[i] + pv[i] > 0.5;
      if (!after) this.stale[i] = 0;
      else if (!this.prevDown[i]) {
        this.stale[i] = 0;
        this.fire(i);
      }
    }
    if (nav && inMenu && this.context === 'menu') for (const fn of this.navListeners) fn(nav);
  }
}
