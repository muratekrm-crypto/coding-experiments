import { Bus } from './bus.ts';

/** Length of one fixed step, in seconds. Simulation runs at exactly this step, on every machine. */
export const STEP = 1 / 120;
/** A frame callback never sees a longer dt than this. Longer spans are cut into several. */
export const MAX_FRAME = 1 / 20;
/** After a hitch, at most this much real time is caught up; the rest is dropped, so the game slows instead of jumping. */
export const MAX_CATCH_UP = 1 / 10;

export type StepFn = (dt: number) => void;
export type FrameFn = (dt: number, alpha: number) => void;

export interface ClockEvents {
  /** The clock stopped or started again (`running` is false while hidden, paused by the game, or in manual mode). */
  running: boolean;
  manual: boolean;
}

/** What the clock needs from the browser; tests pass a fake. */
export interface FrameSource {
  request(fn: (nowMs: number) => void): number;
  cancel(id: number): void;
  /** Real time in milliseconds, only to see how long our own work takes. */
  now?(): number;
}

/**
 * The game clock. Everything that moves hangs on it; nothing else may use timers or the wall clock.
 *
 *  - onStep(fn): fixed steps of STEP seconds. Simulation goes here.
 *  - onFrame(fn): once per frame after the steps, with the frame's dt and `alpha`, the part of a step left over (0..1),
 *    for drawing between two simulation states. View springs and tweens go here.
 *  - onRender(fn): draw. Runs once at the end of an advance, however many frames it covered.
 *
 * Real mode follows requestAnimationFrame. Manual mode stands still until step(ms).
 */
export class Clock {
  readonly events = new Bus<ClockEvents>();
  /** Hears of every real frame: milliseconds since the one before, and how many our own work took. For `quality.ts`, nobody else. */
  watch: ((interval: number, work: number) => void) | null = null;
  /** Seconds of game time, counted in whole steps, so it never drifts. */
  get time(): number {
    return this.steps * STEP;
  }
  steps = 0;
  frames = 0;

  private stepFns: StepFn[] = [];
  private frameFns: FrameFn[] = [];
  private renderFns: (() => void)[] = [];
  private left = 0;
  private _speed = 1;
  private _manual = false;
  private started = false;
  private readonly holds = new Set<string>();
  private raf: number | null = null;
  private last: number | null = null;
  private wasRunning = false;
  private busy = false;

  constructor(private readonly source: FrameSource) {}

  onStep(fn: StepFn): () => void {
    return add(this.stepFns, fn);
  }
  onFrame(fn: FrameFn): () => void {
    return add(this.frameFns, fn);
  }
  onRender(fn: () => void): () => void {
    return add(this.renderFns, fn);
  }

  start(): void {
    this.started = true;
    this.sync();
  }
  stop(): void {
    this.started = false;
    this.sync();
  }

  get manual(): boolean {
    return this._manual;
  }
  setManual(on: boolean): void {
    if (on === this._manual) return;
    this._manual = on;
    this.sync();
    this.events.emit('manual', on);
  }

  /** Game seconds per real second. Real mode only: step(ms) always means game time. */
  get speed(): number {
    return this._speed;
  }
  set speed(x: number) {
    this._speed = Number.isFinite(x) ? Math.max(0, x) : 1;
  }

  /**
   * Stop real time for a named reason ('hidden', 'context'); it runs again when every reason is gone.
   * This stops views too. A pause menu that must keep moving should stop the simulation instead.
   */
  hold(reason: string): void {
    this.holds.add(reason);
    this.sync();
  }
  release(reason: string): void {
    this.holds.delete(reason);
    this.sync();
  }
  get running(): boolean {
    return this.started && !this._manual && this.holds.size === 0;
  }

  /** Manual mode: advance by `ms` of game time in frames of `frameMs`, then render once (or not at all, with draw = false).
   *  step(0) runs the frame callbacks with dt = 0, so that views take their places, and renders. */
  step(ms: number, frameMs = 1000 / 60, draw = true): void {
    if (!this._manual) throw new Error('clock.step() works in manual mode only: call manual(true) first');
    if (!(ms >= 0) || !(frameMs > 0)) throw new Error(`clock.step(${ms}, ${frameMs}): bad arguments`);
    this.advance(ms / 1000, Math.min(frameMs / 1000, MAX_FRAME));
    if (draw) this.render();
  }

  render(): void {
    for (const fn of [...this.renderFns]) fn();
  }

  /**
   * No time passes, but every view takes its place and is drawn: when the window has changed, between two frames of the browser.
   * False = not now: nothing has run yet, or a frame is just being made, which will see to it itself.
   */
  still(): boolean {
    if (this.busy || this.frames === 0 || this.holds.has('context')) return false;
    this.oneFrame(0);
    this.render();
    return true;
  }

  private advance(seconds: number, frame: number): void {
    if (seconds <= 0) return this.oneFrame(0);
    // Whole frames first, then the rest; counting avoids a sliver of a frame from rounding.
    const whole = Math.floor(seconds / frame + 1e-6);
    for (let i = 0; i < whole; i++) this.oneFrame(frame);
    const rest = seconds - whole * frame;
    if (rest > 1e-7) this.oneFrame(rest);
  }

  private oneFrame(dt: number): void {
    this.busy = true;
    try {
      this.pass(dt);
    } finally {
      this.busy = false;
    }
  }
  private pass(dt: number): void {
    this.left += dt;
    while (this.left >= STEP - 1e-9) {
      this.left -= STEP;
      this.steps++;
      for (const fn of [...this.stepFns]) fn(STEP);
    }
    this.frames++;
    const alpha = Math.min(1, Math.max(0, this.left / STEP));
    for (const fn of [...this.frameFns]) fn(dt, alpha);
  }

  private readonly tick = (now: number): void => {
    // Ask for the next frame first: an exception in game code then shows up as an error, not as a dead game.
    this.raf = this.source.request(this.tick);
    const begun = this.source.now?.() ?? 0;
    const passed = this.last === null ? 0 : Math.max(0, now - this.last);
    const real = Math.min(MAX_CATCH_UP, passed / 1000);
    this.last = now;
    const dt = real * this._speed;
    this.advance(dt, Math.min(dt, MAX_FRAME));
    this.render();
    if (passed > 0) this.watch?.(passed, (this.source.now?.() ?? 0) - begun);
  };

  private sync(): void {
    const run = this.running;
    if (run && this.raf === null) {
      this.last = null;
      this.raf = this.source.request(this.tick);
    } else if (!run && this.raf !== null) {
      this.source.cancel(this.raf);
      this.raf = null;
    }
    if (run !== this.wasRunning) {
      this.wasRunning = run;
      this.events.emit('running', run);
    }
  }
}

function add<T>(list: T[], fn: T): () => void {
  list.push(fn);
  return () => {
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  };
}

/** A clock on the browser's frames that stands still while the page is hidden. */
export function browserClock(): Clock {
  const clock = new Clock({
    request: (fn) => requestAnimationFrame(fn),
    cancel: (id) => cancelAnimationFrame(id),
    now: () => performance.now(),
  });
  const look = (): void => (document.hidden ? clock.hold('hidden') : clock.release('hidden'));
  document.addEventListener('visibilitychange', look);
  look();
  return clock;
}
