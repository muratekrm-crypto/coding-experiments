/**
 * The only clock. Whatever moves asks it for time; nobody else calls Date.now, setTimeout or requestAnimationFrame.
 *
 * It runs in one of two ways:
 * - by itself: one step per screen frame, and asleep while nothing moves, so an idle game costs nothing;
 * - by hand, after the first call of step(ms): time stands still in between. The same steps then give the same pixels.
 */

/**
 * Called with the seconds that have passed. Return true while still moving: that keeps the clock awake.
 * Return 'endless' for movements without an end, such as rain or the hands of a clock: awake as well, but idle() does not wait for them.
 */
export type Mover = (dt: number) => boolean | 'endless' | void;
export type Ease = (t: number) => number;
export interface Tween { finish(): void; cancel(): void; readonly running: boolean }

export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 3,
  inOut: (t: number) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
  /** Swings up to a stop, knocks against it once and comes to rest. For lids and flaps. */
  knock: (t: number) => { const a = .74; if (t < a) return (t / a) ** 1.7; const u = (t - a) / (1 - a); return 1 - .045 * Math.sin(u * Math.PI) * (1 - u * .4); },
} satisfies Record<string, Ease>;

const FRAME = 1000 / 60;
/** A tab that was asleep must not make everything jump. */
const LONGEST = 50;

class Clock {
  /** True once step() has been used. */
  manual = false;
  /** Number of the screen frame, and ms since the one before it; 0 after a sleep. */
  turn = 0; took = 0;
  private t = 0; private asleep = performance.now(); private awake = false;
  private movers: { fn: Mover; order: number; busy: boolean | 'endless' }[] = [];
  private timers: { at: number; fn: () => void }[] = [];
  private drawers = new Set<() => void>();
  private frame = 0; private sleeper: ReturnType<typeof setTimeout> | undefined; private last = 0;

  /** ms since the start. */
  get now() { return this.awake || this.manual ? this.t : this.t + performance.now() - this.asleep; }

  /** Runs in every step, lower order first. It is asked again only after wake() or while it returns true. */
  onStep(fn: Mover, order = 0): () => void {
    const m: Clock['movers'][number] = { fn, order, busy: true }; this.movers.push(m); this.movers.sort((a, b) => a.order - b.order); this.wake();
    return () => { this.movers = this.movers.filter(o => o !== m); };
  }
  /** Runs once at the end of every frame that had a step. */
  onDraw(fn: () => void): () => void { this.drawers.add(fn); return () => this.drawers.delete(fn); }

  after(ms: number, fn: () => void): () => void {
    const t = { at: this.now + ms, fn }; this.timers.push(t); this.wake();
    return () => { this.timers = this.timers.filter(o => o !== t); };
  }
  wait(ms: number): Promise<void> { return new Promise(r => this.after(ms, r)); }

  /** Calls fn with 0..1 over the given time. finish() jumps to the end, cancel() stops where it is. */
  tween(ms: number, fn: (t: number) => void, curve: Ease = ease.out, done?: () => void): Tween {
    let t = 0, running = true; const stop = () => { running = false; off(); };
    const end = () => { if (!running) return; stop(); fn(curve(1)); done?.(); };
    const off = this.onStep(dt => { if (!running) return false; t += dt * 1000; if (t >= ms) end(); else fn(curve(t / ms)); return running; }, -10);
    return { finish: end, cancel: stop, get running() { return running; } };
  }

  /** Something has been set in motion: ask every mover again. */
  wake() { for (const m of this.movers) m.busy ||= true; this.touch(); }
  /** Something has to be drawn, but nothing was set in motion: one more frame. */
  touch() {
    if (this.manual || this.frame || typeof requestAnimationFrame === 'undefined') return;
    clearTimeout(this.sleeper); if (!this.awake) { this.t = this.now; this.awake = true; } this.last = 0; this.frame = requestAnimationFrame(this.run);
  }
  /** Something that comes to an end is moving. */
  get moving() { return this.movers.some(m => m.busy === true); }
  /** Nothing of that kind, and no timer is waiting. */
  get idle() { return !this.timers.length && !this.moving; }

  /** Moves time by hand, in frames of 1/60 s, and draws once at the end, or not at all: see draw(). */
  step(ms: number, draw = true) {
    if (!this.manual) { this.t = this.now; this.manual = true; cancelAnimationFrame(this.frame); this.frame = 0; clearTimeout(this.sleeper); }
    for (let left = ms; left > 1e-6; left -= FRAME) this.advance(Math.min(left, FRAME));
    if (draw) this.draw();
  }
  /** Asks everybody to draw what has changed and has not been drawn yet. */
  draw() { for (const d of this.drawers) d(); }

  private advance(ms: number) {
    this.t += ms;
    for (const t of this.timers.filter(o => o.at <= this.t + 1e-6).sort((a, b) => a.at - b.at)) if (this.timers.includes(t)) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
    for (const m of [...this.movers]) { m.busy = false; const more = m.fn(ms / 1000); if (more && !m.busy) m.busy = more; }
  }
  private run = (at: number) => {
    if (this.manual) return;
    this.turn++; this.took = this.last && at - this.last; this.advance(this.last ? Math.min(this.took, LONGEST) : FRAME); this.last = at;
    this.draw();
    if (this.manual) return;
    if (this.movers.some(m => m.busy)) { this.frame = requestAnimationFrame(this.run); return; }
    this.frame = 0; this.awake = false; this.asleep = performance.now();
    if (this.timers.length) this.sleeper = setTimeout(() => this.wake(), Math.max(0, Math.min(...this.timers.map(o => o.at)) - this.t));
  };
}

export const clock = new Clock();
