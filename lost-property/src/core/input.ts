/**
 * Mouse, pen and keys, in stage px. Handlers are asked in order (highest first) until one of them takes the event.
 * A handler that answers a press with a Drag keeps the pointer until it is let go, also outside the window.
 */
import { clock } from './clock.ts';

export interface Pointer {
  /** Stage px. */
  x: number; y: number;
  /** Since the last event of this pointer, stage px. */
  dx: number; dy: number;
  /** 0 left or pen tip, 1 middle, 2 right or pen button. */
  button: number;
  /** 2 for the second press of a double click. */
  clicks: number;
  shift: boolean; ctrl: boolean;
  /** Clock time, ms. */
  t: number;
}
export interface Drag { move?(p: Pointer): void; up?(p: Pointer): void; /** The pointer was taken away: put things back. */ cancel?(): void }
/** 'left' 'right' 'up' 'down' 'escape' 'enter' 'space' 'tab' '+' '-' or the letter in lower case. */
export interface Key { key: string; shift: boolean; ctrl: boolean; repeat: boolean }
export interface Handler {
  down?(p: Pointer): Drag | boolean | void;
  /** Moving without a button. */
  move?(p: Pointer): boolean | void;
  /** Positive = towards the player. */
  wheel?(p: Pointer, amount: number): boolean | void;
  key?(k: Key): boolean | void;
  keyup?(k: Key): boolean | void;
  /** The pointer left the window. */
  leave?(): void;
}

const NAMES: Record<string, string> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'escape', Enter: 'enter', ' ': 'space', Tab: 'tab', '=': '+', _: '-' };
const DOUBLE = { ms: 350, px: 8 };

export class Input {
  /** Where the pointer is now. */
  x = -1; y = -1; inside = false;
  private handlers: { h: Handler; order: number }[] = [];
  private drag: { d: Drag; id: number; button: number } | null = null;
  private lastDown = { x: -99, y: -99, t: -9999, button: -1, n: 0 };

  constructor(private readonly el: HTMLElement, private readonly toStage: (clientX: number, clientY: number) => { x: number; y: number }) {
    el.style.touchAction = 'none'; el.tabIndex = 0; el.style.outline = 'none';
    el.addEventListener('pointerdown', e => { el.focus({ preventScroll: true }); this.press(e); });
    el.addEventListener('pointermove', e => this.moved(e));
    el.addEventListener('pointerup', e => this.lift(e));
    el.addEventListener('pointercancel', e => { if (this.drag?.id === e.pointerId) { const d = this.drag.d; this.drag = null; d.cancel?.(); } });
    el.addEventListener('pointerleave', () => { this.inside = false; if (!this.drag) for (const { h } of this.handlers) h.leave?.(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); const p = this.point(e), k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1; this.ask(h => h.wheel?.(p, -e.deltaY * k / 100)); }, { passive: false });
    window.addEventListener('keydown', e => { const k = this.keyOf(e); if (this.ask(h => h.key?.(k))) e.preventDefault(); });
    window.addEventListener('keyup', e => { const k = this.keyOf(e); this.ask(h => h.keyup?.(k)); });
  }

  /** Higher order is asked first. Returns the function that takes it away again. */
  add(h: Handler, order = 0): () => void { const o = { h, order }; this.handlers.push(o); this.handlers.sort((a, b) => b.order - a.order); return () => { this.handlers = this.handlers.filter(x => x !== o); }; }
  get dragging() { return !!this.drag; }
  /** Hand the pointer over to another drag in the middle of one, for example when a click has become a pull. */
  grab(d: Drag) { if (this.drag) this.drag.d = d; }
  cursor(name: string) { if (this.el.style.cursor !== name) this.el.style.cursor = name; }

  private ask(fn: (h: Handler) => boolean | void | Drag): boolean { for (const { h } of [...this.handlers]) if (fn(h)) { clock.wake(); return true; } return false; }
  private point(e: MouseEvent): Pointer {
    const s = this.toStage(e.clientX, e.clientY), p: Pointer = { x: s.x, y: s.y, dx: s.x - this.x, dy: s.y - this.y, button: Math.max(0, e.button), clicks: 1, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, t: clock.now };
    this.x = s.x; this.y = s.y; this.inside = true; return p;
  }
  private press(e: PointerEvent) {
    const p = this.point(e), l = this.lastDown;
    // A second button during a drag ends it: that is how a right click drops what the left one holds.
    if (this.drag) { const d = this.drag.d; this.drag = null; d.cancel?.(); }
    l.n = l.button === p.button && p.t - l.t < DOUBLE.ms && Math.hypot(p.x - l.x, p.y - l.y) < DOUBLE.px ? l.n + 1 : 1; l.x = p.x; l.y = p.y; l.t = p.t; l.button = p.button; p.clicks = l.n;
    this.ask(h => { const d = h.down?.(p); if (d && typeof d === 'object') { this.drag = { d, id: e.pointerId, button: p.button }; try { this.el.setPointerCapture(e.pointerId); } catch { /* a pointer made by a script cannot be captured */ } } return !!d; });
  }
  private moved(e: PointerEvent) { const p = this.point(e); if (this.drag) { if (this.drag.id === e.pointerId) { this.drag.d.move?.(p); clock.wake(); } } else this.ask(h => h.move?.(p)); }
  private lift(e: PointerEvent) { const p = this.point(e), d = this.drag; if (d && d.id === e.pointerId && d.button === p.button) { this.drag = null; d.d.up?.(p); clock.wake(); } }
  private keyOf(e: KeyboardEvent): Key { const n = NAMES[e.key] ?? e.key.toLowerCase(); return { key: n, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, repeat: e.repeat }; }
}
