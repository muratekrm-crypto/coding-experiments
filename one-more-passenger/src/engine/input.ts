import { Bus } from './bus.ts';

export type PointerKind = 'mouse' | 'touch' | 'pen';

export interface PointerInfo {
  /** Design-space position (0..1920, 0..1080; beyond that on wide or tall windows). */
  x: number;
  y: number;
  kind: PointerKind;
}

export interface ReleaseInfo extends PointerInfo {
  /** True when the player did not let go: the window lost focus, the touch was cancelled, capture was lost. */
  cancelled: boolean;
}

export interface InputEvents {
  /** Main button or finger. Exactly one `up` follows every `down`, whatever happens. */
  down: PointerInfo;
  move: PointerInfo;
  up: ReleaseInfo;
  /** The pointer left the window without holding anything. */
  leave: void;
  /** `delta` > 0 means scrolled down (or right). One mouse notch is about 1. */
  wheel: { x: number; y: number; delta: number };
  /** `code` is the place on the keyboard (KeyboardEvent.code: 'Space', 'Enter', 'ArrowLeft'). No auto-repeat. */
  keydown: { code: string; key: string };
  /** Exactly one follows every keydown. */
  keyup: { code: string; cancelled: boolean };
}

/** The parts of the page that Input listens to; tests pass plain EventTargets. */
export interface InputTargets {
  element: EventTarget & {
    setPointerCapture?(id: number): void;
    focus?(opts?: { preventScroll?: boolean }): void;
  };
  window: EventTarget;
  document: EventTarget & { readonly hidden: boolean };
  /** Client pixels to design space. */
  toDesign(clientX: number, clientY: number): { x: number; y: number };
}

/** Keys that would scroll the page or move the focus. */
const SWALLOW = new Set([
  'Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'Backspace',
  'Quote', 'Slash',
]);

/**
 * Pointer and keyboard, as events (`input.events.on('down', …)`) and as current state (`input.pointer`, `input.isDown()`).
 * Events are sent inside the browser's own event, so sound may start there, and they work alike in manual mode.
 * One pointer at a time: a second finger is ignored while the first is down.
 */
export class Input {
  readonly events = new Bus<InputEvents>();
  readonly pointer = { x: 960, y: 540, down: false, inside: false, kind: 'mouse' as PointerKind };
  private readonly keys = new Set<string>();
  private id = -1;
  private client: { x: number; y: number } | null = null;
  private readonly off: (() => void)[] = [];

  constructor(private readonly t: InputTargets) {
    const el = t.element;
    this.listen(el, 'pointerdown', (e: PointerEvent) => this.onPointer(e));
    this.listen(el, 'pointermove', (e: PointerEvent) => this.onPointer(e));
    // Also on the window: if capture was refused, a release outside the canvas still arrives here.
    this.listen(t.window, 'pointerup', (e: PointerEvent) => this.onPointer(e));
    this.listen(t.window, 'pointercancel', (e: PointerEvent) => this.lost(e));
    this.listen(el, 'lostpointercapture', (e: PointerEvent) => this.lost(e));
    this.listen(el, 'pointerleave', (e: PointerEvent) => {
      if (this.pointer.down || !this.pointer.inside) return;
      if (e.pointerType === 'touch') return;
      this.pointer.inside = false;
      this.events.emit('leave');
    });
    this.listen(el, 'contextmenu', (e: Event) => e.preventDefault());
    this.listen(el, 'wheel', (e: WheelEvent) => this.onWheel(e), { passive: false });
    this.listen(t.window, 'keydown', (e: KeyboardEvent) => this.onKeyDown(e));
    this.listen(t.window, 'keyup', (e: KeyboardEvent) => this.onKeyUp(e));
    this.listen(t.window, 'blur', () => this.releaseAll());
    this.listen(t.window, 'pagehide', () => this.releaseAll());
    this.listen(t.document, 'visibilitychange', () => {
      if (t.document.hidden) this.releaseAll();
    });
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  /** Let go of everything; every held thing gets its `up` with cancelled = true. Also useful when a menu opens. */
  releaseAll(): void {
    this.releasePointer(true);
    for (const code of [...this.keys]) this.releaseKey(code, true);
  }

  /** Call after the window or the scale changed: the pointer stands still on the glass but not in the design space. */
  refresh(): void {
    if (this.client) this.place(this.client.x, this.client.y);
  }

  destroy(): void {
    this.releaseAll();
    for (const f of this.off) f();
    this.events.clear();
  }

  // One handler for down, move and up. With a mouse, `buttons` tells the truth even when an event was missed (released
  // outside the window) or never sent (left pressed while right was already held gives only a move).
  private onPointer(e: PointerEvent): void {
    const p = this.pointer;
    if (p.down && e.pointerId !== this.id) return;
    const pressed = e.type === 'pointerup' && e.pointerType !== 'mouse' ? false : (e.buttons & 1) === 1;
    if (e.type === 'pointerup' && !p.down) return;
    p.kind = e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse';
    p.inside = true;
    const moved = this.place(e.clientX, e.clientY);
    if (pressed && !p.down) {
      // A press that began elsewhere (dragged in from outside) is not a press on the game.
      if (e.type === 'pointermove' && (e.button < 0 || e.button === undefined)) {
        if (moved) this.events.emit('move', this.info());
        return;
      }
      p.down = true;
      this.id = e.pointerId;
      try {
        this.t.element.focus?.({ preventScroll: true });
        this.t.element.setPointerCapture?.(e.pointerId);
      } catch {
        // The pointer may be gone already; the window listeners cover that.
      }
      this.events.emit('down', this.info());
      return;
    }
    if (moved) this.events.emit('move', this.info());
    if (!pressed && p.down) this.releasePointer(false);
  }

  private lost(e: PointerEvent): void {
    if (this.pointer.down && e.pointerId === this.id) this.releasePointer(true);
  }

  private releasePointer(cancelled: boolean): void {
    if (!this.pointer.down) return;
    this.pointer.down = false;
    this.id = -1;
    if (this.pointer.kind === 'touch') this.pointer.inside = false;
    this.events.emit('up', { ...this.info(), cancelled });
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 3 : e.deltaMode === 2 ? 1 : 100;
    const raw = e.deltaY !== 0 ? e.deltaY : e.deltaX;
    const delta = Math.max(-3, Math.min(3, raw / unit));
    if (delta === 0) return;
    this.place(e.clientX, e.clientY);
    this.events.emit('wheel', { x: this.pointer.x, y: this.pointer.y, delta });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (isTextField(e.target)) return;
    const chord = e.ctrlKey || e.metaKey || e.altKey;
    if (chord) return; // Browser shortcuts stay with the browser.
    if (SWALLOW.has(e.code)) e.preventDefault();
    if (e.repeat || this.keys.has(e.code)) return;
    this.keys.add(e.code);
    this.events.emit('keydown', { code: e.code, key: e.key });
  }

  private onKeyUp(e: KeyboardEvent): void {
    // While Cmd is held macOS sends no keyup for other keys, so when Cmd goes, everything goes.
    if (e.key === 'Meta') for (const code of [...this.keys]) this.releaseKey(code, true);
    this.releaseKey(e.code, false);
  }

  private releaseKey(code: string, cancelled: boolean): void {
    if (this.keys.delete(code)) this.events.emit('keyup', { code, cancelled });
  }

  private place(cx: number, cy: number): boolean {
    this.client = { x: cx, y: cy };
    const d = this.t.toDesign(cx, cy);
    if (d.x === this.pointer.x && d.y === this.pointer.y) return false;
    this.pointer.x = d.x;
    this.pointer.y = d.y;
    return true;
  }

  private info(): PointerInfo {
    return { x: this.pointer.x, y: this.pointer.y, kind: this.pointer.kind };
  }

  private listen<T extends Event>(on: EventTarget, name: string, fn: (e: T) => void, opts?: AddEventListenerOptions): void {
    on.addEventListener(name, fn as EventListener, opts);
    this.off.push(() => on.removeEventListener(name, fn as EventListener, opts));
  }
}

function isTextField(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable === true);
}
