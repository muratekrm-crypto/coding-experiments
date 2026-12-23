/**
 * The one frame loop of the game. Everything that happens per frame subscribes here,
 * so the order of a frame is decided in one place and tools can advance it by hand.
 */

export const PHASES = ['input', 'sim', 'view', 'render'] as const;
export type Phase = (typeof PHASES)[number];

/** `real` follows the display; `manual` stands still until `step` is called. */
export type LoopMode = 'real' | 'manual';

/** Both in seconds. `time` is the sum of all `dt` so far, including this one. */
export type FrameFn = (dt: number, time: number) => void;

/** The longest step anything has to cope with, also after the tab was hidden for an hour. */
export const MAX_DT = 0.1;

/** Where `real` frames come from. Timestamps are in milliseconds, as in the browser. */
export interface FrameSource {
  request(callback: (now: number) => void): number;
  cancel(handle: number): void;
}

const displayFrames: FrameSource = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

export class Loop {
  readonly #frames: FrameSource;
  // Lists are replaced, never changed, so a frame in progress keeps the lists it began with.
  readonly #lists: Record<Phase, readonly FrameFn[]> = { input: [], sim: [], view: [], render: [] };
  #mode: LoopMode;
  #started = false;
  #handle: number | null = null;
  #last: number | null = null;
  #time = 0;
  #inFrame = false;

  constructor(mode: LoopMode = 'real', frames: FrameSource = displayFrames) {
    this.#mode = mode;
    this.#frames = frames;
  }

  get mode(): LoopMode {
    return this.#mode;
  }

  get time(): number {
    return this.#time;
  }

  /**
   * Adds a subscriber at the end of its phase and returns the function that removes it.
   * Changes made during a frame count from the next frame on.
   */
  on(phase: Phase, fn: FrameFn): () => void {
    // Wrapped, so the same function can subscribe twice and each removal hits its own entry.
    const entry: FrameFn = (dt, time) => fn(dt, time);
    this.#lists[phase] = [...this.#lists[phase], entry];
    return () => {
      this.#lists[phase] = this.#lists[phase].filter((other) => other !== entry);
    };
  }

  /** Lets `real` frames run. In `manual` it only takes effect after a switch to `real`. */
  start(): void {
    this.#started = true;
    this.#follow();
  }

  stop(): void {
    this.#started = false;
    this.#follow();
  }

  setMode(mode: LoopMode): void {
    this.#mode = mode;
    this.#follow();
  }

  /** Runs exactly one frame. Only in `manual`, where nobody else moves time. */
  step(dt: number): void {
    if (this.#mode !== 'manual') throw new Error('Loop.step needs manual mode');
    if (!(dt >= 0)) throw new RangeError(`Loop.step needs a step of 0 or more seconds, got ${dt}`);
    this.#frame(dt);
  }

  /** Brings the display subscription in line with mode and started. */
  #follow(): void {
    const wanted = this.#started && this.#mode === 'real';
    if (wanted && this.#handle === null) {
      // Time spent stopped must not count, so the first frame only sets the reference.
      this.#last = null;
      this.#handle = this.#frames.request(this.#onDisplay);
    } else if (!wanted && this.#handle !== null) {
      this.#frames.cancel(this.#handle);
      this.#handle = null;
    }
  }

  readonly #onDisplay = (now: number): void => {
    // Asked for before the work, so one frame that throws doesn't end the game.
    this.#handle = this.#frames.request(this.#onDisplay);
    const last = this.#last;
    this.#last = now;
    if (last !== null) this.#frame(Math.max(0, (now - last) / 1000));
  };

  #frame(rawDt: number): void {
    if (this.#inFrame) throw new Error('A frame cannot start inside another frame');
    const dt = Math.min(rawDt, MAX_DT);
    const { input, sim, view, render } = this.#lists;
    this.#time += dt;
    this.#inFrame = true;
    try {
      for (const fn of input) fn(dt, this.#time);
      for (const fn of sim) fn(dt, this.#time);
      for (const fn of view) fn(dt, this.#time);
      for (const fn of render) fn(dt, this.#time);
    } finally {
      this.#inFrame = false;
    }
  }
}
